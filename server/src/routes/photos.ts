import { Router } from "express";
import { db } from "../db.js";
import { getSettings } from "../config.js";
import { getCountry, getCountries, flagOf, type KClue } from "../knowledge/index.js";
import { getMap } from "../knowledge/maps.js";
import { PHOTO_SETS, availablePhotos, fetchMissingPhotos, getPhotos, hasPhoto, photoUrl, type PhotoSet, type PhotoSpec } from "../knowledge/photos.js";

export const photos = Router();

const shuffle = <T>(a: T[]) => [...a].sort(() => Math.random() - 0.5);
const pickOne = <T>(a: T[]) => a[Math.floor(Math.random() * a.length)];
const countryOpt = (code: string) => ({ code, name: getCountry(code)?.name || code, flag: flagOf(code) });
/** "the Netherlands", "the United States"… for use inside a sentence. */
const THE = new Set(["NL", "US", "GB", "PH", "DO", "AE", "FO", "VI", "MP", "CZ", "BS", "GM", "MV"]);
const inName = (code: string) => `${THE.has(code) ? "the " : ""}${getCountry(code)?.name || code}`;
const placeOf = (p: PhotoSpec) => `${getCountry(p.country)?.name || p.country}${p.region ? `, ${p.region}` : ""}`;

/** Which group of a reference map a country (or subdivision) belongs to. */
function groupsOf(mapId: string, code: string, sub?: string) {
  const m = getMap(mapId);
  if (!m) return [];
  const direct = sub ? m.groups.filter((g) => g.countries.includes(sub)) : [];
  return direct.length ? direct : m.groups.filter((g) => g.countries.includes(code));
}

function cluesAbout(code: string, categories: string[]): string[] {
  const c = getCountry(code);
  if (!c) return [];
  const hideMeta = getSettings().prefs.hideMeta;
  return [...c.signature, ...c.clues]
    .filter((k: KClue) => categories.includes(k.category) && (!hideMeta || k.kind !== "meta"))
    .map((k) => k.text)
    .slice(0, 4);
}

/** Pick a photo, favouring ones you have missed or not seen yet. */
function pickPhoto(pool: PhotoSpec[]) {
  const acc = new Map(
    (db.prepare("SELECT prompt_ref AS id, AVG(correct) AS acc FROM drill_answers WHERE kind LIKE 'photo:%' GROUP BY prompt_ref").all() as { id: string; acc: number }[]).map((r) => [r.id, r.acc]),
  );
  const weighted = pool.map((p) => ({ p, w: acc.has(p.id) ? 0.4 + (1 - acc.get(p.id)!) * 2 : 1.6 }));
  let roll = Math.random() * weighted.reduce((s, x) => s + x.w, 0);
  return (weighted.find((x) => (roll -= x.w) <= 0) || weighted[0]).p;
}

/** Three wrong countries: look-alikes first, then pictured countries nearby, then anywhere nearby. */
function countryDistractors(code: string, set: PhotoSet | null, n = 3, never: string[] = []) {
  const target = getCountry(code);
  const skip = new Set([code, ...never]);
  const out = new Set<string>();
  const pictured = new Set(availablePhotos().filter((p) => !set || p.set === set).map((p) => p.country));
  for (const x of shuffle(target?.confusions || [])) if (out.size < 2 && getCountry(x.code) && !skip.has(x.code)) out.add(x.code);
  const near = shuffle(getCountries().filter((c) => !skip.has(c.code) && c.continent === target?.continent));
  for (const c of near) if (out.size < n && pictured.has(c.code)) out.add(c.code);
  for (const c of near) if (out.size < n) out.add(c.code);
  for (const c of shuffle(getCountries())) if (out.size < n && !skip.has(c.code)) out.add(c.code);
  return [...out];
}

const panoOf = (p: PhotoSpec) => (p.lat != null && p.lng != null ? { lat: p.lat, lng: p.lng, heading: p.heading ?? 0, pitch: p.pitch ?? 0 } : null);
const base = (p: PhotoSpec) => ({
  kind: "photo",
  id: p.id,
  set: p.set,
  image: photoUrl(p.id),
  place: placeOf(p),
  country: countryOpt(p.country),
  note: p.note || null,
  pano: panoOf(p),
  video: p.video ? { id: p.video.id, t: p.video.t } : null,
});

function poleQuestion(p: PhotoSpec) {
  const power = groupsOf("power-lines", p.country)[0];
  return {
    ...base(p),
    qtype: "pole-country",
    prompt: "Whose poles are these?",
    options: shuffle([p.country, ...countryDistractors(p.country, "poles")]).map(countryOpt),
    answer: p.country,
    explain: [...cluesAbout(p.country, ["poles"]), ...(power ? [`Power lines here: ${power.label.toLowerCase()}.`] : [])],
  };
}

function powerQuestion(p: PhotoSpec | null) {
  const m = getMap("power-lines");
  if (!m) return null;
  // Half the time: a fact question about a country, with its picture shown after you answer.
  if (!p || Math.random() < 0.55) {
    const withPhotos = new Map<string, PhotoSpec>();
    for (const x of shuffle(availablePhotos().filter((x) => x.set === "power" || x.set === "poles"))) if (!withPhotos.has(x.country)) withPhotos.set(x.country, x);
    // Buried and mixed countries are the interesting ones, so ask about them more often than their share.
    const special = m.groups.filter((g) => g.id !== "overhead").flatMap((g) => g.countries);
    const code = Math.random() < 0.5 ? pickOne(special) : pickOne([...withPhotos.keys()].length ? [...withPhotos.keys()] : special);
    const g = groupsOf("power-lines", code)[0];
    if (!g) return null;
    const ex = availablePhotos().find((x) => x.country === code && x.set === "power") || withPhotos.get(code);
    const c = getCountry(code);
    return {
      kind: "photo",
      id: `power:${code}`,
      set: "power",
      qtype: "power-fact",
      image: null,
      revealImage: ex ? photoUrl(ex.id) : null,
      place: c?.name || code,
      country: countryOpt(code),
      note: ex?.note || null,
      pano: ex ? panoOf(ex) : null,
      prompt: `In ${inName(code)}, how do power lines usually run?`,
      options: m.groups.map((x) => ({ code: x.id, name: x.label, detail: x.look })),
      answer: g.id,
      explain: [g.look, ...(m.exceptions || []).slice(0, 1)],
    };
  }
  const g = groupsOf("power-lines", p.country)[0];
  return {
    ...base(p),
    qtype: "power-country",
    prompt: "Look at the wires, or the lack of them. Where is this?",
    options: shuffle([p.country, ...countryDistractors(p.country, "power")]).map(countryOpt),
    answer: p.country,
    explain: [g ? `${getCountry(p.country)?.name}: ${g.label.toLowerCase()}. ${g.look}` : "", ...cluesAbout(p.country, ["poles"]).slice(0, 2)].filter(Boolean),
  };
}

function stopQuestion(p: PhotoSpec) {
  const m = getMap("stop-signs");
  const groups = groupsOf("stop-signs", p.country, p.sub);
  // Countries that also use plain STOP: the more specific group is the one to learn.
  const g = groups.find((x) => x.id !== "stop-en") || groups[0];
  if (m && g && Math.random() < 0.6) {
    const others = shuffle(m.groups.filter((x) => x.id !== g.id)).slice(0, 3);
    // Name the places, not the word: the word is on the sign, the point is knowing where it is used.
    const FIRST = ["US", "GB", "DE", "FR", "RU", "AU", "MX", "BR", "JP", "IN", "ZA", "ES", "IT", "CA-QC", "TR", "TH", "KR", "ID", "PL", "NZ"];
    const rank = (c: string) => (FIRST.includes(c) ? FIRST.indexOf(c) : 99);
    const where = (codes: string[]) => {
      const n = [...codes].sort((a, b) => rank(a) - rank(b)).map((c) => (c === "CA-QC" ? "Québec" : c === "CA-NB" ? "New Brunswick" : getCountry(c)?.name || c));
      return n.length > 4 ? `${n.slice(0, 4).join(", ")} and ${n.length - 4} more` : n.join(", ");
    };
    return {
      ...base(p),
      qtype: "stop-region",
      prompt: "Where in the world do stop signs look like this?",
      options: shuffle([g, ...others]).map((x) => ({ code: x.id, name: where(x.countries) })),
      answer: g.id,
      explain: [`${g.label}: ${g.look}`, `Used in ${where(g.countries)}.`],
    };
  }
  return {
    ...base(p),
    qtype: "stop-country",
    prompt: "Which country is this stop sign in?",
    options: shuffle([p.country, ...countryDistractors(p.country, "stop")]).map(countryOpt),
    answer: p.country,
    explain: [g ? `${g.label}: ${g.look}` : "", ...cluesAbout(p.country, ["signs"]).slice(0, 2)].filter(Boolean),
  };
}

const SCRIPT_FAMILIES = [
  ["thai", "lao", "khmer", "tibetan"],
  ["devanagari", "bengali", "tamil", "telugu", "sinhala", "tibetan"],
  ["chinese", "japanese", "hangul"],
  ["cyrillic", "greek", "georgian", "latin"],
  ["arabic", "hebrew"],
];
function scriptQuestion(p: PhotoSpec) {
  const m = getMap("script");
  const g = m?.groups.find((x) => x.id === p.script);
  if (!m || !g) return null;
  const family = SCRIPT_FAMILIES.find((f) => f.includes(g.id)) || [];
  const pool = m.groups.filter((x) => x.id !== g.id && x.id !== "latin");
  const near = shuffle(pool.filter((x) => family.includes(x.id)));
  const rest = shuffle(pool.filter((x) => !family.includes(x.id)));
  const wrong = [...near, ...rest].slice(0, 3);
  const names = (codes: string[]) => {
    const n = codes.map((c) => getCountry(c)?.name || c);
    return n.length > 4 ? `${n.slice(0, 4).join(", ")} +${n.length - 4}` : n.join(", ");
  };
  if (Math.random() < 0.5) {
    return {
      ...base(p),
      qtype: "script-name",
      prompt: "Which script is on this sign?",
      options: shuffle([g, ...wrong]).map((x) => ({ code: x.id, name: x.label })),
      answer: g.id,
      explain: [`${g.label} is written in ${names(g.countries)}.`, ...cluesAbout(p.country, ["script"]).slice(0, 2)],
    };
  }
  return {
    ...base(p),
    qtype: "script-where",
    prompt: "Where is this script written?",
    options: shuffle([g, ...wrong]).map((x) => ({ code: x.id, name: names(x.countries), detail: x.label })),
    answer: g.id,
    explain: [`This is ${g.label}. It is written in ${names(g.countries)}.`, ...cluesAbout(p.country, ["script"]).slice(0, 2)],
  };
}

/** Plants, landscapes and road details: which country, with the clue itself as the explanation. */
function featureQuestion(p: PhotoSpec) {
  const c = getCountry(p.country);
  const clue = p.clue && c ? [...c.signature, ...c.clues, ...c.regions].find((k) => k.text.toLowerCase().includes(p.clue!.toLowerCase())) : undefined;
  const others = (p.also || []).map((x) => getCountry(x)?.name).filter(Boolean);
  return {
    ...base(p),
    qtype: p.set === "vegetation" ? "plant-country" : "detail-country",
    prompt: p.set === "vegetation" ? "Read the plants and the land. Where is this?" : "Which country does this detail give away?",
    options: shuffle([p.country, ...countryDistractors(p.country, null, 3, p.also)]).map(countryOpt),
    answer: p.country,
    video: p.video ? { id: p.video.id, t: p.video.t } : clue?.source ? { id: clue.source.video, t: clue.source.t } : null,
    explain: [clue ? ("name" in clue ? `${clue.name}: ${clue.text}` : clue.text) : "", others.length ? `Also seen in ${others.join(", ")}.` : ""].filter(Boolean),
  };
}

// ---- routes ----------------------------------------------------------------------------------
const CLUES_FOR: Record<PhotoSet, string[]> = { poles: ["poles"], power: ["poles"], stop: ["signs"], script: ["script"], vegetation: ["vegetation", "terrain"], detail: ["bollards", "infrastructure", "road_lines"] };

photos.get("/photos", (_req, res) => {
  const list = getPhotos().map((p) => {
    const c = getCountry(p.country);
    const extra: Record<string, string> = {};
    if (p.set === "script") extra.label = getMap("script")?.groups.find((g) => g.id === p.script)?.label || p.script || "";
    if (p.set === "stop") {
      const gs = groupsOf("stop-signs", p.country, p.sub);
      extra.label = (gs.find((x) => x.id !== "stop-en") || gs[0])?.label || "";
    }
    if (p.set === "power" || p.set === "poles") extra.power = groupsOf("power-lines", p.country)[0]?.label || "";
    return { ...p, ...extra, url: photoUrl(p.id), countryName: c?.name || p.country, flag: flagOf(p.country), continent: c?.continent || "", clues: cluesAbout(p.country, CLUES_FOR[p.set]) };
  });
  res.json({
    sets: PHOTO_SETS.map((s) => ({ ...s, count: getPhotos().filter((p) => p.set === s.id).length, available: getPhotos().filter((p) => p.set === s.id && hasPhoto(p.id)).length })),
    photos: list,
    missing: list.filter((p) => !p.url).length,
  });
});

photos.post("/photos/fetch", async (_req, res, next) => {
  try {
    res.json(await fetchMissingPhotos());
  } catch (e) {
    next(e);
  }
});

photos.get("/drill/photo", (req, res) => {
  const want = (req.query.set as string) || "mixed";
  const continent = req.query.continent as string | undefined;
  const pool = availablePhotos().filter((p) => (want === "mixed" || p.set === want) && (!continent || getCountry(p.country)?.continent === continent));
  if (want === "power" && !pool.length) {
    const q = powerQuestion(null);
    return q ? res.json(q) : res.status(404).json({ error: "No power-line data yet." });
  }
  if (!pool.length)
    return res.status(404).json({ error: getPhotos().length ? "The trainer photos are not downloaded yet. Use “Download photos” above." : "No trainer photos in the knowledge base yet." });
  for (let tries = 0; tries < 6; tries++) {
    const p = pickPhoto(pool);
    const q = p.set === "poles" ? (want === "mixed" && Math.random() < 0.25 ? powerQuestion(null) : poleQuestion(p)) : p.set === "power" ? powerQuestion(p) : p.set === "stop" ? stopQuestion(p) : p.set === "script" ? scriptQuestion(p) : featureQuestion(p);
    if (q) return res.json(q);
  }
  res.status(404).json({ error: "Could not build a question from these photos." });
});
