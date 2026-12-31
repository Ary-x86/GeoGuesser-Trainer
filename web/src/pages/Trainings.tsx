import { useEffect, useState } from "react";
import { Link } from "react-router";
import { api } from "../lib/api";
import type { TrainingSummary } from "../lib/types";
import { TRAININGS, TRAINING_IDS, readSeen, type TrainingId, type TrainingInfo } from "../lib/trainings";
import { PageHeader } from "../components/ui";
import { StopArt } from "../components/StopArt";

/** All trainings that follow a video, with how far the player got. */
export default function Trainings() {
  // The page works without the numbers, so a failed request only leaves them out.
  const [all, setAll] = useState<TrainingSummary[]>([]);
  useEffect(() => {
    api.trainings().then(setAll).catch(() => {});
  }, []);
  return (
    <div>
      <PageHeader title="Basic trainings" lede="Each one follows a single video by a strong player. Watch it first, go through it again card by card, then take the quiz." />
      <ul className="grid gap-4 xl:grid-cols-2">
        {TRAINING_IDS.map((id) => (
          <Row key={id} id={id} sum={all.find((s) => s.id === id)} />
        ))}
      </ul>
    </div>
  );
}

function Row({ id, sum }: { id: TrainingId; sum?: TrainingSummary }) {
  const info: TrainingInfo = TRAININGS[id];
  const seen = readSeen(id);
  const done = sum?.steps.filter((s) => seen.includes(s)).length || 0;
  return (
    <li className="group relative flex flex-col overflow-hidden rounded-[var(--radius-card)] border border-ridge/60 bg-dusk/50 transition focus-within:border-haze/50 hover:border-haze/50">
      <div className="flex-1 px-5 pt-5">
        <h2 className="font-display text-xl">
          <Link to={info.path} className="after:absolute after:inset-0 after:content-['']">
            {info.title}
          </Link>
        </h2>
        <p className="mt-1.5 text-paper/90">{info.short}</p>
        {sum && (
          <p className="mt-2 text-sm text-haze">
            Video by {info.by.name}, {Math.round(sum.seconds / 60)} minutes{info.note ? " in German" : ""}. {sum.steps.length} cards and {sum.quiz} quiz pictures.
            {sum.missing > 0 && " The pictures still have to be downloaded."}
          </p>
        )}
        <p className="mt-2 text-sm">
          {done > 0 && sum ? (
            <span className={done === sum.steps.length ? "text-moss" : "text-sun"}>{done === sum.steps.length ? "All cards seen" : `${done} of ${sum.steps.length} cards seen`}</span>
          ) : (
            <span className="text-haze">Not started yet</span>
          )}
        </p>
      </div>
      <div className="mt-4 flex h-[76px] items-end justify-between gap-1 px-5" aria-hidden>
        {info.show.map((s) => (
          <StopArt key={s} art={info.art} id={s} className="min-w-0 shrink" />
        ))}
      </div>
      {/* The road they stand on fills up with the cards you have seen. */}
      <div className="h-1.5 bg-night-deep" aria-hidden>
        <div className="h-full bg-sun transition-[width]" style={{ width: `${sum ? (done / sum.steps.length) * 100 : 0}%` }} />
      </div>
    </li>
  );
}
