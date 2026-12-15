/**
 * Finds candidate Street View photos for the photo trainer. Developer tool: every candidate still
 * needs a human look before it goes into knowledge/photos.json.
 *
 *   npx tsx src/scripts/scoutPhotos.ts poles HU,RO,PL                # OSM poles, falls back to "eye"
 *   npx tsx src/scripts/scoutPhotos.ts eye HU,RO,PL                  # no OSM: the vision model picks frames with a pole
 *   npx tsx src/scripts/scoutPhotos.ts eyenear DE:48.9,12.3          # same, on roads around a town
 *   npx tsx src/scripts/scoutPhotos.ts stopcity MX:20.97,-89.62      # stop signs around a town [--per 2]
 *   npx tsx src/scripts/scoutPhotos.ts scripteye thai:18.79,98.99    # readable text in a script around a town
 *   npx tsx src/scripts/scoutPhotos.ts script thai:13.745,100.53     # same, aiming at OSM shops
 *   npx tsx src/scripts/scoutPhotos.ts buried NL,DK                  # roads with no overhead wires
 *   npx tsx src/scripts/scoutPhotos.ts road NL,DK                    # plain view along a road
 *   npx tsx src/scripts/scoutPhotos.ts sheet <set>                   # contact sheets of new candidates
 *   npx tsx src/scripts/scoutPhotos.ts accept poles-hu-1 stop-mx-2   # copy into the library
 *
 * How it aims the camera: a random point (in the country, or near a town) is snapped to the nearest
 * panorama with a free metadata call. Then either OpenStreetMap (Overpass) supplies an object to
 * point at, or a few frames along the road are shown to the configured vision model, which says
 * which one shows a pole, sign or script and where; the camera turns to it and zooms in. Only
 * Google's own coverage is used. Frames are stored as small WebP files in data/photos/candidates/
 * with their camera settings in a JSON file next to each. Static images count against the Google
 * free allowance and model calls against the AI budget (purpose "photos").
 */
import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";
import { DATA_DIR, KNOWLEDGE_DIR, PHOTO_DIR, getSettings } from "../config.js";
import { countryAt, haversineKm } from "../geo/countries.js";
import { panoMetadata, fetchStaticFrame } from "../services/images.js";
import { chat, extractJson } from "../llm/client.js";

const OUT = path.join(DATA_DIR, "photos");
const CAND_DIR = path.join(OUT, "candidates");
const UA = { "User-Agent": "GeoTrainer/0.1 (open-source training app)" };
// Public Overpass servers are often at capacity; try them in turn.
// Public Overpass servers. Others exist (overpass.private.coffee, overpass.kumi.systems) but were
// returning database errors when this was written; add them back if they recover.
const OVERPASS = ["https://maps.mail.ru/osm/tools/overpass/api/interpreter", "https://overpass-api.de/api/interpreter"];

export interface Candidate {
  id: string;
  set: string;
  country: string;
  panoId: string;
  lat: number;
  lng: number;
  heading: number;
  pitch: number;
  fov: number;
  date: string | null;
  target?: { lat: number; lng: number; tags?: Record<string, string> };
  script?: string;
  how: string;
}

/** Only Google's own cars and trekkers: user photospheres are not what GeoGuessr shows. */
const official = (m: { copyright?: string } | null) => !!m && /google/i.test(m.copyright || "");

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const rad = (d: number) => (d * Math.PI) / 180;
function bearing(a: { lat: number; lng: number }, b: { lat: number; lng: number }) {
  const y = Math.sin(rad(b.lng - a.lng)) * Math.cos(rad(b.lat));
  const x = Math.cos(rad(a.lat)) * Math.sin(rad(b.lat)) - Math.sin(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.cos(rad(b.lng - a.lng));
  return ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;
}
const meters = (a: { lat: number; lng: number }, b: { lat: number; lng: number }) => haversineKm(a.lat, a.lng, b.lat, b.lng) * 1000;

/** Mirrors that failed recently sit out for a while. */
const resting = new Map<string, number>();

async function overpass(q: string, rounds = 6): Promise<any[]> {
  // Public mirrors come and go, and some report errors as HTML with status 200.
  // Try the ones not resting, then back off and go round again.
  for (let round = 0; round < rounds; round++) {
    const ready = OVERPASS.filter((u) => (resting.get(u) || 0) < Date.now());
    for (const u of ready.sort(() => Math.random() - 0.5)) {
      try {
        const r = await fetch(u, {
          method: "POST",
          headers: { ...UA, "content-type": "application/x-www-form-urlencoded" },
          body: "data=" + encodeURIComponent(q),
          signal: AbortSignal.timeout(45000),
        });
        const text = await r.text();
        if (r.ok && text.startsWith("{")) {
          const j = JSON.parse(text);
          if (!/runtime error|timed out|out of memory/i.test(j.remark || "")) return j.elements || [];
        }
      } catch {
        /* fall through */
      }
      resting.set(u, Date.now() + 120_000);
    }
    const wait = [15, 30, 60, 90, 120, 120][round];
    console.log(`  overpass: no mirror answered, waiting ${wait} s`);
    await sleep(wait * 1000);
    if (round >= 1) resting.clear();
  }
  throw new Error("Overpass unavailable");
}

// ---- random points inside a country ---------------------------------------------------------
const world = JSON.parse(fs.readFileSync(path.resolve(import.meta.dirname, "../../assets/countries-50m.json"), "utf8"));
function bbox(code: string) {
  let [w, s, e, n] = [180, 90, -180, -90];
  for (const f of world.features.filter((f: any) => f.properties.code === code)) {
    const polys = f.geometry.type === "Polygon" ? [f.geometry.coordinates] : f.geometry.coordinates;
    for (const p of polys) for (const [x, y] of p[0]) (w = Math.min(w, x)), (e = Math.max(e, x)), (s = Math.min(s, y)), (n = Math.max(n, y));
  }
  return w <= e ? { w, s, e, n } : null;
}
/** Countries whose polygons include far-off islands: sample the main part only. */
const BOX: Record<string, { s: number; n: number; w: number; e: number }> = {
  NL: { s: 50.8, n: 53.5, w: 3.4, e: 7.2 },
  FR: { s: 42.3, n: 51.1, w: -4.8, e: 8.3 },
  NO: { s: 57.9, n: 71.2, w: 4.5, e: 31.2 },
  PT: { s: 36.9, n: 42.2, w: -9.6, e: -6.2 },
  ES: { s: 36.0, n: 43.8, w: -9.4, e: 3.4 },
  EC: { s: -5.0, n: 1.5, w: -81.1, e: -75.2 },
  DK: { s: 54.5, n: 57.8, w: 8.0, e: 12.7 },
};
/** Tiny places: look for panoramas close by, or the nearest one is across the border. */
const SMALL = new Set(["MC", "MO", "SG", "HK", "LI", "SM", "AD", "MT", "BM", "CW", "GU", "AS", "MP", "VI", "PM", "ST", "FO", "LU", "CY", "PS", "LB", "QA", "XK", "ME"]);

function randomPoint(code: string) {
  const b = BOX[code] || bbox(code);
  if (!b) return null;
  for (let i = 0; i < 400; i++) {
    const lat = b.s + Math.random() * (b.n - b.s);
    const lng = b.w + Math.random() * (b.e - b.w);
    if (countryAt(lat, lng)?.code === code) return { lat, lng };
  }
  return null;
}
async function randomPano(code: string) {
  for (let i = 0; i < (SMALL.has(code) ? 15 : 6); i++) {
    const p = randomPoint(code);
    if (!p) return null;
    const m = await panoMetadata(p.lat, p.lng, SMALL.has(code) ? 1500 : 20000, "photos");
    if (m && official(m) && countryAt(m.lat, m.lng)?.code === code) return m;
  }
  return null;
}

// ---- frames ----------------------------------------------------------------------------------
// One JSON sidecar per frame, so several scouts can run side by side.
function loadCandidates(): Candidate[] {
  if (!fs.existsSync(CAND_DIR)) return [];
  return fs
    .readdirSync(CAND_DIR)
    .filter((f) => f.endsWith(".json"))
    .map((f) => JSON.parse(fs.readFileSync(path.join(CAND_DIR, f), "utf8")) as Candidate);
}
async function shoot(c: Omit<Candidate, "id">, frame?: Buffer) {
  const stem = `${c.set}-${c.script ? c.script + "-" : ""}${c.country.toLowerCase()}`;
  let n = 1;
  while (fs.existsSync(path.join(CAND_DIR, `${stem}-${n}.json`))) n++;
  const id = `${stem}-${n}`;
  const buf = frame || (await fetchStaticFrame({ panoId: c.panoId, heading: c.heading, pitch: c.pitch, fov: c.fov, size: "640x400", purpose: "photos" }));
  fs.mkdirSync(CAND_DIR, { recursive: true });
  await sharp(buf).webp({ quality: 58 }).toFile(path.join(CAND_DIR, `${id}.webp`));
  fs.writeFileSync(path.join(CAND_DIR, `${id}.json`), JSON.stringify({ id, ...c }, null, 1));
  console.log("  shot", id, c.how);
  return id;
}

/** A panorama 4-35 m from the object, facing it. */
async function aimAt(target: { lat: number; lng: number }, minM = 4, maxM = 35) {
  const m = await panoMetadata(target.lat, target.lng, maxM, "photos");
  if (!m || !official(m)) return null;
  const d = meters(m, target);
  if (d < minM || d > maxM) return null;
  return { m, heading: bearing(m, target), d };
}

async function scoutPoles(code: string) {
  for (let attempt = 0; attempt < 3; attempt++) {
    const p = await randomPano(code);
    if (!p) return false;
    // Poles mapped as nodes, plus the vertices of mapped distribution lines (each one is a pole),
    // but only those within a few metres of a road so the car actually drove past them.
    const at = `${p.lat},${p.lng}`;
    // (Only poles a panorama stands right next to get used, so they are roadside by construction.)
    const poles = await overpass(
      `[out:json][timeout:25];(node["power"="pole"](around:1500,${at});way["power"="minor_line"](around:1500,${at}););(node._;node(w);)->.n;node.n[power!=tower];out 80;`,
    );
    for (const pole of poles.sort(() => Math.random() - 0.5).slice(0, 12)) {
      const a = await aimAt({ lat: pole.lat, lng: pole.lon }, 6, 16);
      if (!a || countryAt(a.m.lat, a.m.lng)?.code !== code) continue;
      await shoot({ set: "poles", country: code, panoId: a.m.panoId, lat: a.m.lat, lng: a.m.lng, heading: a.heading, pitch: 12, fov: 80, date: a.m.date, target: { lat: pole.lat, lng: pole.lon, tags: pole.tags }, how: `osm ${pole.tags?.power === "pole" ? "pole" : "line vertex"} ${Math.round(a.d)} m` });
      return true;
    }
    await sleep(1000);
  }
  console.log(`  ${code}: no mapped poles near roads found`);
  return false;
}

/** The point `dist` metres from vertex k along a way's geometry, stepping by `dir` (+1 or -1). */
function walkAlong(g: { lat: number; lon: number }[], k: number, dir: number, dist: number) {
  let left = dist;
  let i = k;
  while (g[i + dir]) {
    const a = { lat: g[i].lat, lng: g[i].lon };
    const b = { lat: g[i + dir].lat, lng: g[i + dir].lon };
    const seg = meters(a, b);
    if (seg >= left) return { lat: a.lat + ((b.lat - a.lat) * left) / seg, lng: a.lng + ((b.lng - a.lng) * left) / seg };
    left -= seg;
    i += dir;
  }
  return null;
}

/** Which way the road runs at a panorama: look for the neighbouring panoramas (metadata is free). */
async function roadBearing(m: { lat: number; lng: number; panoId: string }) {
  const found: number[] = [];
  for (let b = 0; b < 360; b += 45) {
    const r = (b * Math.PI) / 180;
    const probe = { lat: m.lat + (14 * Math.cos(r)) / 111320, lng: m.lng + (14 * Math.sin(r)) / (111320 * Math.cos((m.lat * Math.PI) / 180)) };
    const n = await panoMetadata(probe.lat, probe.lng, 8, "photos");
    if (n && n.panoId !== m.panoId && meters(m, n) > 4 && meters(m, n) < 25) found.push(bearing(m, n));
  }
  return found.length ? found[0] : null;
}

/** Ask the vision model which frames show a utility pole well. Scores 0 (none) to 3 (close, whole pole, sharp). */
async function judgePoles(frames: Buffer[]) {
  const content: any[] = [
    {
      type: "text",
      text:
        `You get ${frames.length} Street View frames. For each, say whether a utility pole (an electricity or telephone pole) stands within about 40 m of the camera and is clearly visible. ` +
        `Score 0 = no pole, 1 = only far away or mostly hidden, 2 = clear, 3 = close and sharp with its top, crossarm or insulators in view. ` +
        `Also name its material (wood, concrete, metal or unknown) and describe it in at most 14 words (shape, crossarm, insulators, markings). ` +
        `Reply as JSON: {"frames":[{"score":0,"material":"wood","look":"..."}]} in frame order.`,
    },
    ...frames.map((f) => ({ type: "image_url", image_url: { url: `data:image/jpeg;base64,${f.toString("base64")}`, detail: "low" } })),
  ];
  const r = await chat([{ role: "user", content }], { json: true, maxTokens: 600, settings: { ...getSettings().llm, thinking: false }, purpose: "photos" });
  return (extractJson(r.content)?.frames || []) as { score: number; material: string; look: string }[];
}

/** Without OpenStreetMap: look diagonally along the road from random panoramas and let the vision model pick. */
async function scoutPolesByEye(code: string, near?: { lat: number; lng: number }) {
  for (let attempt = 0; attempt < 6; attempt++) {
    let m: any = null;
    if (near) {
      // Country roads within a few kilometres of a town, where poles are common.
      const r = 800 + Math.random() * 4000;
      const a = Math.random() * 2 * Math.PI;
      m = await panoMetadata(near.lat + (r * Math.cos(a)) / 111320, near.lng + (r * Math.sin(a)) / (111320 * Math.cos((near.lat * Math.PI) / 180)), 400, "photos");
      if (!m || !official(m) || countryAt(m.lat, m.lng)?.code !== code) continue;
    } else m = await randomPano(code);
    if (!m) return false;
    const road = (await roadBearing(m)) ?? Math.random() * 360;
    const views = [road + 35, road - 35, road + 180 + 35, road + 180 - 35].map((h) => (h + 360) % 360);
    const frames = await Promise.all(views.map((h) => fetchStaticFrame({ panoId: m.panoId, heading: h, pitch: 10, fov: 80, size: "640x400", purpose: "photos" })));
    const small = await Promise.all(frames.map((f) => sharp(f).webp({ quality: 58 }).toBuffer()));
    const verdict = await judgePoles(await Promise.all(frames.map((f) => sharp(f).resize(512).jpeg({ quality: 70 }).toBuffer()))).catch((e) => (console.log("  judge failed:", String(e).slice(0, 160)), []));
    let best = -1;
    verdict.forEach((v, i) => {
      if (v && v.score >= 2 && (best < 0 || v.score > verdict[best].score)) best = i;
    });
    if (best < 0) continue;
    const v = verdict[best];
    await shoot({ set: "poles", country: code, panoId: m.panoId, lat: m.lat, lng: m.lng, heading: views[best], pitch: 10, fov: 80, date: m.date, how: `by eye ${v.score}/3: ${v.material}, ${v.look}` }, small[best]);
    return true;
  }
  return false;
}

const SCRIPT_NAMES: Record<string, string> = {
  thai: "Thai", lao: "Lao", khmer: "Khmer", hangul: "Korean Hangul", japanese: "Japanese (kana and kanji)", chinese: "Chinese characters",
  cyrillic: "Cyrillic", greek: "Greek", hebrew: "Hebrew", arabic: "Arabic", devanagari: "Devanagari", bengali: "Bengali",
  tamil: "Tamil", sinhala: "Sinhala", tibetan: "Tibetan (Dzongkha)", georgian: "Georgian",
};

/** Random panoramas near a town centre; the vision model keeps frames with readable text in the script. */
async function scoutScriptByEye(script: string, lat: number, lng: number, per: number) {
  const name = SCRIPT_NAMES[script];
  let got = 0;
  let fallback: { m: any; view: number; v: { score: number; x?: number; where: string } } | null = null;
  for (let attempt = 0; attempt < 8 && got < per; attempt++) {
    const r = Math.random() * 1200;
    const a = Math.random() * 2 * Math.PI;
    const m = await panoMetadata(lat + (r * Math.cos(a)) / 111320, lng + (r * Math.sin(a)) / (111320 * Math.cos((lat * Math.PI) / 180)), 60, "photos");
    if (!m || !official(m)) continue;
    const road = (await roadBearing(m)) ?? Math.random() * 360;
    const views = [road + 50, road - 50, road + 180 + 50, road + 180 - 50].map((h) => (h + 360) % 360);
    const frames = await Promise.all(views.map((h) => fetchStaticFrame({ panoId: m.panoId, heading: h, pitch: 4, fov: 70, size: "640x400", purpose: "photos" })));
    const jpgs = await Promise.all(frames.map((f) => sharp(f).resize(640).jpeg({ quality: 75 }).toBuffer()));
    const content: any[] = [
      {
        type: "text",
        text:
          `You get ${frames.length} Street View frames. For each, rate how well it shows text written in ${name} script: ` +
          `0 = none, 1 = small or blurred, 2 = readable but small, 3 = big and sharp: whole words whose letters are at least 1/25 of the image height, e.g. a shop sign or road sign close to the camera. Be strict. Only count ${name}; ignore Latin letters. ` +
          `Also give x, the horizontal centre of the best ${name} text as a fraction of the width (0 = left edge, 1 = right edge), and say in at most 12 words where it is. ` +
          `Reply as JSON: {"frames":[{"score":0,"x":0.5,"where":"..."}]} in frame order.`,
      },
      ...jpgs.map((f) => ({ type: "image_url", image_url: { url: `data:image/jpeg;base64,${f.toString("base64")}`, detail: "high" } })),
    ];
    const res = await chat([{ role: "user", content }], { json: true, maxTokens: 500, settings: { ...getSettings().llm, thinking: false }, purpose: "photos" }).catch((e) => (console.log("  judge failed:", String(e).slice(0, 160)), null));
    const verdict = ((res && extractJson(res.content)?.frames) || []) as { score: number; x?: number; where: string }[];
    let best = -1;
    verdict.forEach((v, i) => {
      if (v && v.score >= 2 && (best < 0 || v.score > verdict[best].score)) best = i;
    });
    if (best < 0) continue;
    const v = verdict[best];
    // A 2 is only kept if nothing better turns up in the remaining tries.
    if (v.score < 3 && attempt < 7) {
      fallback ||= { m, view: views[best], v };
      continue;
    }
    await shootScript(script, m, views[best], v);
    got++;
  }
  if (!got && fallback) {
    await shootScript(script, fallback.m, fallback.view, fallback.v);
    got++;
  }
  return got;
}

/** Turn towards the text the judge found and zoom in. */
async function shootScript(script: string, m: any, view: number, v: { score: number; x?: number; where: string }) {
  const x = typeof v.x === "number" && v.x >= 0 && v.x <= 1 ? v.x : 0.5;
  const heading = (view + (x - 0.5) * 70 + 360) % 360;
  const code = countryAt(m.lat, m.lng)?.code || "??";
  await shoot({ set: "script", script, country: code, panoId: m.panoId, lat: m.lat, lng: m.lng, heading, pitch: 4, fov: 45, date: m.date, how: `by eye ${v.score}/3: ${v.where}` });
}

/** Roads with nothing overhead, for countries that bury their lines. */
async function scoutBuriedByEye(code: string) {
  for (let attempt = 0; attempt < 5; attempt++) {
    const m = await randomPano(code);
    if (!m) return false;
    const road = (await roadBearing(m)) ?? Math.random() * 360;
    const views = [road, road + 180].map((h) => (h + 360) % 360);
    const frames = await Promise.all(views.map((h) => fetchStaticFrame({ panoId: m.panoId, heading: h, pitch: 6, fov: 90, size: "640x400", purpose: "photos" })));
    const jpgs = await Promise.all(frames.map((f) => sharp(f).resize(512).jpeg({ quality: 72 }).toBuffer()));
    const content: any[] = [
      {
        type: "text",
        text:
          `You get ${frames.length} Street View frames. For each, score 0-3 how well it shows an ordinary road where you would expect power lines but there are none: ` +
          `3 = a road or street clearly runs ahead, houses or fields beside it, and there are NO utility poles, overhead wires or pylons anywhere; 2 = same but a less typical scene; ` +
          `0 = any pole or overhead wire visible, or no road visible. Reply as JSON: {"frames":[{"score":0}]} in frame order.`,
      },
      ...jpgs.map((f) => ({ type: "image_url", image_url: { url: `data:image/jpeg;base64,${f.toString("base64")}`, detail: "low" } })),
    ];
    const res = await chat([{ role: "user", content }], { json: true, maxTokens: 200, settings: { ...getSettings().llm, thinking: false }, purpose: "photos" }).catch(() => null);
    const verdict = ((res && extractJson(res.content)?.frames) || []) as { score: number }[];
    const best = verdict.findIndex((v) => v && v.score >= 3);
    if (best < 0) continue;
    await shoot({ set: "power", country: code, panoId: m.panoId, lat: m.lat, lng: m.lng, heading: views[best], pitch: 6, fov: 90, date: m.date, how: "by eye: no wires" }, await sharp(frames[best]).webp({ quality: 58 }).toBuffer());
    return true;
  }
  return false;
}

/** Ask the vision model where a stop sign is and what it says. */
async function judgeStops(frames: Buffer[]) {
  const jpgs = await Promise.all(frames.map((f) => sharp(f).resize(640).jpeg({ quality: 75 }).toBuffer()));
  const content: any[] = [
    {
      type: "text",
      text:
        `You get ${frames.length} Street View frames. For each, rate how clearly a stop sign is visible: a red octagon, or in Japan a red downward-pointing triangle. ` +
        `0 = none, 1 = tiny, edge-on, from behind or blurred, 2 = visible with its word readable, 3 = close, facing the camera, word easy to read. ` +
        `Give x, the sign's horizontal centre as a fraction of the width (0 = left edge, 1 = right edge), and the word on it exactly as written (STOP, ALTO, PARE, ARRÊT, DUR, BERHENTI, قف, 止まれ, 정지, หยุด, ЗОГС…), or "" if none. ` +
        `Reply as JSON: {"frames":[{"score":0,"x":0.5,"text":""}]} in frame order.`,
    },
    ...jpgs.map((f) => ({ type: "image_url", image_url: { url: `data:image/jpeg;base64,${f.toString("base64")}`, detail: "high" } })),
  ];
  const res = await chat([{ role: "user", content }], { json: true, maxTokens: 400, settings: { ...getSettings().llm, thinking: false }, purpose: "photos" }).catch((e) => (console.log("  judge failed:", String(e).slice(0, 160)), null));
  return ((res && extractJson(res.content)?.frames) || []) as { score: number; x?: number; text?: string }[];
}

/** Shoot a few headings from one panorama; if the model sees a stop sign, turn to it and zoom in. */
async function stopFromPano(code: string, m: any, views: number[], fov: number, how: string, target?: { lat: number; lng: number }) {
  const hs = views.map((h) => (h + 360) % 360);
  const frames = await Promise.all(hs.map((h) => fetchStaticFrame({ panoId: m.panoId, heading: h, pitch: 1, fov, size: "640x400", purpose: "photos" })));
  const verdict = await judgeStops(frames);
  console.log(`  ${code} ${how}: ${verdict.map((v) => `${v?.score ?? "?"}${v?.text ? ` ${v.text}` : ""}`).join(" | ") || "no verdict"}`);
  let best = -1;
  // A small sign whose word could still be read is fine too: the zoomed shot makes it bigger.
  const usable = (v: { score: number; text?: string }) => v && (v.score >= 2 || (v.score === 1 && !!v.text));
  verdict.forEach((v, i) => {
    if (usable(v) && (best < 0 || v.score > verdict[best].score)) best = i;
  });
  if (best < 0) return false;
  const v = verdict[best];
  const x = typeof v.x === "number" && v.x >= 0 && v.x <= 1 ? v.x : 0.5;
  const heading = (hs[best] + (x - 0.5) * fov + 360) % 360;
  await shoot({ set: "stop", country: code, panoId: m.panoId, lat: m.lat, lng: m.lng, heading, pitch: 1, fov: 34, date: m.date, target, how: `${how}, by eye ${v.score}/3 "${v.text || ""}"` });
  return true;
}

/** No OpenStreetMap: random streets around a town centre. */
async function stopsRandom(code: string, lat: number, lng: number, per: number, leftDriving: boolean) {
  let got = 0;
  for (let attempt = 0; attempt < 10 && got < per; attempt++) {
    const r = Math.random() * 1500;
    const a = Math.random() * 2 * Math.PI;
    const m = await panoMetadata(lat + (r * Math.cos(a)) / 111320, lng + (r * Math.sin(a)) / (111320 * Math.cos((lat * Math.PI) / 180)), 60, "photos");
    if (!m || !official(m) || countryAt(m.lat, m.lng)?.code !== code) continue;
    const road = (await roadBearing(m)) ?? Math.random() * 360;
    const side = leftDriving ? -1 : 1;
    if (await stopFromPano(code, m, [road + side * 25, road + 180 + side * 25, road + side * 75, road + 180 + side * 75], 70, "random street")) got++;
  }
  return got;
}

async function scoutStop(code: string, leftDriving: boolean, near?: { lat: number; lng: number }, per = 1) {
  let got = 0;
  for (let attempt = 0; attempt < (near ? 1 : 6); attempt++) {
    const p = near || (await randomPano(code));
    if (!p) return false;
    const els = await overpass(`[out:json][timeout:25];node["highway"="stop"](around:${near ? 2500 : 4000},${p.lat},${p.lng})->.s;way(bn.s)["highway"];out geom;.s out 60;`, near ? 2 : 6).catch(() => [] as any[]);
    const stops = els.filter((e) => e.type === "node").sort(() => Math.random() - 0.5);
    const ways = els.filter((e) => e.type === "way");
    for (const s of stops.slice(0, near ? 8 : 5)) {
      if (got >= per) return true;
      const w = ways.find((w) => (w.nodes || []).includes(s.id));
      if (!w) continue;
      const k = w.nodes.indexOf(s.id);
      // Which side cars come from: the direction tag if there is one, else whichever side the way continues on.
      const dirs = s.tags?.direction === "backward" ? [1] : s.tags?.direction === "forward" ? [-1] : k === 0 ? [1] : k === w.nodes.length - 1 ? [-1] : [-1, 1];
      const stop = { lat: s.lat, lng: s.lon };
      let shot = false;
      for (const dir of dirs) {
        // Walk 18 m back along the approach road; that is where the sign is in view, ahead on the kerb.
        const stand = walkAlong(w.geometry, k, dir, 18);
        if (!stand) continue;
        const m = await panoMetadata(stand.lat, stand.lng, 8, "photos");
        if (!m || !official(m) || countryAt(m.lat, m.lng)?.code !== code) continue;
        const d = meters(m, stop);
        if (d < 10 || d > 28) continue;
        // The sign stands on the driving side, a few metres off the centre line; look there and a little wider.
        const b = bearing(m, stop);
        const side = leftDriving ? -1 : 1;
        if (!(await stopFromPano(code, m, [b + side * 15, b + side * 50, b - side * 25], 60, `osm stop ${Math.round(d)} m back`, stop))) continue;
        shot = true;
        break;
      }
      if (!shot) continue;
      got++;
      if (!near) return true;
    }
    if (near) return got > 0;
    await sleep(1200);
  }
  return false;
}

const SCRIPT_RE: Record<string, string> = {
  thai: "[\\u0E00-\\u0E7F]", lao: "[\\u0E80-\\u0EFF]", khmer: "[\\u1780-\\u17FF]", hangul: "[\\uAC00-\\uD7AF]",
  japanese: "[\\u3040-\\u30FF]", chinese: "[\\u4E00-\\u9FFF]", cyrillic: "[\\u0400-\\u04FF]", greek: "[\\u0370-\\u03FF]",
  hebrew: "[\\u0590-\\u05FF]", arabic: "[\\u0600-\\u06FF]", devanagari: "[\\u0900-\\u097F]", bengali: "[\\u0980-\\u09FF]",
  tamil: "[\\u0B80-\\u0BFF]", sinhala: "[\\u0D80-\\u0DFF]", tibetan: "[\\u0F00-\\u0FFF]", georgian: "[\\u10A0-\\u10FF]",
  gurmukhi: "[\\u0A00-\\u0A7F]", gujarati: "[\\u0A80-\\u0AFF]", telugu: "[\\u0C00-\\u0C7F]", kannada: "[\\u0C80-\\u0CFF]", malayalam: "[\\u0D00-\\u0D7F]",
};
async function scoutScript(script: string, lat: number, lng: number, per: number) {
  const re = SCRIPT_RE[script];
  const els = await overpass(`[out:json][timeout:30];nwr["name"~"${re}"]["shop"](around:2500,${lat},${lng});out center 60;`);
  let got = 0;
  for (const e of els.sort(() => Math.random() - 0.5)) {
    if (got >= per) break;
    const t = { lat: e.lat ?? e.center?.lat, lng: e.lon ?? e.center?.lon };
    if (t.lat == null) continue;
    const a = await aimAt(t, 6, 30);
    if (!a) continue;
    const code = countryAt(a.m.lat, a.m.lng)?.code || "??";
    await shoot({ set: "script", script, country: code, panoId: a.m.panoId, lat: a.m.lat, lng: a.m.lng, heading: a.heading, pitch: 6, fov: 60, date: a.m.date, target: { ...t, tags: { name: e.tags?.name } }, how: `shop "${e.tags?.name}" ${Math.round(a.d)} m` });
    got++;
  }
  return got;
}

async function scoutRoad(code: string) {
  const p = await randomPano(code);
  if (!p) return false;
  const ways = await overpass(`[out:json][timeout:25];way["highway"](around:25,${p.lat},${p.lng});out geom 1;`);
  const g = ways[0]?.geometry;
  const road = g && g.length > 1 ? bearing({ lat: g[0].lat, lng: g[0].lon }, { lat: g[1].lat, lng: g[1].lon }) : Math.random() * 360;
  await shoot({ set: "power", country: code, panoId: p.panoId, lat: p.lat, lng: p.lng, heading: road, pitch: 8, fov: 90, date: p.date, how: "along the road" });
  return true;
}

async function sheet(set: string) {
  const libFile = path.join(KNOWLEDGE_DIR, "photos.json");
  const kept = new Set<string>(fs.existsSync(libFile) ? JSON.parse(fs.readFileSync(libFile, "utf8")).map((x: any) => x.id) : []);
  const list = loadCandidates().filter((c) => c.set === set && !kept.has(c.id) && fs.existsSync(path.join(CAND_DIR, `${c.id}.webp`)));
  const dir = path.join(OUT, "sheets");
  fs.mkdirSync(dir, { recursive: true });
  const W = 400, H = 250, COLS = 3, ROWS = 3;
  for (let i = 0; i < list.length; i += COLS * ROWS) {
    const page = list.slice(i, i + COLS * ROWS);
    const tiles = await Promise.all(
      page.map(async (c, j) => {
        const img = await sharp(path.join(CAND_DIR, `${c.id}.webp`)).resize(W, H).toBuffer();
        const label = Buffer.from(`<svg width="${W}" height="26"><rect width="${W}" height="26" fill="#000" opacity="0.7"/><text x="6" y="18" font-size="16" fill="#fff" font-family="sans-serif">${c.id}</text></svg>`);
        return [{ input: img, left: (j % COLS) * W, top: Math.floor(j / COLS) * H }, { input: label, left: (j % COLS) * W, top: Math.floor(j / COLS) * H }];
      }),
    );
    const file = path.join(dir, `${set}-${String(i / (COLS * ROWS) + 1).padStart(2, "0")}.jpg`);
    await sharp({ create: { width: W * COLS, height: H * Math.ceil(page.length / COLS), channels: 3, background: "#000" } })
      .composite(tiles.flat())
      .jpeg({ quality: 78 })
      .toFile(file);
    console.log(file);
  }
}

// ---- CLI ---------------------------------------------------------------------------------------
const [mode, ...rest] = process.argv.slice(2);
const per = Number(rest.find((a, i) => rest[i - 1] === "--per") || 1);
const args = rest.filter((a, i) => !a.startsWith("--") && rest[i - 1] !== "--per");
const LEFT = new Set(["GB", "IE", "MT", "CY", "JP", "HK", "MO", "TH", "MY", "SG", "ID", "IN", "LK", "BD", "NP", "BT", "PK", "AU", "NZ", "ZA", "BW", "NA", "LS", "SZ", "KE", "UG", "TZ", "MZ", "ZW", "ZM", "MW", "IM", "JE", "GG", "VI", "BM"]);

if (mode === "sheet") await sheet(args[0]);
else if (mode === "accept") {
  // accept poles-hu-1 stop-alto-mx-2 …: copy into the library and record where each was taken.
  const file = path.join(KNOWLEDGE_DIR, "photos.json");
  const lib: any[] = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, "utf8")) : [];
  for (const id of args) {
    const c = JSON.parse(fs.readFileSync(path.join(CAND_DIR, `${id}.json`), "utf8"));
    const spec = {
      id: c.id, set: c.set, country: c.country, ...(c.script ? { script: c.script } : {}),
      panoId: c.panoId, lat: +c.lat.toFixed(6), lng: +c.lng.toFixed(6), heading: Math.round(c.heading), pitch: c.pitch, fov: c.fov, date: c.date || null,
    };
    fs.copyFileSync(path.join(CAND_DIR, `${id}.webp`), path.join(PHOTO_DIR, `${id}.webp`));
    const i = lib.findIndex((x) => x.id === id);
    if (i >= 0) lib[i] = { ...lib[i], ...spec };
    else lib.push(spec);
  }
  lib.sort((a, b) => a.set.localeCompare(b.set) || a.country.localeCompare(b.country) || a.id.localeCompare(b.id));
  fs.writeFileSync(file, JSON.stringify(lib, null, 1) + "\n");
  console.log(`${args.length} accepted; library has ${lib.length}`);
}
else if (mode === "eyenear") {
  // CODE:lat,lng — poles on roads around a town.
  for (const a of args) {
    const [code, ll] = a.split(":");
    const [lat, lng] = ll.split(",").map(Number);
    console.log(code, (await scoutPolesByEye(code, { lat, lng })) ? "ok" : "nothing found");
  }
} else if (mode === "stopcity") {
  // CODE:lat,lng — stop signs mapped around a town, where OpenStreetMap has many.
  for (const a of args) {
    const [code, ll] = a.split(":");
    const [lat, lng] = ll.split(",").map(Number);
    const ok = (await scoutStop(code, LEFT.has(code), { lat, lng }, per)) || (await stopsRandom(code, lat, lng, per, LEFT.has(code))) > 0;
    console.log(code, ok ? "ok" : "nothing found");
  }
}
else if (mode === "script" || mode === "scripteye") {
  for (const a of args) {
    const [script, ll] = a.split(":");
    const [lat, lng] = ll.split(",").map(Number);
    console.log(script, "→", mode === "script" ? await scoutScript(script, lat, lng, per) : await scoutScriptByEye(script, lat, lng, per));
  }
} else {
  const codes = (args[0] || "").split(",").filter(Boolean);
  const set = mode === "road" || mode === "buried" ? "power" : mode === "eye" ? "poles" : mode;
  for (const code of codes) {
    // Resume: count what an earlier run already found for this country.
    let ok = fs.readdirSync(CAND_DIR).filter((f) => f.startsWith(`${set}-${code.toLowerCase()}-`) && f.endsWith(".webp")).length;
    for (let i = ok; i < per; i++) {
      const done = mode === "poles" ? await scoutPoles(code).catch(() => scoutPolesByEye(code)) : mode === "eye" ? await scoutPolesByEye(code) : mode === "buried" ? await scoutBuriedByEye(code) : mode === "stop" ? await scoutStop(code, LEFT.has(code)) : await scoutRoad(code);
      if (done) ok++;
    }
    console.log(code, ok ? `${ok} candidate(s)` : "nothing found");
  }
}
process.exit(0);
