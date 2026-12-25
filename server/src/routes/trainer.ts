import { Router } from "express";
import { z } from "zod";
import { db, newId, now, type CaseRow } from "../db.js";
import { countryAt, haversineKm, scoreFor } from "../geo/countries.js";
import { getCountries, getCountry, flagOf, kindFor } from "../knowledge/index.js";
import { getSettings } from "../config.js";

export const trainer = Router();

const Pool = z.object({
  mode: z.enum(["streetview", "photos"]),
  rounds: z.number().int().min(1).max(20).default(5),
  countries: z.array(z.string()).optional(),
  continent: z.string().optional(),
  onlyAnalyzed: z.boolean().optional(),
  source: z.enum(["any", "user", "seed"]).optional(),
  weakSpots: z.boolean().optional(),
  caseIds: z.array(z.string()).optional(),
  settings: z.record(z.string(), z.any()).optional(),
});

function countryStats() {
  const rows = db
    .prepare("SELECT answer_country AS c, AVG(score) AS avg, COUNT(*) AS n, SUM(CASE WHEN guess_country = answer_country THEN 1 ELSE 0 END) AS hits FROM rounds WHERE answer_country IS NOT NULL GROUP BY answer_country")
    .all() as { c: string; avg: number; n: number; hits: number }[];
  return new Map(rows.map((r) => [r.c, r]));
}

trainer.post("/trainer/sessions", (req, res) => {
  const p = Pool.parse(req.body);
  if (p.mode === "streetview" && !getSettings().google.mapsApiKey)
    return res.status(400).json({ error: "Live Street View rounds need a Google Maps API key (Settings). Photo rounds work without one." });
  const where: string[] = [];
  const args: any[] = [];
  if (p.caseIds?.length) (where.push(`id IN (${p.caseIds.map(() => "?").join(",")})`), args.push(...p.caseIds));
  if (p.countries?.length) (where.push(`country_code IN (${p.countries.map(() => "?").join(",")})`), args.push(...p.countries.map((c) => c.toUpperCase())));
  if (p.onlyAnalyzed) where.push("analysis_status = 'done'");
  if (p.source && p.source !== "any") (where.push("source = ?"), args.push(p.source));
  if (p.mode === "photos") where.push("EXISTS (SELECT 1 FROM images i WHERE i.case_id = cases.id)");
  let pool = db.prepare(`SELECT * FROM cases ${where.length ? "WHERE " + where.join(" AND ") : ""}`).all(...args) as CaseRow[];
  if (p.continent) pool = pool.filter((c) => c.country_code && getCountry(c.country_code)?.continent === p.continent);
  if (!pool.length)
    return res.status(404).json({
      error: p.mode === "photos" ? "No cases with images match these filters. Capture a location or add images to a starter case first." : "No cases match these filters.",
    });
  const stats = countryStats();
  const weight = (c: CaseRow) => {
    if (!p.weakSpots) return 1;
    const s = c.country_code ? stats.get(c.country_code) : undefined;
    if (!s) return 1.5;
    return 0.3 + 2.5 * (1 - s.avg / 5000) + (s.n ? 1 - s.hits / s.n : 0);
  };
  // Weighted sample without replacement, then avoid the same country twice in a row where possible.
  const picks: CaseRow[] = [];
  const bag = pool.map((c) => ({ c, w: weight(c) }));
  while (picks.length < p.rounds && bag.length) {
    const total = bag.reduce((s, b) => s + b.w, 0);
    let r = Math.random() * total;
    let i = 0;
    for (; i < bag.length - 1; i++) {
      r -= bag[i].w;
      if (r <= 0) break;
    }
    picks.push(bag.splice(i, 1)[0].c);
  }
  const id = newId("sess_");
  db.prepare("INSERT INTO sessions (id, mode, settings_json, rounds_planned, started_at) VALUES (?, ?, ?, ?, ?)").run(id, p.mode, JSON.stringify(p.settings || {}), picks.length, now());
  const imgStmt = db.prepare("SELECT id, file, heading FROM images WHERE case_id = ? ORDER BY idx");
  res.status(201).json({
    id,
    mode: p.mode,
    rounds: picks.map((c, i) => ({
      roundNo: i + 1,
      caseId: c.id,
      lat: c.lat,
      lng: c.lng,
      panoId: c.pano_id,
      heading: c.heading,
      images: (imgStmt.all(c.id) as { id: string; file: string; heading: number | null }[]).map((im) => ({ id: im.id, url: `/media/${im.file}`, heading: im.heading })),
    })),
  });
});

const Guess = z.object({
  roundNo: z.number().int().min(1),
  caseId: z.string(),
  guessLat: z.number().nullable(),
  guessLng: z.number().nullable(),
  timeMs: z.number().int().nonnegative().optional(),
});

trainer.post("/trainer/sessions/:id/guess", (req, res) => {
  const s = db.prepare("SELECT * FROM sessions WHERE id = ?").get(req.params.id) as { id: string } | undefined;
  if (!s) return res.status(404).json({ error: "Session not found" });
  const g = Guess.parse(req.body);
  const c = db.prepare("SELECT * FROM cases WHERE id = ?").get(g.caseId) as CaseRow | undefined;
  if (!c) return res.status(404).json({ error: "Case not found" });
  const timedOut = g.guessLat == null || g.guessLng == null;
  const distanceKm = timedOut ? null : haversineKm(g.guessLat!, g.guessLng!, c.lat, c.lng);
  const score = distanceKm == null ? 0 : scoreFor(distanceKm);
  const guessHit = timedOut ? null : countryAt(g.guessLat!, g.guessLng!);
  const guessCountry = guessHit?.code ?? null;
  db.prepare(
    `INSERT INTO rounds (id, session_id, case_id, round_no, answer_lat, answer_lng, answer_country, guess_lat, guess_lng, guess_country, distance_km, score, time_ms, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(newId("r_"), s.id, c.id, g.roundNo, c.lat, c.lng, c.country_code, g.guessLat, g.guessLng, guessCountry, distanceKm, score, g.timeMs ?? null, now());
  db.prepare("UPDATE sessions SET total_score = (SELECT COALESCE(SUM(score),0) FROM rounds WHERE session_id = ?) WHERE id = ?").run(s.id, s.id);
  res.json({
    distanceKm,
    score,
    guessCountry,
    guessCountryName: guessCountry ? getCountry(guessCountry)?.name || guessHit?.name || guessCountry : null,
    answer: { lat: c.lat, lng: c.lng, countryCode: c.country_code, countryName: c.country_name, region: c.region, flag: c.country_code ? flagOf(c.country_code) : "" },
    countryCorrect: !!guessCountry && guessCountry === c.country_code,
  });
});

trainer.post("/trainer/sessions/:id/finish", (req, res) => {
  db.prepare("UPDATE sessions SET finished_at = ? WHERE id = ?").run(now(), req.params.id);
  const s = db.prepare("SELECT * FROM sessions WHERE id = ?").get(req.params.id);
  res.json(s);
});

// ---- knowledge drills (work with zero API keys) ---------------------------------------------
trainer.get("/drill/question", (req, res) => {
  const continent = req.query.continent as string | undefined;
  const hideMeta = getSettings().prefs.hideMeta;
  const usable = (k: { kind?: string }) => !hideMeta || k.kind !== "meta";
  const pool = getCountries().filter((c) => (!continent || c.continent === continent) && c.clues.filter(usable).length + c.signature.filter(usable).length > 0);
  if (pool.length < 4) return res.status(404).json({ error: "Not enough countries in the knowledge base for this filter." });
  const stats = countryStats();
  const drillStats = new Map(
    (db.prepare("SELECT answer_country AS c, AVG(correct) AS acc, COUNT(*) AS n FROM drill_answers GROUP BY answer_country").all() as { c: string; acc: number; n: number }[]).map((r) => [r.c, r]),
  );
  // Favour countries you get wrong or have not seen.
  const weighted = pool.map((c) => {
    const d = drillStats.get(c.code);
    const r = stats.get(c.code);
    let w = d ? 0.4 + (1 - d.acc) * 2 : 1.6;
    if (r) w += (1 - r.avg / 5000) * 0.8;
    return { c, w };
  });
  const total = weighted.reduce((s, x) => s + x.w, 0);
  let roll = Math.random() * total;
  const target = (weighted.find((x) => (roll -= x.w) <= 0) || weighted[0]).c;
  let clues = [...target.signature.map((s) => ({ ...s, strength: "strong" as const })), ...target.clues.filter((c) => c.strength !== "weak")].filter(usable);
  if (!clues.length) clues = target.clues.filter(usable);
  const clue = clues[Math.floor(Math.random() * clues.length)];
  const distractorCodes = new Set<string>();
  for (const conf of target.confusions.sort(() => Math.random() - 0.5)) if (distractorCodes.size < 2 && getCountry(conf.code)) distractorCodes.add(conf.code);
  const sameCont = pool.filter((c) => c.continent === target.continent && c.code !== target.code).sort(() => Math.random() - 0.5);
  for (const c of sameCont) if (distractorCodes.size < 3) distractorCodes.add(c.code);
  for (const c of pool.sort(() => Math.random() - 0.5)) if (distractorCodes.size < 3 && c.code !== target.code) distractorCodes.add(c.code);
  const options = [target.code, ...distractorCodes].sort(() => Math.random() - 0.5).map((code) => ({ code, name: getCountry(code)!.name, flag: flagOf(code) }));
  // Hide the answer's own name if the clue text gives it away.
  const esc = target.name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const prompt = clue.text.replace(new RegExp(esc, "gi"), "this country");
  res.json({
    kind: "knowledge",
    id: `${target.code}:${clues.indexOf(clue)}`,
    category: clue.category,
    clueKind: clue.kind,
    source: clue.source,
    prompt,
    options,
    answer: target.code,
    explanation: target.summary,
    confusions: target.confusions.filter((x) => distractorCodes.has(x.code)),
  });
});

/** Image drill: a labelled clue from an analysed case, the player names the country. */
trainer.get("/drill/image", (_req, res) => {
  const hideMeta = getSettings().prefs.hideMeta;
  const rows = db.prepare("SELECT * FROM cases WHERE analysis_status = 'done' AND country_code IS NOT NULL").all() as CaseRow[];
  const candidates: { c: CaseRow; clue: any; file: string }[] = [];
  for (const r of rows) {
    const a = JSON.parse(r.analysis_json || "null");
    const imgs = db.prepare("SELECT id, file FROM images WHERE case_id = ? ORDER BY idx").all(r.id) as { id: string; file: string }[];
    for (const im of a?.images || []) {
      const img = imgs.find((x) => x.id === a.frameIds?.[im.index]) || imgs[im.index];
      if (!img) continue;
      for (const clue of im.clues || []) {
        const kind = clue.kind === "meta" || clue.kind === "world" ? clue.kind : kindFor(clue.category);
        if (hideMeta && kind === "meta") continue;
        if (clue.strength === "decisive" || clue.strength === "strong") candidates.push({ c: r, clue: { ...clue, kind }, file: img.file });
      }
    }
  }
  if (!candidates.length) return res.status(404).json({ error: "No analysed cases yet. Analyse a few locations and image drills unlock." });
  const pick = candidates[Math.floor(Math.random() * candidates.length)];
  const code = pick.c.country_code!;
  const k = getCountry(code);
  const distractors = new Set<string>();
  for (const x of k?.confusions || []) if (distractors.size < 2 && getCountry(x.code)) distractors.add(x.code);
  for (const x of pick.clue.pointsTo || []) if (distractors.size < 3 && x !== code && getCountry(x)) distractors.add(x);
  for (const x of getCountries().sort(() => Math.random() - 0.5)) if (distractors.size < 3 && x.code !== code && x.continent === k?.continent) distractors.add(x.code);
  for (const x of getCountries().sort(() => Math.random() - 0.5)) if (distractors.size < 3 && x.code !== code) distractors.add(x.code);
  const options = [code, ...distractors].sort(() => Math.random() - 0.5).map((c) => ({ code: c, name: getCountry(c)?.name || c, flag: flagOf(c) }));
  res.json({ kind: "image", id: `${pick.c.id}:${pick.clue.id}`, image: `/media/${pick.file}`, clue: pick.clue, options, answer: code, caseId: pick.c.id, region: pick.c.region });
});

trainer.post("/drill/answer", (req, res) => {
  const b = z.object({ kind: z.string(), id: z.string(), answer: z.string(), picked: z.string().nullable() }).parse(req.body);
  db.prepare("INSERT INTO drill_answers (id, kind, prompt_ref, answer_country, picked_country, correct, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)").run(
    newId("d_"),
    b.kind,
    b.id,
    b.answer,
    b.picked,
    b.picked === b.answer ? 1 : 0,
    now(),
  );
  res.json({ ok: true });
});

// ---- stats -------------------------------------------------------------------------------
trainer.get("/stats", (_req, res) => {
  const totals = db
    .prepare("SELECT COUNT(*) AS rounds, COALESCE(AVG(score),0) AS avgScore, COALESCE(MAX(score),0) AS best, SUM(CASE WHEN guess_country = answer_country THEN 1 ELSE 0 END) AS countryHits FROM rounds")
    .get() as any;
  const cases = db
    .prepare("SELECT COUNT(*) AS total, SUM(CASE WHEN analysis_status='done' THEN 1 ELSE 0 END) AS analyzed, SUM(CASE WHEN source='user' THEN 1 ELSE 0 END) AS mine FROM cases")
    .get() as any;
  const images = (db.prepare("SELECT COUNT(*) AS n FROM images").get() as any).n;
  const drills = db.prepare("SELECT COUNT(*) AS n, COALESCE(AVG(correct),0) AS acc FROM drill_answers").get() as any;
  const perCountry = (
    db
      .prepare(
        `SELECT answer_country AS code, COUNT(*) AS n, AVG(score) AS avg, SUM(CASE WHEN guess_country = answer_country THEN 1 ELSE 0 END) AS hits FROM rounds WHERE answer_country IS NOT NULL GROUP BY answer_country`,
      )
      .all() as any[]
  ).map((r) => ({ ...r, name: getCountry(r.code)?.name || r.code, flag: flagOf(r.code) }));
  const drillPerCountry = (
    db.prepare("SELECT answer_country AS code, COUNT(*) AS n, AVG(correct) AS acc FROM drill_answers GROUP BY answer_country").all() as any[]
  )
    // Photo drills also record answers like "alto" or "thai"; only countries belong here.
    .filter((r) => getCountry(r.code))
    .map((r) => ({ ...r, name: getCountry(r.code)!.name, flag: flagOf(r.code) }));
  const sessions = db.prepare("SELECT * FROM sessions WHERE finished_at IS NOT NULL ORDER BY started_at DESC LIMIT 12").all();
  const confusions = (
    db
      .prepare(
        "SELECT answer_country AS answer, guess_country AS guess, COUNT(*) AS n FROM rounds WHERE guess_country IS NOT NULL AND answer_country IS NOT NULL AND guess_country != answer_country GROUP BY answer_country, guess_country ORDER BY n DESC LIMIT 10",
      )
      .all() as any[]
  ).map((r) => ({ ...r, answerName: getCountry(r.answer)?.name || r.answer, guessName: getCountry(r.guess)?.name || r.guess, answerFlag: flagOf(r.answer), guessFlag: flagOf(r.guess) }));
  res.json({ totals, cases, images, drills, perCountry, drillPerCountry, sessions, confusions });
});
