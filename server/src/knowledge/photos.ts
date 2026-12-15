import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";
import { KNOWLEDGE_DIR, PHOTO_DIR } from "../config.js";
import { fetchStaticFrame } from "../services/images.js";

/**
 * The photo trainer's picture list. knowledge/photos.json holds only where each picture was taken
 * (panorama and camera angle) plus what it shows; the pictures themselves are Street View images,
 * so they are downloaded with the user's own Google key into data/photos/ and never committed.
 */
export type PhotoSet = "poles" | "power" | "stop" | "script";
export interface PhotoSpec {
  id: string;
  set: PhotoSet;
  country: string;
  /** Free-text place, e.g. "Québec" or "Hokkaido". */
  region?: string;
  /** Subdivision code when it matters for a reference map, e.g. "CA-QC" for ARRÊT signs. */
  sub?: string;
  panoId: string;
  lat: number;
  lng: number;
  heading: number;
  pitch: number;
  fov: number;
  date?: string | null;
  /** One line on what to notice in this picture. */
  note?: string;
  /** For script photos: the script map group id (thai, hangul, cyrillic…). */
  script?: string;
}

export const PHOTO_SETS: { id: PhotoSet; label: string; blurb: string }[] = [
  { id: "poles", label: "Utility poles", blurb: "Wood, concrete or metal, crossarms, insulators, stickers and holes: many countries have a pole you can learn to spot." },
  { id: "power", label: "Power lines", blurb: "Overhead on poles or buried underground. A few countries bury almost everything." },
  { id: "stop", label: "Stop signs", blurb: "STOP, ALTO, PARE, ARRÊT, DUR, BERHENTI or a script of its own: the word on the octagon narrows the region." },
  { id: "script", label: "Scripts", blurb: "Thai, Lao, Khmer, Hangul, Cyrillic, Greek, Hebrew, Georgian, Sinhala, Tamil, Bengali… which script, and where it is written." },
];

let photos: PhotoSpec[] = [];

export function loadPhotos() {
  const f = path.join(KNOWLEDGE_DIR, "photos.json");
  photos = fs.existsSync(f) ? (JSON.parse(fs.readFileSync(f, "utf8")) as PhotoSpec[]) : [];
  return photos.length;
}
export const getPhotos = () => photos;
export const photoFile = (id: string) => path.join(PHOTO_DIR, `${id}.webp`);
export const hasPhoto = (id: string) => fs.existsSync(photoFile(id));
export const photoUrl = (id: string) => (hasPhoto(id) ? `/refphotos/${id}.webp` : null);
export const availablePhotos = () => photos.filter((p) => hasPhoto(p.id));

/** Download every picture that is not on disk yet: 640×400 frames saved as ~30 KB WebP files. */
export async function fetchMissingPhotos() {
  const missing = photos.filter((p) => !hasPhoto(p.id));
  let fetched = 0;
  const failed: string[] = [];
  // A few at a time keeps it quick without hammering the API.
  for (let i = 0; i < missing.length; i += 4) {
    await Promise.all(
      missing.slice(i, i + 4).map(async (p) => {
        try {
          const buf = await fetchStaticFrame({ panoId: p.panoId, heading: p.heading, pitch: p.pitch, fov: p.fov, size: "640x400", purpose: "photos" });
          await sharp(buf).webp({ quality: 58 }).toFile(photoFile(p.id));
          fetched++;
        } catch {
          failed.push(p.id);
        }
      }),
    );
    // Stop early if the key is not working at all.
    if (i === 0 && fetched === 0 && failed.length) break;
  }
  return { fetched, failed, total: photos.length, missing: missing.length - fetched };
}
