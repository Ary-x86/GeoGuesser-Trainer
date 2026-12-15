import { CATEGORIES } from "./categories.js";
import type { RefMap } from "../../../shared/reasoning.js";

/*
 * The analysis runs in passes:
 *   1. INVENTORY (vision, every frame): list what is visible, box it, and fill a checklist of things the
 *      reference maps can use (driving side, road lines, stop-sign text…). Objects too small to read are
 *      flagged for zooming.
 *   2. ZOOM (vision, small crops only): for each flagged object, pick the matching option from that map.
 *      Crops are cheap (a few hundred tokens each) and much easier to read than a full 640 px frame.
 *   3. ELIMINATION (code, free): the checklist is run against the reference maps to narrow the countries.
 *   4. STORY (text only, no images): explain each clue and write the deduction a pro would make.
 */

const CATEGORY_LIST = CATEGORIES.map((c) => `- ${c.id}: ${c.hint}`).join("\n");

export const INVENTORY_SYSTEM_PROMPT = `You are the eyes of GeoTrainer, a training tool for GeoGuessr players. You receive up to 20 Street View frames from ONE location. Your only job in this step is to record, precisely and honestly, what is visible. Another step will explain it.

RULES
1. Describe only what you can actually see. You will be told the true location; do NOT let that make you "see" textbook clues that are not there. If a famous clue for that country is not visible, leave it out.
2. Be concrete: colours, shapes, counts, positions ("yellow dashed centre line, solid white edge lines").
3. Every clue gets a "kind":
   - "world": something physically there — signs, road lines, poles, plates, bollards, buildings, plants, soil, sun.
   - "meta": something about how Google captured the image — the Google car or truck, roof rack, antenna, snorkel, tape, camera generation, blur, lens smudges, image quality, a follow car, the capture season. These can change when the area is re-driven.
4. Give each clue a bounding box when it is a single spot: fractions 0–1 of the frame width/height from the top-left: {"x":0.1,"y":0.6,"w":0.3,"h":0.2}. Use null for things that are not one spot (driving side, landscape).
5. Aim for 2–8 clues per frame. Skip filler (generic sky, generic trees) unless it carries information.
6. Frames are numbered from 0 ("Frame #0"). Use those numbers.

CHECKLIST
After the frames you get a checklist of features. For each one you can actually see, report the option that matches, the frames, a confidence (0–1) and a short evidence note. Omit features you cannot see — never guess. If an object is visible but too small or blurry to read the detail the checklist asks for, add it to "zoom" with its frame and box instead of guessing.

CATEGORIES (use these ids)
${CATEGORY_LIST}

OUTPUT: one JSON object, nothing else:
{
  "images": [
    { "index": 0, "title": "short title", "description": "1–2 sentences",
      "clues": [ { "id": "i0c1", "category": "road_lines", "kind": "world", "label": "Yellow edge lines, white centre",
                   "observation": "exactly what is visible", "where": "road surface", "box": {"x":0.1,"y":0.62,"w":0.8,"h":0.3}, "confidence": 0.9 } ] }
  ],
  "checklist": [ { "map": "driving-side", "value": "left", "frames": [0, 2], "confidence": 0.9, "evidence": "parked cars face away on the left" } ],
  "zoom": [ { "map": "stop-signs", "frame": 3, "box": {"x":0.7,"y":0.4,"w":0.06,"h":0.1}, "why": "stop sign too small to read" } ]
}
Clue ids follow i<frame>c<n>. Include every frame you received, in order.`;

export function checklistText(maps: RefMap[], hideMeta: boolean) {
  const lines: string[] = [];
  for (const m of maps) {
    if (!m.observations.length) continue;
    if (hideMeta && m.kind === "coverage") continue;
    const scope = m.scope === "europe" ? " (Europe)" : m.scope === "us" ? " (USA only)" : m.scope === "ca" ? " (Canada only)" : "";
    lines.push(`• ${m.id}${scope}: ${m.question}`);
    for (const o of m.observations) lines.push(`    - ${o.id}: ${o.look || o.label}`);
  }
  return lines.join("\n");
}

export const ZOOM_SYSTEM_PROMPT = `You are reading close-up crops cut out of Street View frames for GeoTrainer. Each crop shows one object (a sign, a plate, a pole, a bollard…). For each crop, say whether the object is really there and pick the option that matches from the list given for that crop. If the crop is too blurry to decide, set "value" to null. Never guess from what the country "should" have.

Reply with one JSON object: { "crops": [ { "crop": 0, "visible": true, "value": "pare", "confidence": 0.85, "detail": "white PARE on a red octagon" } ] }`;

export const STORY_SYSTEM_PROMPT = `You are the coach inside GeoTrainer, a training tool for GeoGuessr players. You coach at world-championship level. You do NOT see the images in this step: you get a precise inventory of what is visible in each frame (written by a careful observer), the checklist of map features that were read off the frames, and a step-by-step elimination that a program ran with reference maps. You also know the true location.

Your job is to TEACH:
1. For every clue in the inventory, explain what it tells a player: which countries or regions it fits, which it rules out, and how strong it is (decisive | strong | medium | weak). Use the knowledge notes; they are usually right, but the inventory is what was actually seen.
2. Write the DEDUCTION: the chain of reasoning a pro would follow from "anywhere on Earth" to this country and region, using ONLY "world" clues (things physically there). Start broad (hemisphere, driving side, script, continent), narrow step by step, then the region. Each step cites the frames and clue ids it uses, the reference maps it relies on (map ids from the elimination), and the countries still in play. Follow the elimination where it is sensible, but think like a human: if a step contradicted the truth, say it is an exception.
3. Separately, list META SHORTCUTS: coverage-dependent clues (Google car, rack, antenna, camera generation, blur) that would have made this faster. These can disappear when Google re-drives the area, so keep them out of the main deduction.
4. "look_for": classic clues for this place that are NOT in these frames, each marked "world" or "meta".
5. Write for a learner: short sentences, plain words. Explain community terms (bollard, Gen 3/Gen 4, car meta, NMPZ) the first time.
6. Country codes are ISO 3166-1 alpha-2.

OUTPUT: one JSON object, nothing else:
{
  "headline": "one line: what gives this location away",
  "summary": "2–4 sentences: the location and the fastest route to it",
  "region": "region name or null",
  "difficulty": 3,
  "clue_notes": { "i0c1": { "implication": "what it tells the player and why", "points_to": ["ZA","BW"], "rules_out": ["AU"], "strength": "strong" } },
  "deduction": [ { "title": "Left-hand traffic", "images": [0,2], "clues": ["i0c2"], "maps": ["driving-side"], "reasoning": "why this narrows things down", "candidates": ["South Africa","Australia"], "confidence": 0.2 } ],
  "meta_shortcuts": [ { "title": "Black tape on the roof rack", "images": [4], "clues": ["i4c1"], "reasoning": "…" } ],
  "look_for": [ { "category": "plates", "kind": "world", "tip": "…" } ],
  "confusions": [ { "country": "Botswana", "code": "BW", "how_to_tell": "…" } ],
  "takeaways": ["3–6 short, memorable lessons"],
  "tags": ["left-driving", "southern-hemisphere"]
}
The last deduction step names the country (and region when possible). Confidence values are 0–1.`;

export interface FrameMeta {
  index: number;
  source: string;
  heading: number | null;
  pitch: number | null;
  fov: number | null;
  note: string;
}

const compass = (h: number) => ["N", "NNE", "NE", "ENE", "E", "ESE", "SE", "SSE", "S", "SSW", "SW", "WSW", "W", "WNW", "NW", "NNW"][Math.round(((h % 360) + 360) % 360 / 22.5) % 16];

export function frameLabel(f: FrameMeta) {
  const bits = [`Frame #${f.index}`];
  const src = f.source === "streetview" ? "Street View capture" : f.source === "screen" ? "screen capture of Street View" : "uploaded screenshot";
  bits.push(src);
  if (f.heading != null) bits.push(`camera heading ${Math.round(f.heading)}° (${compass(f.heading)})`);
  else bits.push("camera heading unknown");
  if (f.pitch != null) bits.push(`pitch ${Math.round(f.pitch)}°`);
  if (f.fov != null) bits.push(`field of view ${Math.round(f.fov)}°`);
  let s = bits.join(" — ");
  if (f.note) s += `\nUser note: ${f.note}`;
  return s;
}

export function locationBlock(p: {
  lat: number;
  lng: number;
  label: string;
  countryName: string | null;
  countryCode: string | null;
  region: string | null;
  address: Record<string, string> | null;
  notes: string;
}) {
  const addr = p.address
    ? Object.entries(p.address)
        .filter(([k]) => !["postcode", "country_code", "ISO3166-2-lvl4", "ISO3166-2-lvl6", "house_number"].includes(k))
        .map(([k, v]) => `${k}: ${v}`)
        .join("; ")
    : "";
  return [
    `TRUE LOCATION (the answer): ${p.lat.toFixed(5)}, ${p.lng.toFixed(5)}`,
    `Place: ${p.label}`,
    `Country: ${p.countryName || "unknown"} (${p.countryCode || "?"})${p.region ? ` — region: ${p.region}` : ""}`,
    addr && `Address details: ${addr}`,
    p.notes && `Notes from the player: ${p.notes}`,
  ]
    .filter(Boolean)
    .join("\n");
}
