import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";
import { IMAGE_DIR, getSettings } from "../config.js";
import { db, getCase, getImages, now, type CaseRow, type ImageRow } from "../db.js";
import { chat, extractJson, LlmError, type ChatMessage, type ContentPart, type ChatResult } from "../llm/client.js";
import { INVENTORY_SYSTEM_PROMPT, ZOOM_SYSTEM_PROMPT, STORY_SYSTEM_PROMPT, checklistText, frameLabel, locationBlock } from "../llm/prompt.js";
import { normalizeCategory } from "../llm/categories.js";
import { primingFor, getCountry, getCountries, kindFor } from "../knowledge/index.js";
import { observableMaps, getMap, baseCountries, getMaps } from "../knowledge/maps.js";
import { reason, groupsOf, type MapObservation } from "../../../shared/reasoning.js";
import { caseCost } from "./usage.js";

const STRENGTHS = ["decisive", "strong", "medium", "weak"] as const;
const clamp01 = (n: unknown, d = 0.5) => {
  const x = Number(n);
  return Number.isFinite(x) ? Math.min(1, Math.max(0, x > 1 && x <= 100 ? x / 100 : x)) : d;
};
const str = (v: unknown, d = "") => (typeof v === "string" ? v.trim() : v == null ? d : String(v));
const arr = (v: unknown): any[] => (Array.isArray(v) ? v : v == null ? [] : [v]);
const codes = (v: unknown) =>
  arr(v)
    .map((x) => str(x).toUpperCase())
    .filter((x) => /^[A-Z]{2}$/.test(x));
const kindOf = (category: string, raw: unknown) => kindFor(category, str(raw).toLowerCase() === "meta" ? "meta" : str(raw).toLowerCase() === "world" ? "world" : undefined);

export type Box = { x: number; y: number; w: number; h: number };

export function normBox(b: any): Box | null {
  if (!b) return null;
  let x: number, y: number, w: number, h: number;
  if (Array.isArray(b) && b.length === 4) {
    const [a, c, d, e] = b.map(Number);
    const scale = Math.max(a, c, d, e) > 1.5 ? 1000 : 1;
    [x, y, w, h] = [a / scale, c / scale, (d - a) / scale, (e - c) / scale];
  } else if (typeof b === "object") {
    const scale = Math.max(Number(b.x) || 0, Number(b.y) || 0, Number(b.w) || 0, Number(b.h) || 0) > 1.5 ? (Math.max(b.x + b.w, b.y + b.h) > 100 ? 1000 : 100) : 1;
    [x, y, w, h] = [b.x, b.y, b.w ?? b.width, b.h ?? b.height].map((n) => Number(n) / scale);
  } else return null;
  if (![x, y, w, h].every(Number.isFinite) || w <= 0 || h <= 0) return null;
  x = Math.max(0, Math.min(1, x));
  y = Math.max(0, Math.min(1, y));
  w = Math.min(1 - x, w);
  h = Math.min(1 - y, h);
  if (w < 0.005 || h < 0.005) return null;
  return { x, y, w, h };
}

/** Turn the merged pass output into the shape the UI relies on. */
export function normalizeAnalysis(raw: any, frameCount: number) {
  // The prompt numbers frames from 0, but models sometimes count from 1. If no frame 0 appears and the
  // highest index is exactly the frame count, shift every frame reference down by one.
  const rawIdx = arr(raw?.images).map((im: any) => Number(im?.index)).filter(Number.isInteger);
  const oneBased = rawIdx.length > 0 && !rawIdx.includes(0) && Math.max(...rawIdx) === frameCount;
  const fix = (n: number) => (oneBased ? n - 1 : n);
  const frameList = (v: unknown) => arr(v).map((n) => fix(Number(n))).filter((n) => Number.isInteger(n) && n >= 0 && n < frameCount);
  const images = arr(raw?.images).map((im: any, i: number) => {
    const ri = fix(Number(im?.index));
    const index = Number.isInteger(ri) && ri >= 0 && ri < frameCount ? ri : i;
    return {
      index,
      title: str(im?.title, `Frame ${index + 1}`),
      description: str(im?.description),
      clues: arr(im?.clues).map((c: any, n: number) => {
        const category = normalizeCategory(c?.category);
        return {
          id: str(c?.id) || `i${index}c${n + 1}`,
          category,
          kind: kindOf(category, c?.kind),
          label: str(c?.label, "Clue"),
          observation: str(c?.observation),
          where: str(c?.where),
          box: normBox(c?.box),
          implication: str(c?.implication),
          pointsTo: codes(c?.points_to ?? c?.pointsTo),
          rulesOut: codes(c?.rules_out ?? c?.rulesOut),
          strength: (STRENGTHS as readonly string[]).includes(str(c?.strength)) ? str(c?.strength) : "medium",
          confidence: clamp01(c?.confidence, 0.7),
          zoom: c?.zoom ? { map: str(c.zoom.map), value: c.zoom.value == null ? null : str(c.zoom.value), detail: str(c.zoom.detail) } : undefined,
        };
      }),
    };
  });
  // Ensure unique clue ids.
  const seen = new Set<string>();
  for (const im of images)
    for (const c of im.clues) {
      let id = c.id;
      let k = 2;
      while (seen.has(id)) id = `${c.id}_${k++}`;
      c.id = id;
      seen.add(id);
    }
  return {
    version: 2,
    headline: str(raw?.headline),
    summary: str(raw?.summary),
    country: { name: str(raw?.country?.name ?? raw?.country), code: str(raw?.country?.code).toUpperCase() },
    region: raw?.region ? str(raw.region) : null,
    difficulty: Math.min(5, Math.max(1, Math.round(Number(raw?.difficulty) || 3))),
    images: images.sort((a, b) => a.index - b.index),
    deduction: arr(raw?.deduction).map((d: any, i: number) => ({
      step: i + 1,
      title: str(d?.title, `Step ${i + 1}`),
      images: frameList(d?.images),
      clues: arr(d?.clues).map((x) => str(x)).filter(Boolean),
      maps: arr(d?.maps).map((x) => str(x)).filter(Boolean),
      reasoning: str(d?.reasoning),
      candidates: arr(d?.candidates).map((x) => str(x)).filter(Boolean),
      confidence: clamp01(d?.confidence, 0.5),
    })),
    metaShortcuts: arr(raw?.meta_shortcuts ?? raw?.metaShortcuts).map((d: any) => ({
      title: str(d?.title, "Coverage shortcut"),
      images: frameList(d?.images),
      clues: arr(d?.clues).map((x) => str(x)).filter(Boolean),
      reasoning: str(d?.reasoning),
    })),
    lookFor: arr(raw?.look_for ?? raw?.lookFor).map((x: any) => {
      if (typeof x === "string") return { category: "other", kind: "world", tip: x };
      const category = normalizeCategory(x?.category);
      return { category, kind: kindOf(category, x?.kind), tip: str(x?.tip) };
    }),
    confusions: arr(raw?.confusions).map((x: any) => ({ country: str(x?.country), code: str(x?.code).toUpperCase(), howToTell: str(x?.how_to_tell ?? x?.howToTell) })),
    takeaways: arr(raw?.takeaways).map((x) => str(x)).filter(Boolean),
    tags: arr(raw?.tags).map((x) => str(x).toLowerCase()).filter(Boolean).slice(0, 16),
    observations: arr(raw?.observations) as MapObservation[],
  };
}

export type Analysis = ReturnType<typeof normalizeAnalysis>;

async function framePart(file: string, maxSide: number): Promise<ContentPart> {
  const buf = await sharp(path.join(IMAGE_DIR, file))
    .rotate()
    .resize({ width: maxSide, height: maxSide, fit: "inside", withoutEnlargement: true })
    .jpeg({ quality: 85 })
    .toBuffer();
  return { type: "image_url", image_url: { url: `data:image/jpeg;base64,${buf.toString("base64")}`, detail: "high" } };
}

/** Cut a padded close-up around a box and scale it up so small text becomes legible. */
async function cropPart(file: string, box: Box): Promise<ContentPart | null> {
  const img = sharp(path.join(IMAGE_DIR, file)).rotate();
  const meta = await img.metadata();
  const W = meta.width || 0, H = meta.height || 0;
  if (!W || !H) return null;
  const pad = 0.35;
  const cx = (box.x + box.w / 2) * W, cy = (box.y + box.h / 2) * H;
  const side = Math.max(48, Math.max(box.w * W, box.h * H) * (1 + pad * 2));
  const left = Math.max(0, Math.round(cx - side / 2)), top = Math.max(0, Math.round(cy - side / 2));
  const width = Math.min(W - left, Math.round(side)), height = Math.min(H - top, Math.round(side));
  if (width < 8 || height < 8) return null;
  const buf = await sharp(path.join(IMAGE_DIR, file))
    .rotate()
    .extract({ left, top, width, height })
    .resize({ width: 448, height: 448, fit: "inside", kernel: "lanczos3" })
    .jpeg({ quality: 90 })
    .toBuffer();
  return { type: "image_url", image_url: { url: `data:image/jpeg;base64,${buf.toString("base64")}`, detail: "high" } };
}

async function jsonCall(messages: ChatMessage[], opts: { maxTokens: number; purpose: string; caseId: string }) {
  let result: ChatResult = await chat(messages, { json: true, maxTokens: opts.maxTokens, purpose: opts.purpose, caseId: opts.caseId });
  try {
    return { result, parsed: extractJson(result.content) };
  } catch {
    // One retry: DeepSeek sometimes blanks invalid JSON; ask again more firmly.
    result = await chat([...messages, { role: "user", content: "Your previous reply was not valid JSON. Reply again with only the JSON object described in the instructions." }], {
      json: true,
      maxTokens: opts.maxTokens,
      purpose: opts.purpose + ":retry",
      caseId: opts.caseId,
    });
    return { result, parsed: extractJson(result.content) };
  }
}

function setStage(id: string, stage: string | null) {
  db.prepare("UPDATE cases SET analysis_stage = ?, updated_at = ? WHERE id = ?").run(stage, now(), id);
}

/** Map observations the model returned, validated against the reference maps. */
function cleanChecklist(raw: unknown, frameCount: number, shift: number): MapObservation[] {
  const out = new Map<string, MapObservation>();
  for (const o of arr(raw)) {
    const map = getMap(str(o?.map));
    const value = str(o?.value).toLowerCase();
    if (!map || !map.observations.some((x) => x.id === value)) continue;
    const frames = arr(o?.frames ?? o?.frame)
      .map((n) => Number(n) - shift)
      .filter((n) => Number.isInteger(n) && n >= 0 && n < frameCount);
    const obs: MapObservation = { map: map.id, value, frames, confidence: clamp01(o?.confidence, 0.6), evidence: str(o?.evidence) };
    const key = `${map.id}:${value}`;
    const prev = out.get(key);
    if (!prev || prev.confidence < obs.confidence) out.set(key, prev ? { ...obs, frames: [...new Set([...prev.frames, ...obs.frames])] } : obs);
  }
  // Exclusive maps: keep only the most confident value.
  const byMap = new Map<string, MapObservation[]>();
  for (const o of out.values()) byMap.set(o.map, [...(byMap.get(o.map) || []), o]);
  const res: MapObservation[] = [];
  for (const [id, list] of byMap) {
    const m = getMap(id)!;
    if (m.logic === "exclusive" || m.logic === "likelihood") res.push(list.sort((a, b) => b.confidence - a.confidence)[0]);
    else res.push(...list);
  }
  return res;
}

export async function runAnalysis(caseId: string) {
  const c = getCase(caseId);
  if (!c) throw new Error("Case not found");
  const settings = getSettings();
  const images: ImageRow[] = getImages(caseId).slice(0, settings.llm.maxImages);
  if (!images.length) throw new LlmError("Add at least one image before analysing.");
  const address = c.address_json ? JSON.parse(c.address_json) : null;
  const label = [address?.city || address?.town || address?.village, c.region, c.country_name].filter(Boolean).join(", ");
  const teaching = c.teaching_json ? JSON.parse(c.teaching_json) : null;
  const loc = locationBlock({ lat: c.lat, lng: c.lng, label: label || c.title, countryName: c.country_name, countryCode: c.country_code, region: c.region, address, notes: c.notes });
  const passes: { name: string; model: string; ms: number; usage: unknown }[] = [];
  const maps = observableMaps();

  // ── Pass 1: inventory ───────────────────────────────────────────────────────────────────────
  setStage(caseId, "Looking at every frame");
  const t1 = Date.now();
  const content: ContentPart[] = [
    {
      type: "text",
      text: [
        loc,
        teaching?.notes?.length ? `\nWhy this spot is in the starter set:\n${teaching.notes.map((n: string) => `- ${n}`).join("\n")}` : "",
        `\nThere are ${images.length} frames (Frame #0 to Frame #${images.length - 1}).`,
      ].join("\n"),
    },
  ];
  for (const [i, im] of images.entries()) {
    content.push({ type: "text", text: frameLabel({ index: i, source: im.source, heading: im.heading, pitch: im.pitch, fov: im.fov, note: im.note }) });
    content.push(await framePart(im.file, settings.llm.imageMaxSide));
  }
  content.push({ type: "text", text: `CHECKLIST (option id: what it looks like)\n${checklistText(maps, false)}\n\nReply with the JSON object only.` });
  const inv = await jsonCall(
    [
      { role: "system", content: INVENTORY_SYSTEM_PROMPT },
      { role: "user", content },
    ],
    { maxTokens: 24000, purpose: "analysis:inventory", caseId },
  );
  passes.push({ name: "inventory", model: inv.result.model, ms: Date.now() - t1, usage: inv.result.usage ?? null });
  const rawIdx = arr(inv.parsed?.images).map((im: any) => Number(im?.index)).filter(Number.isInteger);
  const shift = rawIdx.length > 0 && !rawIdx.includes(0) && Math.max(...rawIdx) === images.length ? 1 : 0;
  const invImages = arr(inv.parsed?.images).map((im: any, i: number) => ({ ...im, index: Number.isInteger(Number(im?.index)) ? Number(im.index) - shift : i }));
  let observations = cleanChecklist(inv.parsed?.checklist, images.length, shift);

  // ── Pass 2: zoom on small objects ──────────────────────────────────────────────────────────
  const zoomTargets = arr(inv.parsed?.zoom)
    .map((z: any) => ({ map: str(z?.map), frame: Number(z?.frame) - shift, box: normBox(z?.box), why: str(z?.why) }))
    .filter((z) => getMap(z.map)?.observations.length && Number.isInteger(z.frame) && z.frame >= 0 && z.frame < images.length && z.box)
    .slice(0, 8);
  const zoomResults: { map: string; frame: number; box: Box; value: string | null; confidence: number; detail: string }[] = [];
  if (settings.prefs.zoomPass && zoomTargets.length) {
    setStage(caseId, `Zooming in on ${zoomTargets.length} detail${zoomTargets.length > 1 ? "s" : ""}`);
    const t2 = Date.now();
    const zc: ContentPart[] = [{ type: "text", text: `${zoomTargets.length} crops follow.` }];
    const used: typeof zoomTargets = [];
    for (const z of zoomTargets) {
      const part = await cropPart(images[z.frame].file, z.box!);
      if (!part) continue;
      const m = getMap(z.map)!;
      zc.push({
        type: "text",
        text: `Crop #${used.length} — from Frame #${z.frame}; ${m.question}\nOptions:\n${m.observations.map((o) => `- ${o.id}: ${o.look || o.label}`).join("\n")}`,
      });
      zc.push(part);
      used.push(z);
    }
    if (used.length) {
      try {
        const zr = await jsonCall(
          [
            { role: "system", content: ZOOM_SYSTEM_PROMPT },
            { role: "user", content: zc },
          ],
          { maxTokens: 6000, purpose: "analysis:zoom", caseId },
        );
        passes.push({ name: "zoom", model: zr.result.model, ms: Date.now() - t2, usage: zr.result.usage ?? null });
        for (const r of arr(zr.parsed?.crops)) {
          const k = Number(r?.crop);
          const z = used[k];
          if (!z) continue;
          const m = getMap(z.map)!;
          const value = r?.value == null ? null : str(r.value).toLowerCase();
          const ok = r?.visible !== false && value && m.observations.some((o) => o.id === value);
          zoomResults.push({ map: z.map, frame: z.frame, box: z.box!, value: ok ? value : null, confidence: clamp01(r?.confidence, 0.6), detail: str(r?.detail) });
          if (ok) {
            const conf = clamp01(r?.confidence, 0.6);
            const existing = observations.find((o) => o.map === z.map && (m.logic === "exclusive" || m.logic === "likelihood" || o.value === value));
            if (existing) {
              if (existing.value === value) {
                existing.confidence = Math.max(existing.confidence, conf);
                existing.zoomed = true;
                if (!existing.frames.includes(z.frame)) existing.frames.push(z.frame);
              } else if (conf >= existing.confidence) {
                Object.assign(existing, { value, confidence: conf, frames: [z.frame], evidence: str(r?.detail) || existing.evidence, zoomed: true });
              }
            } else {
              observations.push({ map: z.map, value: value!, frames: [z.frame], confidence: conf, evidence: str(r?.detail), zoomed: true });
            }
          }
        }
      } catch (e: any) {
        console.warn(`[analysis] ${caseId}: zoom pass failed, continuing without it:`, e?.message || e);
      }
    }
  }

  // ── Pass 3: elimination with the reference maps (no model call) ────────────────────────────
  setStage(caseId, "Ruling out countries with the reference maps");
  const truth = c.country_code;
  const base = baseCountries();
  const run = reason(getMaps(), base, observations, { truth, order: "greedy" });
  const nameOf = (code: string) => getCountry(code)?.name || code;
  const trailText = run.steps
    .map((s, i) => {
      const left = base.filter((c) => (s.scores[c] ?? 0) >= 0.1);
      const sample = left.length <= 14 ? left.map(nameOf).join(", ") : `${left.length} countries`;
      return `${i + 1}. [${s.map}${s.kind === "coverage" ? ", coverage meta" : ""}] ${s.label} (frames ${s.frames.join(", ") || "?"}, confidence ${s.confidence.toFixed(2)})${
        s.contradicts ? " — CONTRADICTS the true country (map exception), not applied" : ` — ${s.before} → ${s.after} candidates: ${sample}`
      }`;
    })
    .join("\n");
  const truthMaps =
    truth && getCountry(truth)
      ? getMaps()
          .filter((m) => m.groups.length && m.logic !== "base")
          .map((m) => {
            const gs = groupsOf(m, truth);
            return gs.length ? `- ${m.short}${m.kind === "coverage" ? " (coverage meta)" : ""}: ${gs.map((g) => g.label).join(" / ")}` : null;
          })
          .filter(Boolean)
          .join("\n")
      : "";

  // ── Pass 4: the story (text only) ──────────────────────────────────────────────────────────
  setStage(caseId, "Writing the deduction story");
  const t4 = Date.now();
  const inventoryText = invImages
    .map((im: any) => {
      const head = `Frame #${im.index}: ${str(im.title)} — ${str(im.description)}`;
      const clues = arr(im.clues).map((cl: any) => {
        const cat = normalizeCategory(cl?.category);
        return `  - ${str(cl?.id)} [${cat}, ${kindOf(cat, cl?.kind)}] ${str(cl?.label)}: ${str(cl?.observation)}${cl?.where ? ` (${str(cl.where)})` : ""} conf ${clamp01(cl?.confidence, 0.7).toFixed(2)}`;
      });
      return [head, ...clues].join("\n");
    })
    .join("\n");
  const zoomText = zoomResults.length
    ? zoomResults.map((z) => `- Frame #${z.frame}, ${z.map}: ${z.value ?? "unreadable"} (${z.detail || "no detail"})`).join("\n")
    : "none";
  const priming = primingFor(c.country_code);
  const storyMsg = [
    loc,
    `\nFRAMES: ${images.length}. Headings: ${images.map((im, i) => `#${i} ${im.heading != null ? Math.round(im.heading) + "°" : "?"}${im.pitch != null && im.pitch < -40 ? " (looking down)" : ""}`).join(", ")}`,
    `\nINVENTORY (what is visible)\n${inventoryText}`,
    `\nCLOSE-UPS\n${zoomText}`,
    `\nCHECKLIST READINGS\n${observations.map((o) => `- ${o.map} = ${o.value} (frames ${o.frames.join(", ")}, confidence ${o.confidence.toFixed(2)}${o.zoomed ? ", confirmed by close-up" : ""}) ${o.evidence || ""}`).join("\n") || "none"}`,
    `\nELIMINATION WITH REFERENCE MAPS (starting from ${base.length} countries with Street View)\n${trailText || "no usable map readings"}`,
    truthMaps ? `\nWHAT THE REFERENCE MAPS SAY ABOUT ${nameOf(truth!)}\n${truthMaps}` : "",
    priming ? `\nKNOWLEDGE NOTES (curated; may mention clues that are NOT in these frames)\n${priming}` : "",
    `\nReply with the JSON object only.`,
  ].join("\n");
  const story = await jsonCall(
    [
      { role: "system", content: STORY_SYSTEM_PROMPT },
      { role: "user", content: storyMsg },
    ],
    { maxTokens: 24000, purpose: "analysis:story", caseId },
  );
  passes.push({ name: "story", model: story.result.model, ms: Date.now() - t4, usage: story.result.usage ?? null });

  // ── Merge ──────────────────────────────────────────────────────────────────────────────────
  const notes = story.parsed?.clue_notes || {};
  const merged = {
    ...story.parsed,
    country: { name: c.country_name || "", code: c.country_code || "" },
    images: invImages.map((im: any) => ({
      ...im,
      clues: arr(im.clues).map((cl: any) => {
        const n = notes[str(cl?.id)] || {};
        const z = zoomResults.find((zr) => zr.frame === im.index && cl?.box && overlaps(normBox(cl.box), zr.box));
        return {
          ...cl,
          implication: n.implication,
          points_to: n.points_to,
          rules_out: n.rules_out,
          strength: n.strength,
          zoom: z ? { map: z.map, value: z.value, detail: z.detail } : undefined,
        };
      }),
    })),
    observations,
  };
  const analysis = normalizeAnalysis(merged, images.length);
  const frameIds = images.map((im) => im.id);
  const cost = caseCost(caseId);
  return {
    analysis: { ...analysis, frameIds, zooms: zoomResults, passes, usage: sumUsage(passes.map((p) => p.usage as any)), cost: cost.cost },
    model: story.result.model,
  };
}

function overlaps(a: Box | null, b: Box) {
  if (!a) return false;
  const ix = Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x));
  const iy = Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));
  return ix * iy > 0.3 * Math.min(a.w * a.h, b.w * b.h);
}

function sumUsage(list: ({ prompt_tokens?: number; completion_tokens?: number; total_tokens?: number } | null)[]) {
  const out = { prompt_tokens: 0, completion_tokens: 0, total_tokens: 0 };
  for (const u of list) {
    if (!u) continue;
    out.prompt_tokens += u.prompt_tokens || 0;
    out.completion_tokens += u.completion_tokens || 0;
    out.total_tokens += u.total_tokens || 0;
  }
  return out;
}

// ---- tiny in-process job queue -------------------------------------------------------------
const queue: string[] = [];
let running = 0;
const MAX_PARALLEL = 2;

function setStatus(id: string, status: string, extra: Partial<CaseRow> = {}) {
  const fields = Object.keys(extra);
  db.prepare(
    `UPDATE cases SET analysis_status = ?, updated_at = ?${fields.map((f) => `, ${f} = ?`).join("")} WHERE id = ?`,
  ).run(status, now(), ...fields.map((f) => (extra as any)[f]), id);
}

export function enqueueAnalysis(id: string) {
  if (queue.includes(id)) return;
  setStatus(id, "queued", { analysis_error: null, analysis_stage: "Waiting in line" });
  queue.push(id);
  pump();
}

function pump() {
  while (running < MAX_PARALLEL && queue.length) {
    const id = queue.shift()!;
    running++;
    setStatus(id, "running");
    runAnalysis(id)
      .then(({ analysis, model }) => {
        const c = getCase(id);
        const k = analysis.country.code && getCountry(analysis.country.code);
        setStatus(id, "done", {
          analysis_json: JSON.stringify(analysis),
          analysis_model: model,
          analyzed_at: now(),
          analysis_error: null,
          analysis_stage: null,
          ...(c && !c.country_code && k ? { country_code: k.code, country_name: k.name } : {}),
          ...(c && !c.title && analysis.headline ? { title: analysis.headline.slice(0, 80) } : {}),
        } as Partial<CaseRow>);
      })
      .catch((e) => {
        console.error(`[analysis] ${id}:`, e?.message || e);
        setStatus(id, "error", { analysis_error: String(e?.message || e).slice(0, 1000), analysis_stage: null });
      })
      .finally(() => {
        running--;
        pump();
      });
  }
}

export function queueState() {
  return { running, queued: queue.length };
}

/** On boot, anything left mid-flight is re-queued. */
export function resumeQueue() {
  const rows = db.prepare("SELECT id FROM cases WHERE analysis_status IN ('queued','running')").all() as { id: string }[];
  for (const r of rows) enqueueAnalysis(r.id);
}

export function deleteImageFile(file: string) {
  try {
    fs.unlinkSync(path.join(IMAGE_DIR, file));
  } catch {
    /* already gone */
  }
}

export const knownCountryCodes = () => getCountries().map((c) => c.code);
