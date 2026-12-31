import { execFile, spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { promisify } from "node:util";
import sharp from "sharp";
import { KNOWLEDGE_DIR, PHOTO_DIR } from "../config.js";
import { photoUrl } from "./photos.js";

/**
 * Guided trainings that follow one video from start to finish. knowledge/<name>-training.json holds
 * the text of every stop, in the order of the video, and for each picture only the second and the crop.
 * The pictures are frames of the video, so like the other trainer photos they are never committed:
 * the app downloads the video once, cuts every picture out of it, and throws the video away.
 */
export interface TrainingPic {
  id: string;
  /** Second in the video. */
  t: number;
  /** Crop as fractions of the frame: x, y, width, height. */
  box: [number, number, number, number];
  caption: string;
  /** Good enough to ask "where is this from?": no label in the picture, and one clear answer. */
  quiz?: boolean;
  /** Needed when a stop covers several countries. */
  country?: string;
  /** Countries where it looks the same: also counted as right. */
  also?: string[];
  /** Too close to call from this picture: never offered as a wrong answer. */
  avoid?: string[];
  /** The memory trick is about another type than the one in this picture. */
  noTrick?: boolean;
  /** Part of the country this picture gives away, and the wrong answers to offer next to it. */
  region?: string;
  regions?: string[];
  /** Where it was taken, for a link to Street View and a dot on the map. */
  place?: { pano: string; lat: number; lng: number; heading: number; pitch: number };
  /** A picture from the photo trainer (knowledge/photos.json) instead of a frame of this video. */
  photo?: string;
}
export interface TrainingStep {
  id: string;
  title: string;
  countries: string[];
  /** On the first stop of a part of the video, such as "Africa". */
  chapter?: string;
  kind?: "note";
  t: [number, number];
  /** When the video comes back to a country: every part, with t first. */
  parts?: [number, number][];
  /** The one thing to remember. */
  tell: string;
  points: string[];
  trick?: string;
  rule?: string;
  /** step: the card it is about, when the country has more than one. */
  lookalikes?: { code: string; how: string; step?: string }[];
  /** Not from the video: our own checks and additions. */
  extra?: string[];
  pics: TrainingPic[];
}
export interface Training {
  id: string;
  title: string;
  video: { id: string; title: string; channel: string; channelUrl: string; seconds: number; more?: { label: string; url: string }[] };
  steps: TrainingStep[];
}

const FILES: Record<string, string> = {
  bollards: "bollard-training.json",
  poles: "pole-training.json",
  "poles-europe": "pole-europe-training.json",
  crossings: "crossing-training.json",
  lines: "line-training.json",
  plates: "plate-training.json",
};
const trainings = new Map<string, Training>();

export function loadTraining() {
  trainings.clear();
  for (const [id, name] of Object.entries(FILES)) {
    const f = path.join(KNOWLEDGE_DIR, name);
    if (fs.existsSync(f)) trainings.set(id, JSON.parse(fs.readFileSync(f, "utf8")) as Training);
  }
  return [...trainings.values()].reduce((n, t) => n + t.steps.length, 0);
}
export const getTraining = (id: string) => trainings.get(id);
/** For the list of all trainings: just enough to show how far the player got. */
export const trainingSummaries = () =>
  [...trainings.values()].map((t) => ({
    id: t.id,
    steps: t.steps.map((s) => s.id),
    quiz: t.steps.flatMap((s) => s.pics).filter((p) => p.quiz).length,
    seconds: t.video.seconds,
    missing: missingPics(t).length,
  }));

const picDir = (t: Training) => path.join(PHOTO_DIR, t.id);
const picFile = (t: Training, id: string) => path.join(picDir(t), `${id}.webp`);
export const trainingPicUrl = (t: Training, p: TrainingPic) => (p.photo ? photoUrl(p.photo) : fs.existsSync(picFile(t, p.id)) ? `/refphotos/${t.id}/${p.id}.webp` : null);
const missingPics = (t: Training) => t.steps.flatMap((s) => s.pics).filter((p) => !p.photo && !fs.existsSync(picFile(t, p.id)));

const run = promisify(execFile);

/** Cut the given pictures out of a video file on disk. Returns the ids that failed. */
export async function cutPictures(training: Training, file: string, pics = missingPics(training), onDone: () => void = () => {}) {
  fs.mkdirSync(picDir(training), { recursive: true });
  const failed: string[] = [];
  // Several pictures can come from the same frame, so decode each second only once.
  const seconds = new Map<number, TrainingPic[]>();
  for (const p of pics) seconds.set(p.t, [...(seconds.get(p.t) ?? []), p]);
  const queue = [...seconds];
  const worker = async () => {
    for (let job = queue.shift(); job; job = queue.shift()) {
      const [t, list] = job;
      try {
        const { stdout } = await run("ffmpeg", ["-v", "error", "-threads", "1", "-ss", String(t), "-i", file, "-frames:v", "1", "-f", "image2pipe", "-c:v", "png", "-"], {
          encoding: "buffer",
          maxBuffer: 64 * 1024 * 1024,
          timeout: 120_000,
        });
        const { width = 0, height = 0 } = await sharp(stdout).metadata();
        if (!width || !height) throw new Error("no frame");
        for (const p of list) {
          const [x, y, w, h] = p.box;
          const left = Math.round(x * width);
          const top = Math.round(y * height);
          await sharp(stdout)
            .extract({ left, top, width: Math.min(width - left, Math.round(w * width)), height: Math.min(height - top, Math.round(h * height)) })
            .resize(960, 720, { fit: "inside", withoutEnlargement: true })
            .webp({ quality: 72 })
            .toFile(picFile(training, p.id));
          onDone();
        }
      } catch {
        for (const p of list) if (!fs.existsSync(picFile(training, p.id))) failed.push(p.id);
      }
    }
  };
  await Promise.all([worker(), worker(), worker()]);
  return failed;
}

export interface TrainingJob {
  stage: "idle" | "video" | "pictures";
  /** Percent of the video downloaded, or pictures cut so far. */
  progress: number;
  total: number;
  error: string | null;
}
const IDLE: TrainingJob = { stage: "idle", progress: 0, total: 0, error: null };
const jobs = new Map<string, TrainingJob>();
export const trainingJob = (t: Training) => ({ ...(jobs.get(t.id) ?? IDLE), missing: missingPics(t).length });

async function downloadVideo(id: string, dir: string, onProgress: (percent: number) => void) {
  await new Promise<void>((resolve, reject) => {
    const p = spawn("yt-dlp", ["--newline", "--no-warnings", "-f", "bv[height<=1080][ext=mp4]/bv[height<=1080]", "-S", "res,+size", "-o", path.join(dir, "video.%(ext)s"), "--", id], { stdio: ["ignore", "pipe", "pipe"] });
    let err = "";
    p.stdout.on("data", (d) => {
      const m = /([\d.]+)%/.exec(String(d));
      if (m) onProgress(Math.round(Number(m[1])));
    });
    p.stderr.on("data", (d) => (err = (err + d).slice(-400)));
    p.on("error", reject);
    p.on("close", (code) => (code === 0 ? resolve() : reject(new Error(err.trim().split("\n").pop() || "yt-dlp stopped"))));
  });
  const f = fs.readdirSync(dir).find((n) => n.startsWith("video.") && !n.endsWith(".part"));
  if (!f) throw new Error("The video could not be downloaded.");
  return path.join(dir, f);
}

/** Starts in the background: the page follows it with GET /api/training/:id/pictures. */
export async function startTrainingPictures(t: Training) {
  if ((jobs.get(t.id) ?? IDLE).stage !== "idle") return;
  const pics = missingPics(t);
  if (!pics.length) return;
  const set = (j: Partial<TrainingJob>) => jobs.set(t.id, { ...(jobs.get(t.id) ?? IDLE), ...j });
  set({ stage: "video", progress: 0, total: 100, error: null });
  let dir: string | null = null;
  try {
    for (const [cmd, arg] of [["yt-dlp", "--version"], ["ffmpeg", "-version"]])
      await run(cmd, [arg]).catch(() => {
        throw new Error(`${cmd} isn't installed. The pictures are cut out of the YouTube video, which needs yt-dlp and ffmpeg.`);
      });
    // Next to the data, not in the system temp folder: that is often small, and a long video can be more than 1 GB.
    fs.mkdirSync(picDir(t), { recursive: true });
    dir = fs.mkdtempSync(path.join(picDir(t), ".video-"));
    const file = await downloadVideo(t.video.id, dir, (progress) => set({ progress }));
    let done = 0;
    set({ stage: "pictures", progress: 0, total: pics.length });
    const failed = await cutPictures(t, file, pics, () => set({ progress: ++done }));
    jobs.set(t.id, { ...IDLE, error: failed.length ? `${failed.length} pictures could not be cut out of the video.` : null });
  } catch (e: any) {
    const message = String(e?.message || "The pictures could not be downloaded.");
    // YouTube sometimes asks a computer to prove it isn't a bot. The app never reads browser cookies by itself.
    const blocked = /sign in|not a bot|cookies/i.test(message);
    jobs.set(t.id, {
      ...IDLE,
      error: blocked ? `YouTube asks this computer to sign in first. Try again later, or download the video yourself and run: npm run assets:${t.id} -- path/to/video.mp4` : message,
    });
  } finally {
    if (dir) fs.rmSync(dir, { recursive: true, force: true });
  }
}
