import fs from "node:fs";
import path from "node:path";
import { KNOWLEDGE_DIR } from "../config.js";
import { getCountries } from "./index.js";
import type { RefMap } from "../../../shared/reasoning.js";

let maps: RefMap[] = [];

const SCRIPT_COLORS: Record<string, string> = {
  Latin: "#6fa8dc", Cyrillic: "#e06666", Arabic: "#93c47d", Chinese: "#f6b26b", Greek: "#8e7cc3", Hebrew: "#76a5af",
  Thai: "#c27ba0", Lao: "#ffb3c1", Khmer: "#6a5cff", Hangul: "#8ef0c8", Japanese: "#e03bd6", Devanagari: "#ffd966",
  Bengali: "#b45f06", Tamil: "#a64d79", Telugu: "#45818e", Sinhala: "#cc0000", Tibetan: "#ff9900", Georgian: "#9fc5e8",
};

/** Maps derived from the country notes themselves: writing system and hemisphere. */
function generatedMaps(): RefMap[] {
  const cs = getCountries();
  const scripts = new Map<string, string[]>();
  for (const c of cs)
    for (const s of c.scripts) {
      if (!SCRIPT_COLORS[s]) continue;
      scripts.set(s, [...(scripts.get(s) || []), c.code]);
    }
  const scriptGroups = [...scripts.entries()]
    .sort((a, b) => b[1].length - a[1].length)
    .map(([s, codes]) => ({ id: s.toLowerCase(), label: s, color: SCRIPT_COLORS[s], look: `Text written in ${s} script.`, countries: codes.sort() }));
  const hemi = (h: string) => cs.filter((c) => c.hemisphere.split(",").map((x) => x.trim()).includes(h)).map((c) => c.code).sort();
  return [
    {
      id: "script",
      order: 0.5,
      slide: null,
      title: "Writing systems",
      short: "Script",
      kind: "world",
      category: "script",
      scope: "world",
      logic: "multi",
      generated: true,
      question: "Which alphabet are the signs and shop fronts written in?",
      summary: "A non-Latin script narrows things down fast: Cyrillic, Greek, Hebrew, Thai, Khmer, Lao, Hangul and Japanese each belong to a handful of countries.",
      credit: "Built from GeoTrainer’s country notes",
      groups: scriptGroups,
      observations: scriptGroups.map((g) => ({
        id: g.id,
        label: `${g.label} script`,
        look: g.look,
        // Latin letters turn up everywhere (brands, English), so they only weakly rule anything out.
        factors: g.id === "latin" ? { latin: 1, "*": 0.3 } : { [g.id]: 1, "*": 0 },
      })),
    },
    {
      id: "hemisphere",
      order: 0.6,
      slide: null,
      title: "Hemisphere",
      short: "Hemisphere",
      kind: "world",
      category: "sun",
      scope: "world",
      logic: "multi",
      generated: true,
      question: "Is the sun in the northern or the southern half of the sky?",
      summary: "Outside the tropics, a sun in the north means the southern hemisphere and a sun in the south means the northern hemisphere. Use the compass on the Street View screen.",
      credit: "Built from GeoTrainer’s country notes",
      groups: [
        { id: "north", label: "Northern hemisphere", color: "#5b8def", look: "Sun in the southern sky, shadows pointing north.", countries: hemi("north") },
        { id: "south", label: "Southern hemisphere", color: "#f2a65a", look: "Sun in the northern sky, shadows pointing south.", countries: hemi("south") },
      ],
      observations: [
        { id: "north", label: "Northern hemisphere (sun to the south)", look: "Sun in the southern half of the sky", factors: { north: 1, "*": 0 } },
        { id: "south", label: "Southern hemisphere (sun to the north)", look: "Sun in the northern half of the sky", factors: { south: 1, "*": 0 } },
      ],
    },
  ];
}

export function loadMaps() {
  const dir = path.join(KNOWLEDGE_DIR, "maps");
  const fromFiles: RefMap[] = fs.existsSync(dir)
    ? fs
        .readdirSync(dir)
        .filter((f) => f.endsWith(".json"))
        .map((f) => JSON.parse(fs.readFileSync(path.join(dir, f), "utf8")) as RefMap)
    : [];
  maps = [...generatedMaps(), ...fromFiles].sort((a, b) => a.order - b.order);
  return maps.length;
}

export const getMaps = () => maps;
export const getMap = (id: string) => maps.find((m) => m.id === id);
/** Maps the analysis can actually observe (excludes reference-only and the coverage base layer). */
export const observableMaps = () => maps.filter((m) => m.observations.length > 0);
/** Countries with official or patchy coverage: the starting set for elimination. */
export function baseCountries() {
  const cov = maps.find((m) => m.id === "coverage");
  if (!cov) return getCountries().map((c) => c.code);
  return cov.groups.filter((g) => g.id !== "none").flatMap((g) => g.countries);
}
