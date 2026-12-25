import { execFile } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { promisify } from "node:util";
import sharp from "sharp";
import { KNOWLEDGE_DIR, PHOTO_DIR } from "../config.js";
import { fetchStaticFrame } from "../services/images.js";

/**
 * The photo trainer's picture list. knowledge/photos.json holds only where each picture was taken
 * (panorama and camera angle) plus what it shows; the pictures themselves are Street View images,
 * so they are downloaded with the user's own Google key into data/photos/ and never committed.
 *
 * Some entries point at a moment in a YouTube video instead (`video`): the frame a pro was talking
 * about when explaining the clue. Those need yt-dlp and ffmpeg, and are not committed either.
 */
export type PhotoSet = "poles" | "power" | "stop" | "script" | "vegetation" | "detail";
export interface PhotoSpec {
  id: string;
  set: PhotoSet;
  country: string;
  /** Free-text place, e.g. "Québec" or "Hokkaido". */
  region?: string;
  /** Subdivision code when it matters for a reference map, e.g. "CA-QC" for ARRÊT signs. */
  sub?: string;
  panoId?: string;
  lat?: number;
  lng?: number;
  heading?: number;
  pitch?: number;
  fov?: number;
  /** A video frame: YouTube id, second, and the crop as fractions of the frame [x, y, width, height]. */
  video?: { id: string; t: number; box: [number, number, number, number] };
  /** A unique piece of the country's clue text that this picture shows. */
  clue?: string;
  /** Other countries where the same thing is common, so a drill never offers them as wrong answers. */
  also?: string[];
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
  { id: "vegetation", label: "Plants & landscape", blurb: "Trees, grasses, crops and soil that narrow down a country or a region when there is nothing man-made to read." },
  { id: "detail", label: "Road details", blurb: "Bollards, signs, kerbs, guardrails, road lines and buildings that zi8gzag and his guests point out in their videos." },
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

const run = promisify(execFile);
const hasTool = (cmd: string, arg: string) => run(cmd, [arg]).then(() => true, () => false);

/** Save one video frame: download two seconds around it, take the frame, crop it, drop the video. */
export async function fetchVideoFrame(v: NonNullable<PhotoSpec["video"]>, out: string) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "geotrainer-clip-"));
  try {
    await run(
      "yt-dlp",
      ["-q", "--no-warnings", "-f", "bv[height<=1080][ext=mp4]/bv[height<=1080]", "--download-sections", `*${v.t}-${v.t + 2}`, "--force-keyframes-at-cuts", "-o", path.join(tmp, "clip.%(ext)s"), "--", v.id],
      { timeout: 120_000 },
    );
    const clip = fs.readdirSync(tmp).find((f) => f.startsWith("clip."));
    if (!clip) throw new Error("no clip");
    const frame = path.join(tmp, "frame.png");
    await run("ffmpeg", ["-v", "error", "-y", "-i", path.join(tmp, clip), "-frames:v", "1", frame], { timeout: 60_000 });
    const { width = 0, height = 0 } = await sharp(frame).metadata();
    const [x, y, w, h] = v.box;
    const left = Math.round(x * width);
    const top = Math.round(y * height);
    await sharp(frame)
      .extract({ left, top, width: Math.min(width - left, Math.round(w * width)), height: Math.min(height - top, Math.round(h * height)) })
      .resize(640, 400, { fit: "cover" })
      .webp({ quality: 62 })
      .toFile(out);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
}

/** Download every picture that is not on disk yet, as ~35 KB 640×400 WebP files. */
export async function fetchMissingPhotos() {
  const missing = photos.filter((p) => !hasPhoto(p.id));
  let fetched = 0;
  const failed: string[] = [];
  const batch = async (list: PhotoSpec[], size: number, one: (p: PhotoSpec) => Promise<void>) => {
    let ok = 0;
    for (let i = 0; i < list.length; i += size) {
      await Promise.all(
        list.slice(i, i + size).map((p) =>
          one(p).then(
            () => void ok++,
            () => void failed.push(p.id),
          ),
        ),
      );
      // Stop early if the key (or yt-dlp) is not working at all.
      if (i === 0 && !ok) break;
    }
    fetched += ok;
  };
  // A few at a time keeps it quick without hammering the API.
  await batch(missing.filter((p) => p.panoId), 4, async (p) => {
    const buf = await fetchStaticFrame({ panoId: p.panoId!, heading: p.heading!, pitch: p.pitch!, fov: p.fov!, size: "640x400", purpose: "photos" });
    await sharp(buf).webp({ quality: 58 }).toFile(photoFile(p.id));
  });
  const clips = missing.filter((p) => p.video);
  let note: string | undefined;
  if (clips.length) {
    if ((await hasTool("yt-dlp", "--version")) && (await hasTool("ffmpeg", "-version"))) await batch(clips, 3, (p) => fetchVideoFrame(p.video!, photoFile(p.id)));
    else note = `${clips.length} pictures come from YouTube videos and need yt-dlp and ffmpeg installed.`;
  }
  return { fetched, failed, total: photos.length, missing: missing.length - fetched, note };
}
