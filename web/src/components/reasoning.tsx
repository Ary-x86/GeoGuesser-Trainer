import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router";
import clsx from "clsx";
import { AlertTriangle, Pause, Play, RotateCcw, SkipBack, SkipForward } from "lucide-react";
import { ELIMINATED, UNLIKELY, reason, shapeScore, type MapObservation, type ReasonStep } from "../../../shared/reasoning";
import type { RefMapDto } from "../lib/types";
import { WorldMap, mix, type Frame, type GeoShape, type ShapeStyle } from "./WorldMap";
import { placeName, useCountryIndex } from "../lib/countries";
import { Button } from "./ui";
import { MetaBadge } from "./kind";

const LIT = "#f2a541";
const DIM = "#8a6a3e";
const OUT = "#22344f";
const UNPLAYABLE = "#111d30";
const REMOVED = "#ee7a5b";

/** Colour for one shape given its score. */
export function scoreStyle(score: number, inPlay: boolean, justRemoved: boolean): ShapeStyle {
  if (!inPlay) return { fill: UNPLAYABLE, opacity: 1 };
  if (justRemoved) return { fill: REMOVED, opacity: 0.9 };
  if (score >= UNLIKELY) return { fill: mix(DIM, LIT, Math.min(1, (score - UNLIKELY) / (1 - UNLIKELY) + 0.35)), opacity: 1, emphasize: true };
  if (score >= ELIMINATED) return { fill: DIM, opacity: 0.75 };
  return { fill: OUT, opacity: 1 };
}

export function Legend() {
  const items = [
    { c: LIT, t: "Still possible" },
    { c: DIM, t: "Unlikely" },
    { c: REMOVED, t: "Ruled out by this clue" },
    { c: OUT, t: "Ruled out" },
    { c: UNPLAYABLE, t: "No official coverage" },
  ];
  return (
    <div className="flex flex-wrap gap-x-4 gap-y-1.5 text-xs text-haze">
      {items.map((i) => (
        <span key={i.t} className="inline-flex items-center gap-1.5">
          <span className="size-2.5 rounded-sm border border-ridge/60" style={{ background: i.c }} />
          {i.t}
        </span>
      ))}
    </div>
  );
}

function frameFor(remaining: string[]): Frame {
  if (!remaining.length) return "world";
  const onlyUS = remaining.every((c) => c === "US");
  if (onlyUS) return "us";
  if (remaining.every((c) => c === "CA")) return "ca";
  return "world";
}

/**
 * The elimination trail for one set of observations: a step list beside a world map whose countries
 * go dark as each clue rules them out. Used on case files and in the "narrow it down" sandbox.
 */
export function ReasoningTrail({
  maps,
  base,
  observations,
  truth,
  truthSub,
  hideMeta,
  autoStart,
  frameNames,
}: {
  maps: RefMapDto[];
  base: string[];
  observations: MapObservation[];
  truth?: string | null;
  truthSub?: string | null;
  hideMeta?: boolean;
  autoStart?: boolean;
  /** "Frame 2" labels for case files */
  frameNames?: (i: number) => string;
}) {
  const idx = useCountryIndex();
  const run = useMemo(() => reason(maps, base, observations, { truth, truthSub, hideMeta }), [maps, base, observations, truth, truthSub, hideMeta]);
  const [at, setAt] = useState(-1);
  const [playing, setPlaying] = useState(!!autoStart);
  const [hover, setHover] = useState<{ code: string; shape: GeoShape } | null>(null);
  const steps = run.steps;
  const step: ReasonStep | null = at >= 0 ? steps[at] : null;
  const baseSet = useMemo(() => new Set(base), [base]);

  useEffect(() => {
    setAt(autoStart ? -1 : steps.length - 1);
  }, [steps.length, autoStart]);

  useEffect(() => {
    if (!playing) return;
    if (at >= steps.length - 1) {
      setPlaying(false);
      return;
    }
    const t = window.setTimeout(() => setAt((a) => a + 1), at < 0 ? 700 : 1700);
    return () => window.clearTimeout(t);
  }, [playing, at, steps.length]);

  const scores = step ? step.scores : Object.fromEntries(base.map((c) => [c, 1]));
  const removed = new Set(step?.removed || []);
  const remaining = step ? base.filter((c) => (scores[c] ?? 0) >= ELIMINATED) : base;
  const likely = remaining.filter((c) => (scores[c] ?? 0) >= UNLIKELY);

  const styleOf = (code: string) => {
    const country = code.slice(0, 2);
    const inPlay = baseSet.has(country);
    const sc = shapeScore(scores, code);
    return scoreStyle(sc, inPlay, removed.has(country) && sc < ELIMINATED);
  };

  if (!steps.length)
    return <p className="text-sm text-haze">No reference-map readings for this location yet{hideMeta ? " (coverage-meta readings are hidden)" : ""}.</p>;

  const hoverScore = hover ? shapeScore(scores, hover.code) : 0;

  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)]">
      <div className="space-y-3">
        <div className="relative">
          <WorldMap
            styleOf={styleOf}
            frame={frameFor(remaining)}
            outline={truth && at === steps.length - 1 ? [truth] : []}
            onHover={(code, shape) => setHover(code && shape ? { code, shape } : null)}
            label={`Countries still possible: ${remaining.length}`}
            version={at}
          />
          {hover && (
            <div className="pointer-events-none absolute top-3 left-3 rounded-lg border border-ridge bg-night/90 px-3 py-1.5 text-sm shadow-lg">
              <span className="mr-1.5">{idx.get(hover.code.slice(0, 2))?.flag}</span>
              {placeName(idx, hover.code, hover.shape.name)}
              <span className="ml-2 text-haze">
                {!baseSet.has(hover.code.slice(0, 2)) ? "no coverage" : hoverScore >= UNLIKELY ? "possible" : hoverScore >= ELIMINATED ? "unlikely" : "ruled out"}
              </span>
            </div>
          )}
          <div className="absolute right-3 bottom-3 rounded-lg bg-night/85 px-3 py-1.5 text-right">
            <div className="tabular font-display text-2xl leading-none font-bold text-sun">{remaining.length}</div>
            <div className="text-[11px] text-haze">{remaining.length === 1 ? "country left" : "countries left"}</div>
          </div>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1.5">
            <Button size="sm" variant="ghost" aria-label="Back to the start" onClick={() => (setPlaying(false), setAt(-1))}>
              <RotateCcw size={15} />
            </Button>
            <Button size="sm" variant="ghost" aria-label="Previous clue" disabled={at < 0} onClick={() => (setPlaying(false), setAt((a) => Math.max(-1, a - 1)))}>
              <SkipBack size={15} />
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={() => {
                if (!playing && at >= steps.length - 1) setAt(-1);
                setPlaying((p) => !p);
              }}
            >
              {playing ? <Pause size={15} /> : <Play size={15} />} {playing ? "Pause" : "Play the elimination"}
            </Button>
            <Button size="sm" variant="ghost" aria-label="Next clue" disabled={at >= steps.length - 1} onClick={() => (setPlaying(false), setAt((a) => Math.min(steps.length - 1, a + 1)))}>
              <SkipForward size={15} />
            </Button>
          </div>
          <Legend />
        </div>
        {likely.length > 0 && likely.length <= 30 && (
          <div className="flex flex-wrap gap-1.5">
            {likely.map((c) => (
              <Link
                key={c}
                to={`/atlas/${c}`}
                className={clsx("rounded-full border px-2.5 py-0.5 text-xs transition hover:border-haze", c === truth ? "border-tide/70 bg-tide/10 text-tide" : "border-ridge bg-dusk/70")}
              >
                {idx.get(c)?.flag} {idx.get(c)?.name || c}
              </Link>
            ))}
          </div>
        )}
        {truth && at === steps.length - 1 && baseSet.has(truth) && !likely.includes(truth) && (
          <p className="text-sm text-haze">
            <span className="text-tide">
              {idx.get(truth)?.flag} {idx.get(truth)?.name || truth}
            </span>{" "}
            (the answer, outlined) ends up {(scores[truth] ?? 0) >= ELIMINATED ? "unlikely" : "ruled out"} on these readings. Look for the uncertain ones above: at least one of them is probably a misread.
          </p>
        )}
      </div>

      <ol className="space-y-1.5" aria-label="Elimination steps">
        <li>
          <button
            onClick={() => (setPlaying(false), setAt(-1))}
            className={clsx("w-full cursor-pointer rounded-xl border px-3.5 py-2.5 text-left text-sm transition", at === -1 ? "border-sun/60 bg-dusk-2" : "border-transparent hover:bg-dusk/70")}
          >
            <span className="font-medium">Start: every country with coverage</span>
            <span className="tabular ml-2 text-haze">{base.length}</span>
          </button>
        </li>
        {steps.map((s, i) => {
          const m = maps.find((x) => x.id === s.map);
          return (
            <li key={`${s.map}-${i}`}>
              <button
                onClick={() => (setPlaying(false), setAt(i))}
                className={clsx(
                  "w-full cursor-pointer rounded-xl border px-3.5 py-2.5 text-left transition",
                  at === i ? "border-sun/60 bg-dusk-2" : i < at ? "border-transparent opacity-75 hover:bg-dusk/70" : "border-transparent opacity-55 hover:bg-dusk/70 hover:opacity-90",
                )}
              >
                <div className="flex items-baseline justify-between gap-3">
                  <span className="text-[13px] text-haze">
                    {s.mapTitle}
                    {s.kind === "coverage" && <MetaBadge className="ml-1.5" />}
                  </span>
                  <span className="tabular shrink-0 text-xs text-haze">
                    {s.contradicts ? "kept" : s.before === s.after ? (s.dimmed.length ? `${s.dimmed.length} less likely` : "no change") : `${s.before} → ${s.after}`}
                  </span>
                </div>
                <div className="mt-0.5 text-[15px] font-medium">{s.label}</div>
                {(s.evidence || s.frames.length > 0) && (
                  <div className="mt-1 text-[13px] leading-snug text-haze">
                    {s.frames.length > 0 && frameNames && <span className="mr-1.5 text-paper/80">{s.frames.map(frameNames).join(", ")}:</span>}
                    {s.evidence}
                    {s.confidence < 0.75 && <span className="ml-1 text-ember">(not certain: {Math.round(s.confidence * 100)}%)</span>}
                  </div>
                )}
                {s.contradicts && (
                  <div className="mt-1.5 flex gap-1.5 text-[13px] text-ember">
                    <AlertTriangle size={14} className="mt-0.5 shrink-0" />
                    Taken at face value this would rule out the real answer, so it is skipped. Either the reading is wrong or this is an exception to the map.
                  </div>
                )}
                {m && at === i && !s.contradicts && s.removed.length > 0 && s.removed.length <= 12 && (
                  <div className="mt-1.5 text-[12.5px] text-haze">Ruled out: {s.removed.map((c) => idx.get(c)?.name || c).join(", ")}</div>
                )}
              </button>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
