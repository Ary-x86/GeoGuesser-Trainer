import { Router } from "express";
import { db, type CaseRow } from "../db.js";
import { CATEGORIES } from "../llm/categories.js";
import { getCountries, getCountry, getGuides, getGuide, getSeeds, flagOf, kindFor, type KClue } from "../knowledge/index.js";
import fs from "node:fs";
import path from "node:path";
import { allCountries } from "../geo/countries.js";
import { getMaps, getMap, baseCountries } from "../knowledge/maps.js";
import { REFMAP_DIR, SIGN_DIR } from "../config.js";

export const knowledge = Router();

knowledge.get("/categories", (_req, res) => res.json({ categories: CATEGORIES }));

knowledge.get("/countries", (_req, res) => {
  const counts = new Map<string, number>();
  for (const r of db.prepare("SELECT country_code AS c, COUNT(*) AS n FROM cases WHERE country_code IS NOT NULL GROUP BY country_code").all() as { c: string; n: number }[])
    counts.set(r.c, r.n);
  res.json({
    countries: getCountries().map((c) => ({
      code: c.code,
      name: c.name,
      flag: flagOf(c.code),
      continent: c.continent,
      driving: c.driving,
      scripts: c.scripts,
      summary: c.summary,
      signature: c.signature,
      clueCount: c.clues.length + c.signature.length,
      caseCount: counts.get(c.code) || 0,
    })),
    world: allCountries().map((c) => ({ code: c.code, name: c.name, flag: flagOf(c.code), continent: c.continent })),
  });
});

knowledge.get("/countries/:code", (req, res) => {
  const c = getCountry(req.params.code);
  if (!c) return res.status(404).json({ error: "No guide for this country yet." });
  const cases = (db.prepare("SELECT * FROM cases WHERE country_code = ? ORDER BY updated_at DESC").all(c.code) as CaseRow[]).map((r) => ({
    id: r.id,
    title: r.title,
    region: r.region,
    analysisStatus: r.analysis_status,
    thumb: (() => {
      const t = db.prepare("SELECT file FROM images WHERE case_id = ? ORDER BY idx LIMIT 1").get(r.id) as { file: string } | undefined;
      return t ? `/media/${t.file}` : null;
    })(),
  }));
  const caseOfSeed = db.prepare("SELECT id, title FROM cases WHERE seed_id = ?");
  const withExamples = <T extends { examples?: string[] }>(list: T[]) =>
    list.map(({ examples, ...k }) => ({
      ...k,
      examples: (examples || []).flatMap((sid) => {
        const r = caseOfSeed.get(sid) as { id: string; title: string } | undefined;
        return r ? [{ caseId: r.id, title: r.title }] : [];
      }),
    }));
  res.json({
    ...c,
    signature: withExamples(c.signature),
    clues: withExamples(c.clues),
    regions: withExamples(c.regions),
    flag: flagOf(c.code),
    confusions: c.confusions.map((x) => ({ ...x, name: getCountry(x.code)?.name || x.code, flag: flagOf(x.code) })),
    cases,
  });
});

knowledge.get("/guides", (_req, res) => res.json({ guides: getGuides().map(({ body: _b, ...g }) => g) }));
knowledge.get("/guides/:slug", (req, res) => {
  const g = getGuide(req.params.slug);
  if (!g) return res.status(404).json({ error: "Guide not found" });
  res.json(g);
});

knowledge.get("/seeds", (_req, res) => res.json({ seeds: getSeeds() }));

/** Every clue the AI has labelled across all analysed cases: the growing clue database. */
knowledge.get("/clues", (req, res) => {
  const { country, category, strength } = req.query as Record<string, string | undefined>;
  const rows = db
    .prepare(`SELECT * FROM cases WHERE analysis_status = 'done' ${country ? "AND country_code = ?" : ""}`)
    .all(...(country ? [country.toUpperCase()] : [])) as CaseRow[];
  const imgStmt = db.prepare("SELECT id, file, idx FROM images WHERE case_id = ? ORDER BY idx");
  const out: any[] = [];
  for (const r of rows) {
    const a = JSON.parse(r.analysis_json || "null");
    if (!a) continue;
    const imgs = imgStmt.all(r.id) as { id: string; file: string; idx: number }[];
    const byId = new Map(imgs.map((i) => [i.id, i]));
    for (const im of a.images || []) {
      const imgId = a.frameIds?.[im.index];
      const img = (imgId && byId.get(imgId)) || imgs[im.index];
      for (const c of im.clues || []) {
        if (category && c.category !== category) continue;
        if (strength && c.strength !== strength) continue;
        out.push({
          ...c,
          // analyses from before the world/meta split have no kind: infer it from the category
          kind: c.kind === "meta" || c.kind === "world" ? c.kind : kindFor(c.category),
          caseId: r.id,
          caseTitle: r.title,
          countryCode: r.country_code,
          countryName: r.country_name,
          flag: r.country_code ? flagOf(r.country_code) : "",
          region: r.region,
          image: img ? `/media/${img.file}` : null,
          frame: im.index,
        });
      }
    }
  }
  res.json({ clues: out });
});

const slideUrl = (n?: number | null) =>
  n && fs.existsSync(path.join(REFMAP_DIR, `slide-${String(n).padStart(2, "0")}.webp`))
    ? { full: `/refmaps/slide-${String(n).padStart(2, "0")}.webp`, thumb: `/refmaps/slide-${String(n).padStart(2, "0")}.thumb.webp` }
    : null;

let signIndex: Record<string, any> | null = null;
function signs() {
  if (signIndex) return signIndex;
  try {
    signIndex = JSON.parse(fs.readFileSync(path.join(SIGN_DIR, "index.json"), "utf8"));
  } catch {
    signIndex = {};
  }
  return signIndex!;
}

/** Reference maps (zi8gzag's collection + generated script/hemisphere maps). */
knowledge.get("/maps", (_req, res) => {
  signIndex = null;
  res.json({
    base: baseCountries(),
    maps: getMaps().map((m) => ({ ...m, image: slideUrl(m.slide) })),
    slidesInstalled: !!slideUrl(1),
    signs: signs(),
  });
});

knowledge.get("/maps/:id", (req, res) => {
  const m = getMap(req.params.id);
  if (!m) return res.status(404).json({ error: "Map not found" });
  res.json({ ...m, image: slideUrl(m.slide), signs: signs()[m.id] || null });
});
