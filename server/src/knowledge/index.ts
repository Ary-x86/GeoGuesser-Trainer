import fs from "node:fs";
import path from "node:path";
import { KNOWLEDGE_DIR } from "../config.js";
import { normalizeCategory, type CategoryId } from "../llm/categories.js";

/** "world" clues are things on the ground; "meta" clues depend on Google's coverage (car, camera, capture date)
 *  and can vanish when an area is re-driven. Players who refuse to learn those can hide them. */
export type ClueKind = "world" | "meta";
/** The moment in a YouTube video where a tip is explained. */
export interface TipSource {
  video: string;
  t: number;
  title: string;
  channel: string;
}
export interface KClue {
  category: CategoryId;
  text: string;
  strength: "strong" | "medium" | "weak";
  kind: ClueKind;
  /** Ids of starter locations (seeds) chosen to show this clue. */
  examples?: string[];
  source?: TipSource;
}
export interface KRegion {
  name: string;
  text: string;
  kind: ClueKind;
  examples?: string[];
  source?: TipSource;
}
export interface KCountry {
  code: string;
  name: string;
  continent: string;
  driving: "left" | "right" | "mixed" | "";
  scripts: string[];
  languages: string[];
  hemisphere: string;
  coverage: string;
  summary: string;
  signature: KClue[];
  clues: KClue[];
  regions: KRegion[];
  confusions: { code: string; text: string }[];
}
export interface Guide {
  slug: string;
  title: string;
  summary: string;
  order: number;
  icon: string;
  body: string;
}
export interface Seed {
  id: string;
  title: string;
  lat: number;
  lng: number;
  country: string;
  tags: string[];
  difficulty: 1 | 2 | 3;
  headline: string;
  notes: string[];
  lookFor?: string[];
  /** Exact panorama and camera angles for tip examples, so the frames show the feature. */
  panoId?: string;
  heading?: number;
  shots?: SeedShot[];
  /** Knowledge-base clues this location illustrates: a country code and a unique piece of the clue text. */
  tips?: { country: string; match: string }[];
}
export interface SeedShot {
  heading: number;
  pitch: number;
  fov: number;
  note?: string;
}

const flag = (code: string) =>
  code.length === 2 ? String.fromCodePoint(...[...code.toUpperCase()].map((c) => 0x1f1e6 + c.charCodeAt(0) - 65)) : "";

/** Coverage-dependent categories are meta by default; anything else must be tagged "|meta". */
export const kindFor = (category: string, tag?: string): ClueKind =>
  tag === "meta" ? "meta" : tag === "world" ? "world" : category === "car" ? "meta" : "world";

function parseClue(line: string): KClue {
  // "- [category|strength|kind] text" or "- text"
  const m = line.match(/^-\s*\[([^\]|]+)(?:\|([a-z]+))?(?:\|([a-z]+))?\]\s*(.*)$/i);
  if (!m) return { category: "other", text: line.replace(/^-\s*/, ""), strength: "medium", kind: "world" };
  const st = (m[2] || "medium").toLowerCase();
  const category = normalizeCategory(m[1]);
  return {
    category,
    strength: st === "strong" || st === "weak" ? st : "medium",
    kind: kindFor(category, m[3]?.toLowerCase()),
    text: m[4].trim(),
  };
}

export function parseCountryMarkdown(md: string): KCountry[] {
  const out: KCountry[] = [];
  const blocks = md.split(/^## /m).slice(1);
  for (const block of blocks) {
    const lines = block.split("\n");
    const head = lines[0].trim();
    const hm = head.match(/^([A-Z]{2})\s+(.+)$/);
    if (!hm) continue;
    const c: KCountry = {
      code: hm[1],
      name: hm[2].trim(),
      continent: "",
      driving: "",
      scripts: [],
      languages: [],
      hemisphere: "",
      coverage: "",
      summary: "",
      signature: [],
      clues: [],
      regions: [],
      confusions: [],
    };
    let section = "";
    for (const raw of lines.slice(1)) {
      const line = raw.trim();
      if (!line) continue;
      if (line.startsWith("### ")) {
        section = line.slice(4).trim().toLowerCase();
        continue;
      }
      if (!section) {
        const kv = line.match(/^([a-z]+):\s*(.*)$/i);
        if (!kv) continue;
        const [, k, v] = kv;
        const key = k.toLowerCase();
        if (key === "continent") c.continent = v;
        else if (key === "driving") c.driving = v as KCountry["driving"];
        else if (key === "scripts") c.scripts = v.split(",").map((s) => s.trim()).filter(Boolean);
        else if (key === "languages") c.languages = v.split(",").map((s) => s.trim()).filter(Boolean);
        else if (key === "hemisphere") c.hemisphere = v;
        else if (key === "coverage") c.coverage = v;
        else if (key === "summary") c.summary = v;
        continue;
      }
      if (!line.startsWith("-")) continue;
      if (section.startsWith("signature")) c.signature.push(parseClue(line));
      else if (section.startsWith("clue")) c.clues.push(parseClue(line));
      else if (section.startsWith("region")) {
        const m = line.match(/^-\s*\*\*(.+?)\*\*\s*(\[meta\])?:?\s*(.*)$/);
        if (m) c.regions.push({ name: m[1], text: m[3], kind: m[2] ? "meta" : "world" });
      } else if (section.startsWith("confusion")) {
        const m = line.match(/^-\s*([A-Z]{2}):\s*(.*)$/);
        if (m) c.confusions.push({ code: m[1], text: m[2] });
      }
    }
    out.push(c);
  }
  return out;
}

function parseFrontMatter(md: string): { meta: Record<string, string>; body: string } {
  const m = md.match(/^---\n([\s\S]*?)\n---\n?([\s\S]*)$/);
  if (!m) return { meta: {}, body: md };
  const meta: Record<string, string> = {};
  for (const line of m[1].split("\n")) {
    const kv = line.match(/^([a-zA-Z]+):\s*(.*)$/);
    if (kv) meta[kv[1]] = kv[2].replace(/^"|"$/g, "");
  }
  return { meta, body: m[2] };
}

let countries = new Map<string, KCountry>();
let guides: Guide[] = [];
let seeds: Seed[] = [];

export function loadKnowledge() {
  const next = new Map<string, KCountry>();
  const cdir = path.join(KNOWLEDGE_DIR, "countries");
  if (fs.existsSync(cdir)) {
    for (const f of fs.readdirSync(cdir).filter((f) => f.endsWith(".md")).sort()) {
      for (const c of parseCountryMarkdown(fs.readFileSync(path.join(cdir, f), "utf8"))) next.set(c.code, c);
    }
  }
  countries = next;
  const gdir = path.join(KNOWLEDGE_DIR, "guides");
  guides = fs.existsSync(gdir)
    ? fs
        .readdirSync(gdir)
        .filter((f) => f.endsWith(".md"))
        .map((f) => {
          const { meta, body } = parseFrontMatter(fs.readFileSync(path.join(gdir, f), "utf8"));
          return {
            slug: f.replace(/\.md$/, ""),
            title: meta.title || f,
            summary: meta.summary || "",
            order: Number(meta.order || 99),
            icon: meta.icon || "book",
            body,
          };
        })
        .sort((a, b) => a.order - b.order)
    : [];
  const sfile = path.join(KNOWLEDGE_DIR, "seeds.json");
  seeds = fs.existsSync(sfile) ? JSON.parse(fs.readFileSync(sfile, "utf8")) : [];
  linkExamples();
  linkSources();
  return { countries: countries.size, guides: guides.length, seeds: seeds.length };
}

/** Find the clue a tip example points at; the match is a case-insensitive piece of the clue text. */
export function clueForTip(t: { country: string; match: string }): KClue | KRegion | undefined {
  const c = countries.get(t.country.toUpperCase());
  const m = t.match.toLowerCase();
  return c && [...c.signature, ...c.clues, ...c.regions].find((k) => k.text.toLowerCase().includes(m));
}

function linkExamples() {
  for (const s of seeds) {
    for (const t of s.tips || []) {
      const k = clueForTip(t);
      if (!k) {
        console.warn(`[knowledge] seed ${s.id}: no ${t.country} clue contains "${t.match}"`);
        continue;
      }
      k.examples = [...new Set([...(k.examples || []), s.id])];
    }
  }
}

/** Attach knowledge/sources.json: which video, and which second, explains a tip. */
function linkSources() {
  const file = path.join(KNOWLEDGE_DIR, "sources.json");
  if (!fs.existsSync(file)) return;
  const { videos, tips } = JSON.parse(fs.readFileSync(file, "utf8")) as {
    videos: Record<string, { title: string; channel: string }>;
    tips: { country: string; match: string; video: string; t: number }[];
  };
  const lost: string[] = [];
  for (const s of tips) {
    const k = clueForTip(s);
    if (k) k.source = { video: s.video, t: s.t, title: videos[s.video]?.title || "", channel: videos[s.video]?.channel || "" };
    else lost.push(`${s.country} "${s.match}"`);
  }
  if (lost.length) console.warn(`[knowledge] sources.json: ${lost.length} tips not found, e.g. ${lost.slice(0, 3).join(", ")}`);
}

export const getCountries = () => [...countries.values()].sort((a, b) => a.name.localeCompare(b.name));
export const getCountry = (code: string) => countries.get(code.toUpperCase());
export const getGuides = () => guides;
export const getGuide = (slug: string) => guides.find((g) => g.slug === slug);
export const getSeeds = () => seeds;
export const flagOf = flag;

/** Compact text block used to prime the LLM with what we know about a country and its look-alikes. */
export function primingFor(code: string | null): string {
  if (!code) return "";
  const c = countries.get(code);
  if (!c) return "";
  const fmt = (k: KCountry, full: boolean) => {
    const lines = [
      `### ${k.name} (${k.code}) — drives ${k.driving || "?"}; scripts: ${k.scripts.join(", ") || "?"}`,
      k.summary && `Summary: ${k.summary}`,
      k.coverage && `Coverage: ${k.coverage}`,
      ...k.signature.map((s) => `- [signature/${s.category}${s.kind === "meta" ? "/coverage-meta" : ""}] ${s.text}`),
      ...(full ? k.clues : k.clues.filter((x) => x.strength === "strong")).map(
        (s) => `- [${s.category}${s.strength !== "medium" ? "/" + s.strength : ""}${s.kind === "meta" ? "/coverage-meta" : ""}] ${s.text}`,
      ),
      ...(full ? k.regions.map((r) => `- [region${r.kind === "meta" ? "/coverage-meta" : ""}] ${r.name}: ${r.text}`) : []),
      ...(full ? k.confusions.map((x) => `- [vs ${x.code}] ${x.text}`) : []),
    ];
    return lines.filter(Boolean).join("\n");
  };
  const parts = [fmt(c, true)];
  for (const conf of c.confusions.slice(0, 4)) {
    const other = countries.get(conf.code);
    if (other) parts.push(fmt(other, false));
  }
  return parts.join("\n\n");
}
