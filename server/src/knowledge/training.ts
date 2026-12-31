import { execFile, spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { promisify } from "node:util";
import sharp from "sharp";
import { KNOWLEDGE_DIR, PHOTO_DIR } from "../config.js";

/**
 * Guided trainings that follow one video from start to finish. knowledge/bollard-training.json holds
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
  /** Countries that use the same bollard: also counted as right. */
  also?: string[];
  /** Too close to call from this picture: never offered as a wrong answer. */
  avoid?: string[];
  /** The memory trick is about another type than the one in this picture. */
  noTrick?: boolean;
}
export interface TrainingStep {
  id: string;
  title: string;
  countries: string[];
  kind?: "note";
  t: [number, number];
  /** When the video comes back to a country later. */
  parts?: [number, number][];
  /** The one thing to remember. */
  tell: string;
  points: string[];
  trick?: string;
  rule?: string;
  lookalikes?: { code: string; how: string }[];
  /** Not from the video: our own checks and additions. */
  extra?: string[];
  pics: TrainingPic[];
}
export interface Training {
  id: string;
  title: string;
  video: { id: string; title: string; channel: string; channelUrl: string; seconds: number };
  steps: TrainingStep[];
}

let bollards: Training | null = null;

export function loadTraining() {
  const f = path.join(KNOWLEDGE_DIR, "bollard-training.json");
  bollards = fs.existsSync(f) ? (JSON.parse(fs.readFileSync(f, "utf8")) as Training) : null;
  return bollards?.steps.length ?? 0;
}
export const getBollardTraining = () => bollards;

const PIC_DIR = path.join(PHOTO_DIR, "bollards");
const picFile = (id: string) => path.join(PIC_DIR, `${id}.webp`);
export const trainingPicUrl = (id: string) => (fs.existsSync(picFile(id)) ? `/refphotos/bollards/${id}.webp` : null);
const allPics = () => bollards?.steps.flatMap((s) => s.pics) ?? [];
const missingPics = () => allPics().filter((p) => !fs.existsSync(picFile(p.id)));

const run = promisify(execFile);

/** Cut the given pictures out of a video file on disk. Returns the ids that failed. */
export async function cutPictures(file: string, pics = missingPics(), onDone: () => void = () => {}) {
  fs.mkdirSync(PIC_DIR, { recursive: true });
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
            .toFile(picFile(p.id));
          onDone();
        }
      } catch {
        for (const p of list) if (!fs.existsSync(picFile(p.id))) failed.push(p.id);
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
let job: TrainingJob = { stage: "idle", progress: 0, total: 0, error: null };
export const trainingJob = () => ({ ...job, missing: missingPics().length });

async function downloadVideo(id: string, dir: string) {
  await new Promise<void>((resolve, reject) => {
    const p = spawn("yt-dlp", ["--newline", "--no-warnings", "-f", "bv[height<=1080][ext=mp4]/bv[height<=1080]", "-S", "res,+size", "-o", path.join(dir, "video.%(ext)s"), "--", id], { stdio: ["ignore", "pipe", "pipe"] });
    let err = "";
    p.stdout.on("data", (d) => {
      const m = /([\d.]+)%/.exec(String(d));
      if (m) job.progress = Math.round(Number(m[1]));
    });
    p.stderr.on("data", (d) => (err = (err + d).slice(-400)));
    p.on("error", reject);
    p.on("close", (code) => (code === 0 ? resolve() : reject(new Error(err.trim().split("\n").pop() || "yt-dlp stopped"))));
  });
  const f = fs.readdirSync(dir).find((n) => n.startsWith("video.") && !n.endsWith(".part"));
  if (!f) throw new Error("The video could not be downloaded.");
  return path.join(dir, f);
}

/** Starts in the background: the page follows it with GET /api/training/bollards/pictures. */
export async function startTrainingPictures() {
  if (job.stage !== "idle" || !bollards) return;
  const pics = missingPics();
  if (!pics.length) return;
  const video = bollards.video.id;
  job = { stage: "video", progress: 0, total: 100, error: null };
  let dir: string | null = null;
  try {
    for (const [cmd, arg] of [["yt-dlp", "--version"], ["ffmpeg", "-version"]])
      await run(cmd, [arg]).catch(() => {
        throw new Error(`${cmd} isn't installed. The pictures are cut out of the YouTube video, which needs yt-dlp and ffmpeg.`);
      });
    // Next to the data, not in the system temp folder: that is often small, and the video is about 150 MB.
    fs.mkdirSync(PIC_DIR, { recursive: true });
    dir = fs.mkdtempSync(path.join(PIC_DIR, ".video-"));
    const file = await downloadVideo(video, dir);
    job = { stage: "pictures", progress: 0, total: pics.length, error: null };
    const failed = await cutPictures(file, pics, () => job.progress++);
    job = { stage: "idle", progress: 0, total: 0, error: failed.length ? `${failed.length} pictures could not be cut out of the video.` : null };
  } catch (e: any) {
    job = { stage: "idle", progress: 0, total: 0, error: e?.message || "The pictures could not be downloaded." };
  } finally {
    if (dir) fs.rmSync(dir, { recursive: true, force: true });
  }
}
