import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router";
import { ArrowLeft, ArrowRight, CirclePlay, ExternalLink } from "lucide-react";
import type { TrainingDto, TrainingPic, TrainingStep } from "../../lib/types";
import { useCountryIndex, type CountryName } from "../../lib/countries";
import { useMaps } from "../../pages/Maps";
import { Button, LinkButton } from "../ui";
import { WorldMap, type Frame } from "../WorldMap";
import { RoadStrip } from "./RoadStrip";
import { VideoFrame, clock, watchUrl } from "./VideoFrame";

const FRAME: Record<string, Frame> = { Europe: "europe", "North America": "americas", "South America": "americas", Oceania: "oceania", Asia: "asia" };
export const frameFor = (idx: Map<string, CountryName>, codes: string[]): Frame => {
  if (!codes.length || codes.includes("RU")) return "world";
  if (codes.includes("TR")) return "europe";
  return FRAME[idx.get(codes[0])?.continent || ""] || "world";
};
const aspect = (p: TrainingPic) => (p.box[2] * 16) / (p.box[3] * 9);

export function Learn({ data, step, seen, onGo }: { data: TrainingDto; step: TrainingStep; seen: Set<string>; onGo: (id: string) => void }) {
  const { steps, video } = data;
  const at = steps.indexOf(step);
  const prev = steps[at - 1];
  const next = steps[at + 1];
  const idx = useCountryIndex();
  // The part of the video being played; closed again on the next stop.
  const [play, setPlay] = useState<{ step: string; start: number; end?: number } | null>(null);
  const playing = play?.step === step.id ? play : null;

  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if (e.altKey || e.ctrlKey || e.metaKey) return;
      if (e.key === "ArrowRight" && next) onGo(next.id);
      if (e.key === "ArrowLeft" && prev) onGo(prev.id);
    };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, [next, prev, onGo]);

  const flags = step.countries.map((c) => idx.get(c)?.flag).join(" ");
  const parts = step.parts || [step.t];
  return (
    <div>
      <RoadStrip steps={steps} current={step.id} seen={seen} onPick={onGo} />

      <div className="mt-7 grid gap-x-10 gap-y-8 lg:grid-cols-[minmax(0,1fr)_340px]">
        <article>
          <h1 className="font-display text-3xl leading-tight md:text-[2.4rem]">
            {flags && <span className="mr-3">{flags}</span>}
            {step.title}
          </h1>
          <p className="mt-2 max-w-2xl text-xl leading-snug text-paper/90 md:text-2xl">{step.tell}</p>

          {step.pics.length > 0 && (
            <div className="mt-6 flex flex-wrap gap-4">
              {step.pics.map((p) => (
                <Picture key={p.id} p={p} onPlay={() => setPlay({ step: step.id, start: Math.max(0, p.t - 3) })} />
              ))}
            </div>
          )}

          <ul className="mt-7 max-w-[68ch] space-y-2.5 text-[17px]">
            {step.points.map((x) => (
              <li key={x} className="relative pl-5 before:absolute before:top-[0.6em] before:left-0 before:h-[3px] before:w-2.5 before:rounded-full before:bg-ember">
                {x}
              </li>
            ))}
          </ul>

          {step.rule && (
            <div className="mt-6 max-w-[68ch] rounded-[var(--radius-card)] border border-tide/40 bg-tide/8 p-4">
              <p className="font-semibold text-tide">Works almost everywhere</p>
              <p className="mt-1">{step.rule}</p>
            </div>
          )}
          {step.trick && (
            <div className="mt-6 max-w-[68ch] rounded-[var(--radius-card)] border border-sun/40 bg-sun/8 p-4">
              <p className="font-semibold text-sun">How to remember it</p>
              <p className="mt-1">{step.trick}</p>
            </div>
          )}
          {step.extra && (
            <div className="mt-6 max-w-[68ch] text-sm text-haze">
              <p className="font-semibold text-paper/80">Added by GeoTrainer, not from the video</p>
              {step.extra.map((x) => (
                <p key={x} className="mt-1">
                  {x}
                </p>
              ))}
            </div>
          )}
          {!next && (
            <div className="mt-6">
              <a href={watchUrl(video.id)} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 text-tide hover:underline">
                Open the video on YouTube <ExternalLink size={14} />
              </a>
            </div>
          )}
        </article>

        <aside className="space-y-5">
          {playing ? (
            <VideoFrame video={video} start={playing.start} end={playing.end} />
          ) : (
            <div className="space-y-2">
              {parts.map(([a, b]) => (
                <Button key={a} className="w-full justify-start" onClick={() => setPlay({ step: step.id, start: a, end: b })}>
                  <CirclePlay size={18} className="text-sun" /> Watch this part
                  <span className="tabular ml-auto text-sm text-haze">
                    {clock(a)} to {clock(b)}
                  </span>
                </Button>
              ))}
            </div>
          )}
          <StepMap step={step} idx={idx} />
          {step.lookalikes && (
            <div>
              <h2 className="font-display text-lg">Easy to mix up with</h2>
              <ul className="mt-2 space-y-2.5">
                {step.lookalikes.map((l) => {
                  const c = idx.get(l.code);
                  const to = steps.find((s) => s.countries.includes(l.code));
                  const name = `${c?.flag || ""} ${c?.name || l.code}`;
                  return (
                    <li key={l.code}>
                      {to ? (
                        <button type="button" onClick={() => onGo(to.id)} className="cursor-pointer font-medium hover:text-sun hover:underline">
                          {name}
                        </button>
                      ) : (
                        <span className="font-medium">{name}</span>
                      )}
                      <span className="block text-sm text-haze">{l.how}</span>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}
          {step.countries.length === 1 && (
            <Link to={`/atlas/${step.countries[0]}`} className="inline-block text-sm text-tide hover:underline">
              All other clues for {step.title}
            </Link>
          )}
        </aside>
      </div>

      <div className="mt-10 flex flex-wrap items-center justify-between gap-3 border-t border-ridge/50 pt-5">
        {prev ? (
          <Button variant="ghost" onClick={() => onGo(prev.id)}>
            <ArrowLeft size={16} /> {prev.title}
          </Button>
        ) : (
          <LinkButton to="/bollards" variant="ghost">
            <ArrowLeft size={16} /> Back to the video
          </LinkButton>
        )}
        <span className="tabular order-last w-full text-center text-sm text-haze sm:order-none sm:w-auto">
          {at + 1} of {steps.length}
        </span>
        {next ? (
          <Button variant="sun" onClick={() => onGo(next.id)}>
            Next: {next.title} <ArrowRight size={16} />
          </Button>
        ) : (
          <LinkButton to="/bollards/quiz" variant="sun">
            Start the quiz <ArrowRight size={16} />
          </LinkButton>
        )}
      </div>
    </div>
  );
}

function Picture({ p, onPlay }: { p: TrainingPic; onPlay: () => void }) {
  const a = aspect(p);
  // Pictures in a row end up equally tall: each grows with its own width-to-height ratio.
  return (
    <figure style={{ flexGrow: a, flexBasis: a * 210, maxWidth: a * 400 }} className="min-w-0">
      {p.url ? (
        <button type="button" onClick={onPlay} title={`Play the video from ${clock(p.t)}`} className="group relative block w-full cursor-pointer overflow-hidden rounded-[10px] border border-ridge/60 hover:border-haze">
          <img src={p.url} alt={p.caption} style={{ aspectRatio: a }} className="block w-full object-cover" />
          <span className="tabular absolute right-2 bottom-2 inline-flex items-center gap-1 rounded-md bg-night-deep/85 px-1.5 py-0.5 text-xs opacity-0 transition group-hover:opacity-100 group-focus-visible:opacity-100">
            <CirclePlay size={13} /> {clock(p.t)}
          </span>
        </button>
      ) : (
        <div style={{ aspectRatio: a }} className="grid w-full place-items-center rounded-[10px] border border-dashed border-ridge/70 p-3 text-center text-sm text-haze">
          Picture not downloaded yet
        </div>
      )}
      <figcaption className="mt-1.5 text-sm text-haze">{p.caption}</figcaption>
    </figure>
  );
}

function StepMap({ step, idx }: { step: TrainingStep; idx: Map<string, CountryName> }) {
  const { data } = useMaps();
  const odds = data?.maps.find((m) => m.id === "bollard-frequency");
  const intro = !step.countries.length;
  const near = useMemo(() => new Set((step.lookalikes || []).map((l) => l.code)), [step]);
  const styleOf = (code: string) => {
    const c = code.slice(0, 2);
    if (intro) {
      const g = odds?.groups.find((x) => x.countries.includes(c));
      const on = g && (step.id !== "outro" || g.id === "sometimes");
      return { fill: on ? g.color : "#22344f" };
    }
    return { fill: step.countries.includes(c) ? "#ff6b8a" : near.has(c) ? "#8a5a78" : "#22344f", emphasize: step.countries.includes(c) };
  };
  return (
    <div>
      <WorldMap frame={frameFor(idx, step.countries)} styleOf={styleOf} version={step.id} label={intro ? "How likely bollards are per country" : `${step.title} on the map`} />
      {intro && odds && (
        <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm text-haze">
          {odds.groups
            .filter((g) => step.id !== "outro" || g.id === "sometimes")
            .map((g) => (
              <li key={g.id} className="flex items-center gap-1.5">
                <span className="size-2.5 rounded-sm" style={{ background: g.color }} /> {g.label}
              </li>
            ))}
        </ul>
      )}
    </div>
  );
}
