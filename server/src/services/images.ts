import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";
import { IMAGE_DIR, getSettings } from "../config.js";
import { db, newId, now, type ImageRow } from "../db.js";
import { recordGoogle } from "./usage.js";

export const MAX_IMAGES_PER_CASE = 20;

export function imageCount(caseId: string) {
  return (db.prepare("SELECT COUNT(*) AS n FROM images WHERE case_id = ?").get(caseId) as { n: number }).n;
}

/** Store an image buffer (re-encoded as JPEG, capped at 2400 px) and register it on a case. */
export async function saveImage(
  caseId: string,
  buf: Buffer,
  meta: { source: string; panoId?: string | null; heading?: number | null; pitch?: number | null; fov?: number | null; note?: string },
) {
  if (imageCount(caseId) >= MAX_IMAGES_PER_CASE) throw new Error(`A case holds at most ${MAX_IMAGES_PER_CASE} images.`);
  const id = newId("img_");
  const dir = path.join(IMAGE_DIR, caseId);
  fs.mkdirSync(dir, { recursive: true });
  const file = `${caseId}/${id}.jpg`;
  const out = await sharp(buf).rotate().resize({ width: 2400, height: 2400, fit: "inside", withoutEnlargement: true }).jpeg({ quality: 88 }).toBuffer({ resolveWithObject: true });
  fs.writeFileSync(path.join(IMAGE_DIR, file), out.data);
  const idx = ((db.prepare("SELECT MAX(idx) AS m FROM images WHERE case_id = ?").get(caseId) as { m: number | null }).m ?? -1) + 1;
  db.prepare(
    `INSERT INTO images (id, case_id, idx, file, width, height, source, pano_id, heading, pitch, fov, note, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(id, caseId, idx, file, out.info.width, out.info.height, meta.source, meta.panoId ?? null, meta.heading ?? null, meta.pitch ?? null, meta.fov ?? null, meta.note ?? "", now());
  return db.prepare("SELECT * FROM images WHERE id = ?").get(id) as ImageRow;
}

export class StreetViewError extends Error {}

function key() {
  const k = getSettings().google.mapsApiKey;
  if (!k) throw new StreetViewError("No Google Maps API key set. Add one under Settings → Google Maps.");
  return k;
}

/** Street View Static API metadata: nearest outdoor panorama to a point (free call). */
export async function panoMetadata(lat: number, lng: number, radius = 1000, purpose = "lookup") {
  const url = `https://maps.googleapis.com/maps/api/streetview/metadata?location=${lat},${lng}&radius=${radius}&source=outdoor&key=${key()}`;
  const j: any = await (await fetch(url)).json();
  recordGoogle("sv_metadata", 1, purpose);
  if (j.status !== "OK") return null;
  return { panoId: j.pano_id as string, lat: j.location.lat as number, lng: j.location.lng as number, date: (j.date as string) || null, copyright: j.copyright as string };
}

/** Download one Street View Static API frame (max 640×640 on the standard plan). */
export async function fetchStaticFrame(p: {
  panoId?: string | null;
  lat?: number;
  lng?: number;
  heading: number;
  pitch: number;
  fov: number;
  purpose?: string;
  caseId?: string | null;
  /** WIDTHxHEIGHT, at most 640 on each side (standard plan). */
  size?: string;
}) {
  const loc = p.panoId ? `pano=${encodeURIComponent(p.panoId)}` : `location=${p.lat},${p.lng}`;
  const fov = Math.max(10, Math.min(120, Math.round(p.fov)));
  const url = `https://maps.googleapis.com/maps/api/streetview?size=${p.size || "640x640"}&${loc}&heading=${p.heading.toFixed(1)}&pitch=${p.pitch.toFixed(1)}&fov=${fov}&return_error_code=true&source=outdoor&key=${key()}`;
  const res = await fetch(url);
  // Google bills a Static Street View request whether or not the image is useful; errors are not billed.
  if (res.ok) recordGoogle("sv_static", 1, p.purpose || "capture", p.caseId ?? null);
  if (!res.ok) throw new StreetViewError(`Street View Static API answered ${res.status}. Is the "Street View Static API" enabled for this key?`);
  return Buffer.from(await res.arrayBuffer());
}
