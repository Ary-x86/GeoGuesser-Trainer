import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";
import { IMAGE_DIR, getSettings } from "../config.js";
import { db, getCase, getImages, now, type CaseRow } from "../db.js";
import { chat, extractJson, LlmError, type ContentPart } from "../llm/client.js";
import { ANALYSIS_SYSTEM_PROMPT, frameLabel, locationBlock } from "../llm/prompt.js";
import { normalizeCategory } from "../llm/categories.js";
import { primingFor, getCountry } from "../knowledge/index.js";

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

function normBox(b: any): { x: number; y: number; w: number; h: number } | null {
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
  if (w < 0.01 || h < 0.01) return null;
  return { x, y, w, h };
}

/** Turn whatever the model returned into the shape the UI relies on. */
export function normalizeAnalysis(raw: any, frameCount: number) {
  // The prompt numbers frames from 0, but models sometimes count from 1. If no frame 0 appears and the
  // highest index is exactly the frame count, shift every frame reference down by one.
  const rawIdx = arr(raw?.images).map((im: any) => Number(im?.index)).filter(Number.isInteger);
  const oneBased = rawIdx.length > 0 && !rawIdx.includes(0) && Math.max(...rawIdx) === frameCount;
  const fix = (n: number) => (oneBased ? n - 1 : n);
  const images = arr(raw?.images).map((im: any, i: number) => {
    const ri = fix(Number(im?.index));
    const index = Number.isInteger(ri) && ri >= 0 && ri < frameCount ? ri : i;
    return {
      index,
      title: str(im?.title, `Frame ${index + 1}`),
      description: str(im?.description),
      clues: arr(im?.clues).map((c: any, n: number) => ({
        id: str(c?.id) || `i${index}c${n + 1}`,
        category: normalizeCategory(c?.category),
        label: str(c?.label, "Clue"),
        observation: str(c?.observation),
        where: str(c?.where),
        box: normBox(c?.box),
        implication: str(c?.implication),
        pointsTo: codes(c?.points_to ?? c?.pointsTo),
        rulesOut: codes(c?.rules_out ?? c?.rulesOut),
        strength: (STRENGTHS as readonly string[]).includes(str(c?.strength)) ? str(c?.strength) : "medium",
        confidence: clamp01(c?.confidence, 0.7),
      })),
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
    headline: str(raw?.headline),
    summary: str(raw?.summary),
    country: { name: str(raw?.country?.name ?? raw?.country), code: str(raw?.country?.code).toUpperCase() },
    region: raw?.region ? str(raw.region) : null,
    difficulty: Math.min(5, Math.max(1, Math.round(Number(raw?.difficulty) || 3))),
    images: images.sort((a, b) => a.index - b.index),
    deduction: arr(raw?.deduction).map((d: any, i: number) => ({
      step: i + 1,
      title: str(d?.title, `Step ${i + 1}`),
      images: arr(d?.images).map((n) => fix(Number(n))).filter((n) => Number.isInteger(n) && n >= 0 && n < frameCount),
      clues: arr(d?.clues).map((x) => str(x)).filter(Boolean),
      reasoning: str(d?.reasoning),
      candidates: arr(d?.candidates).map((x) => str(x)).filter(Boolean),
      confidence: clamp01(d?.confidence, 0.5),
    })),
    lookFor: arr(raw?.look_for ?? raw?.lookFor).map((x: any) =>
      typeof x === "string" ? { category: "other", tip: x } : { category: normalizeCategory(x?.category), tip: str(x?.tip) },
    ),
    confusions: arr(raw?.confusions).map((x: any) => ({ country: str(x?.country), code: str(x?.code).toUpperCase(), howToTell: str(x?.how_to_tell ?? x?.howToTell) })),
    takeaways: arr(raw?.takeaways).map((x) => str(x)).filter(Boolean),
    tags: arr(raw?.tags).map((x) => str(x).toLowerCase()).filter(Boolean).slice(0, 16),
  };
}

export type Analysis = ReturnType<typeof normalizeAnalysis>;

async function imagePart(file: string, maxSide: number): Promise<ContentPart> {
  const buf = await sharp(path.join(IMAGE_DIR, file))
    .rotate()
    .resize({ width: maxSide, height: maxSide, fit: "inside", withoutEnlargement: true })
    .jpeg({ quality: 85 })
    .toBuffer();
  return { type: "image_url", image_url: { url: `data:image/jpeg;base64,${buf.toString("base64")}`, detail: "high" } };
}

export async function runAnalysis(caseId: string) {
  const c = getCase(caseId);
  if (!c) throw new Error("Case not found");
  const settings = getSettings().llm;
  const images = getImages(caseId).slice(0, settings.maxImages);
  if (!images.length) throw new LlmError("Add at least one image before analysing.");
  const address = c.address_json ? JSON.parse(c.address_json) : null;
  const label = [address?.city || address?.town || address?.village, c.region, c.country_name].filter(Boolean).join(", ");
  const priming = primingFor(c.country_code);
  const teaching = c.teaching_json ? JSON.parse(c.teaching_json) : null;

  const content: ContentPart[] = [
    {
      type: "text",
      text: [
        locationBlock({
          lat: c.lat,
          lng: c.lng,
          label: label || c.title,
          countryName: c.country_name,
          countryCode: c.country_code,
          region: c.region,
          address,
          notes: c.notes,
        }),
        teaching?.notes?.length ? `\nWhy this spot is in the starter set:\n${teaching.notes.map((n: string) => `- ${n}`).join("\n")}` : "",
        priming ? `\nKNOWLEDGE NOTES (curated; may mention clues that are NOT in these frames):\n${priming}` : "",
        `\nThere are ${images.length} frames. Analyse every one, then write the deduction story. Reply with the JSON object only.`,
      ].join("\n"),
    },
  ];
  for (const [i, im] of images.entries()) {
    content.push({ type: "text", text: frameLabel({ index: i, source: im.source, heading: im.heading, pitch: im.pitch, fov: im.fov, note: im.note }) });
    content.push(await imagePart(im.file, settings.imageMaxSide));
  }

  const messages = [
    { role: "system" as const, content: ANALYSIS_SYSTEM_PROMPT },
    { role: "user" as const, content },
  ];
  let result = await chat(messages, { json: true, maxTokens: 32000 });
  let parsed: any;
  try {
    parsed = extractJson(result.content);
  } catch {
    // One retry: DeepSeek blanks invalid JSON; ask again more firmly.
    result = await chat(
      [...messages, { role: "user", content: "Your previous reply was not valid JSON. Reply again with only the JSON object described in the instructions." }],
      { json: true, maxTokens: 32000 },
    );
    parsed = extractJson(result.content);
  }
  const analysis = normalizeAnalysis(parsed, images.length);
  // Map frame index → image id so the UI can survive reordering later.
  const frameIds = images.map((im) => im.id);
  return { analysis: { ...analysis, frameIds, usage: result.usage ?? null }, model: result.model };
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
  setStatus(id, "queued", { analysis_error: null });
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
        // Fill country/region from the model when geocoding had nothing.
        const k = analysis.country.code && getCountry(analysis.country.code);
        setStatus(id, "done", {
          analysis_json: JSON.stringify(analysis),
          analysis_model: model,
          analyzed_at: now(),
          analysis_error: null,
          ...(c && !c.country_code && k ? { country_code: k.code, country_name: k.name } : {}),
          ...(c && !c.title && analysis.headline ? { title: analysis.headline.slice(0, 80) } : {}),
        } as Partial<CaseRow>);
      })
      .catch((e) => {
        console.error(`[analysis] ${id}:`, e?.message || e);
        setStatus(id, "error", { analysis_error: String(e?.message || e).slice(0, 1000) });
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
