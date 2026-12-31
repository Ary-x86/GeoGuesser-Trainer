import { useCallback, useEffect, useState } from "react";
import { Navigate, useNavigate, useParams } from "react-router";
import { ArrowRight, BookOpen, Crosshair, Download, ExternalLink } from "lucide-react";
import { api } from "../lib/api";
import type { TrainingDto, TrainingJob } from "../lib/types";
import { TRAININGS, trainingInfo, type TrainingId } from "../lib/trainings";
import { Button, Empty, LinkButton, Panel, Segmented, Spinner } from "../components/ui";
import { RoadStrip } from "../components/training/RoadStrip";
import { VideoFrame, watchUrl } from "../components/training/VideoFrame";
import { Learn } from "../components/training/Learn";
import { Quiz } from "../components/training/Quiz";

const seenKey = (id: string) => `gt-${id}-seen`;
const readSeen = (id: string): string[] => {
  try {
    const v = JSON.parse(localStorage.getItem(seenKey(id)) || "[]");
    return Array.isArray(v) ? v : [];
  } catch {
    return [];
  }
};

/** A walk through one video, card by card, and a quiz. Which video: see lib/trainings.ts. */
export default function Training({ id }: { id: TrainingId }) {
  const info = TRAININGS[id];
  const { mode, step: stepId } = useParams();
  const nav = useNavigate();
  const [data, setData] = useState<TrainingDto | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [seen, setSeen] = useState<string[]>(() => readSeen(id));

  const load = useCallback(() => {
    api
      .training(id)
      .then((d) => {
        setData(d);
        setError(null);
      })
      .catch((e) => setError(e.message));
  }, [id]);
  useEffect(load, [load]);

  useEffect(() => {
    if (mode !== "learn" || !stepId) return;
    setSeen((s) => {
      if (s.includes(stepId)) return s;
      const next = [...s, stepId];
      localStorage.setItem(seenKey(id), JSON.stringify(next));
      return next;
    });
  }, [id, mode, stepId]);

  const go = useCallback((step: string) => nav(`${info.path}/learn/${step}`), [nav, info]);

  if (error)
    return (
      <Empty title={`Couldn't load the ${info.noun} training`} action={<Button onClick={load}>Try again</Button>}>
        {error}
      </Empty>
    );
  if (!data)
    return (
      <div className="grid min-h-[40vh] place-items-center">
        <Spinner className="size-6 text-sun" />
      </div>
    );

  if (!mode) return <Overview data={data} seen={seen} onGo={go} onPictures={load} />;
  if (mode !== "learn" && mode !== "quiz") return <Navigate to={info.path} replace />;

  // Where the player left off: the first stop they haven't opened yet.
  const resume = data.steps.find((s) => !seen.includes(s.id)) || data.steps[0];
  const step = data.steps.find((s) => s.id === stepId);
  if (mode === "learn" && !step) return <Navigate to={`${info.path}/learn/${resume.id}`} replace />;

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <button type="button" onClick={() => nav(info.path)} className="cursor-pointer text-haze hover:text-paper hover:underline">
          {data.title}
        </button>
        <Segmented
          value={mode}
          onChange={(m) => nav(m === "quiz" ? `${info.path}/quiz` : `${info.path}/learn/${resume.id}`)}
          options={[
            { value: "learn", label: "Learn" },
            { value: "quiz", label: "Quiz" },
          ]}
        />
      </div>
      {mode === "learn" && step ? <Learn data={data} step={step} seen={new Set(seen)} onGo={go} /> : <Quiz data={data} />}
    </div>
  );
}

function Overview({ data, seen, onGo, onPictures }: { data: TrainingDto; seen: string[]; onGo: (id: string) => void; onPictures: () => void }) {
  const { video, steps } = data;
  const info = trainingInfo(data.id);
  const countries = new Set(steps.filter((s) => s.kind !== "note").flatMap((s) => s.countries)).size;
  const quiz = steps.flatMap((s) => s.pics).filter((p) => p.quiz).length;
  const done = steps.filter((s) => seen.includes(s.id)).length;
  const resume = steps.find((s) => !seen.includes(s.id)) || steps[0];
  const started = done > 0 && done < steps.length;
  return (
    <div>
      <h1 className="font-display text-3xl leading-tight md:text-[2.4rem]">{data.title}</h1>
      <div className="mt-6 grid gap-8 lg:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)]">
        <VideoFrame video={video} />
        <div className="flex flex-col">
          <h2 className="font-display text-2xl leading-snug">Big shout-out to zi8gzag. Watch his video first.</h2>
          <p className="mt-3 text-paper/90">
            {info.credit} It takes {Math.round(video.seconds / 60)} minutes. After that, go through it again here at your own pace and test yourself.{" "}
            {info.ownTricks ? "The memory tricks and a few marked notes are our own." : "The few notes we added ourselves are marked."}
          </p>
          <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2">
            <a href={watchUrl(video.id)} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 text-tide hover:underline">
              Like it on YouTube <ExternalLink size={14} />
            </a>
            <a href={video.channelUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 text-tide hover:underline">
              zi8gzag's channel <ExternalLink size={14} />
            </a>
            {video.more?.map((l) => (
              <a key={l.url} href={l.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 text-tide hover:underline">
                {l.label} <ExternalLink size={14} />
              </a>
            ))}
          </div>
        </div>
      </div>

      {data.job.missing > 0 && <Pictures id={data.id} job={data.job} total={steps.flatMap((s) => s.pics).length} onDone={onPictures} />}

      <div className="mt-8 grid gap-4 md:grid-cols-2">
        <Panel className="flex flex-col items-start p-5">
          <h2 className="flex items-center gap-2.5 font-display text-xl">
            <BookOpen size={20} className="text-sun" aria-hidden /> Go through the countries
          </h2>
          <p className="mt-2 mb-5 text-haze">
            {countries} countries in the order of the video. {info.countries}
            {started && ` You have seen ${done} of ${steps.length} cards.`}
          </p>
          <LinkButton to={`${info.path}/learn/${resume.id}`} variant="sun" className="mt-auto">
            {started ? `Continue with ${resume.title}` : "Start with the first card"} <ArrowRight size={16} />
          </LinkButton>
        </Panel>
        <Panel className="flex flex-col items-start p-5">
          <h2 className="flex items-center gap-2.5 font-display text-xl">
            <Crosshair size={20} className="text-sun" aria-hidden /> Where is this {info.noun} from?
          </h2>
          <p className="mt-2 mb-5 text-haze">A quiz with {quiz} pictures. Pick from four countries or click the right one on the map, and practise the ones you missed.
            {steps.some((s) => s.pics.some((p) => p.region)) && " Some poles give away the region too, so it asks for that as well."}</p>
          <LinkButton to={`${info.path}/quiz`} className="mt-auto">
            Go to the quiz <ArrowRight size={16} />
          </LinkButton>
        </Panel>
      </div>

      <h2 className="mt-10 mb-3 font-display text-xl">All stops along the road</h2>
      <RoadStrip training={data.id} steps={steps} onPick={onGo} />
      <p className="mt-2 text-sm text-haze">Click a {info.noun} to open its card.</p>
    </div>
  );
}

/** The pictures are frames of the video, so every copy of the app makes them itself. */
function Pictures({ id, job: first, total, onDone }: { id: string; job: TrainingJob; total: number; onDone: () => void }) {
  const [job, setJob] = useState(first);
  const busy = job.stage !== "idle";
  useEffect(() => {
    if (!busy) return;
    const t = window.setInterval(() => {
      api
        .trainingPictures(id)
        .then((j) => {
          setJob(j);
          if (j.stage === "idle") onDone();
        })
        .catch(() => {});
    }, 1500);
    return () => window.clearInterval(t);
  }, [id, busy, onDone]);
  const { size } = trainingInfo(id);
  const pct = job.total ? Math.round((job.progress / job.total) * 100) : 0;
  return (
    <Panel className="mt-8 border-sun/40 p-5">
      <div className="flex flex-wrap items-center gap-4">
        <div className="min-w-60 flex-1">
          <p className="font-medium">{job.missing === total ? "The pictures aren't on this computer yet." : `${job.missing} pictures are still missing.`}</p>
          <p className="mt-0.5 max-w-[70ch] text-sm text-haze">
            They are cut out of the video on your own computer with yt-dlp and ffmpeg. That downloads the video once, about {size.video}, and keeps only the pictures, about {size.pictures}.
          </p>
        </div>
        <Button variant="sun" disabled={busy} onClick={() => api.fetchTrainingPictures(id).then(setJob).catch((e) => setJob((j) => ({ ...j, error: e.message })))}>
          {busy ? <Spinner /> : <Download size={16} />}
          {job.stage === "video" ? `Downloading the video, ${pct}%` : job.stage === "pictures" ? `Cutting pictures, ${job.progress} of ${job.total}` : "Get the pictures"}
        </Button>
      </div>
      {job.error && <p className="mt-3 text-sm text-alarm">{job.error}</p>}
    </Panel>
  );
}
