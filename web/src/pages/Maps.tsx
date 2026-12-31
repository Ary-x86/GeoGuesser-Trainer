import { useEffect, useMemo, useState, type ReactNode } from "react";
import { Link } from "react-router";
import clsx from "clsx";
import { ExternalLink, RotateCcw } from "lucide-react";
import { ELIMINATED, UNLIKELY, reason, shapeGroups, shapeScore, type MapObservation } from "../../../shared/reasoning";
import { api } from "../lib/api";
import type { MapsDto, RefMapDto } from "../lib/types";
import { useConfig } from "../lib/config";
import { useCountryIndex, placeName } from "../lib/countries";
import { Button, Empty, PageHeader, Panel, Spinner } from "../components/ui";
import { WorldMap, type Frame, type GeoShape } from "../components/WorldMap";
import { Legend, scoreStyle } from "../components/reasoning";
import { MetaBadge } from "../components/kind";
import { MiniPost } from "../components/MiniPost";
import { MiniPole } from "../components/MiniPole";

export const VIDEO_URL = "https://www.youtube.com/watch?v=44hfvarkGsk";
export const DECK_URL = "https://docs.google.com/presentation/d/1XejTARQG_Y1fMEktkxFSpq2gB_7QnZQIpFB_Uxuw1jo";
export const ZI8GZAG_URL = "https://www.youtube.com/@zi8gzag";

let mapsCache: Promise<MapsDto> | null = null;
export function loadMaps() {
  if (!mapsCache)
    mapsCache = api.maps().catch((e) => {
      mapsCache = null;
      throw e;
    });
  return mapsCache;
}
export function useMaps() {
  const [data, setData] = useState<MapsDto | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    loadMaps().then(setData).catch((e) => setError(e.message));
  }, []);
  return { data, error };
}

export const scopeFrame = (scope: RefMapDto["scope"]): Frame => (scope === "europe" ? "europe" : scope === "us" ? "us" : scope === "ca" ? "ca" : "world");

/** Colour each country by the group it falls in on one reference map. */
export function groupStyle(map: RefMapDto, base: Set<string>, focus?: string | null) {
  return (code: string) => {
    const groups = shapeGroups(map, code);
    if (!groups.length) return { fill: base.has(code.slice(0, 2)) ? "#1b2b44" : "#111d30", opacity: 1 };
    const g = groups[0];
    const dimmed = focus && !groups.some((x) => x.id === focus);
    return { fill: g.color, opacity: dimmed ? 0.12 : groups.length > 1 ? 0.8 : 0.95, emphasize: true };
  };
}

function Sandbox({ data }: { data: MapsDto }) {
  const { hideMeta } = useConfig();
  const idx = useCountryIndex();
  const [picks, setPicks] = useState<Record<string, string>>({});
  const [hover, setHover] = useState<{ code: string; shape: GeoShape } | null>(null);
  const questions = data.maps.filter((m) => m.observations.length > 0 && (!hideMeta || m.kind !== "coverage"));
  const observations: MapObservation[] = Object.entries(picks)
    .filter(([map]) => questions.some((q) => q.id === map))
    .map(([map, value]) => ({ map, value, frames: [], confidence: 1 }));
  const run = useMemo(() => reason(data.maps, data.base, observations, { hideMeta, order: "given" }), [data, JSON.stringify(observations), hideMeta]);
  const base = useMemo(() => new Set(data.base), [data.base]);
  const scores = observations.length ? run.final : Object.fromEntries(data.base.map((c) => [c, 1]));
  const remaining = data.base.filter((c) => (scores[c] ?? 0) >= ELIMINATED);
  const likely = remaining.filter((c) => (scores[c] ?? 0) >= UNLIKELY).sort((a, b) => (idx.get(a)?.name || a).localeCompare(idx.get(b)?.name || b));
  const frame: Frame = remaining.length && remaining.every((c) => c === "US") ? "us" : remaining.length && remaining.every((c) => c === "CA") ? "ca" : "world";

  return (
    <section aria-labelledby="sandbox-h" className="mb-14">
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div className="max-w-2xl">
          <h2 id="sandbox-h" className="font-display text-xl">
            Narrow it down
          </h2>
          <p className="mt-1 text-haze">
            Answer what you can see in your round. Every answer applies one map, and the countries it rules out go dark. Skip anything you can't see.
          </p>
        </div>
        {observations.length > 0 && (
          <Button size="sm" variant="ghost" onClick={() => setPicks({})}>
            <RotateCcw size={14} /> Start over
          </Button>
        )}
      </div>
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.35fr)]">
        <div className="order-2 space-y-2 lg:order-1 lg:max-h-[calc(100vh-180px)] lg:overflow-y-auto lg:pr-2">
          {questions.map((m) => (
            <fieldset key={m.id} className={clsx("rounded-xl border px-3.5 py-3 transition", picks[m.id] ? "border-sun/50 bg-dusk-2/70" : "border-ridge/50 bg-dusk/40")}>
              <legend className="sr-only">{m.question}</legend>
              <div className="flex items-baseline justify-between gap-2">
                <div className="text-[15px] font-medium">
                  {m.question}
                  {m.kind === "coverage" && <MetaBadge className="ml-1.5" />}
                </div>
                {!m.generated && (
                  <Link to={`/maps/${m.id}`} className="shrink-0 text-xs text-haze hover:text-paper">
                    see map
                  </Link>
                )}
              </div>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {m.observations.map((o) => {
                  const on = picks[m.id] === o.id;
                  return (
                    <button
                      key={o.id}
                      type="button"
                      aria-pressed={on}
                      title={o.look}
                      onClick={() => setPicks((p) => (on ? Object.fromEntries(Object.entries(p).filter(([k]) => k !== m.id)) : { ...p, [m.id]: o.id }))}
                      className={clsx(
                        "cursor-pointer rounded-lg border px-2.5 py-1 text-[13px] transition",
                        on ? "border-sun bg-sun text-night-deep" : "border-ridge/70 bg-night-deep/50 text-paper/90 hover:border-haze/60",
                      )}
                    >
                      {o.label}
                    </button>
                  );
                })}
              </div>
            </fieldset>
          ))}
        </div>
        <div className="order-1 lg:order-2">
          <div className="sticky top-16 z-20 -mx-1 space-y-3 bg-night/95 px-1 pt-1 pb-2 backdrop-blur md:top-0 lg:top-6 lg:mx-0 lg:bg-transparent lg:p-0 lg:backdrop-blur-none">
            <div className="relative">
              <WorldMap
                frame={frame}
                styleOf={(code) => {
                  const sc = shapeScore(scores, code);
                  return scoreStyle(sc, base.has(code.slice(0, 2)), false);
                }}
                onHover={(code, shape) => setHover(code && shape ? { code, shape } : null)}
                label={`${remaining.length} countries still possible`}
              />
              {hover && (
                <div className="pointer-events-none absolute top-3 left-3 rounded-lg border border-ridge bg-night/90 px-3 py-1.5 text-sm">
                  {idx.get(hover.code.slice(0, 2))?.flag} {placeName(idx, hover.code, hover.shape.name)}
                </div>
              )}
              <div className="absolute right-3 bottom-3 rounded-lg bg-night/85 px-3 py-1.5 text-right">
                <div className="tabular font-display text-2xl leading-none font-bold text-sun">{remaining.length}</div>
                <div className="text-[11px] text-haze">{remaining.length === 1 ? "country left" : "countries left"}</div>
              </div>
            </div>
            <Legend />
            {observations.length > 0 &&
              (likely.length === 0 ? (
                <p className="text-sm text-ember">Nothing fits all of these answers. One of them is probably wrong, or this is one of the maps' exceptions.</p>
              ) : likely.length <= 36 ? (
                <div className="flex flex-wrap gap-1.5">
                  {likely.map((c) => (
                    <Link key={c} to={`/atlas/${c}`} className="rounded-full border border-ridge bg-dusk/70 px-2.5 py-0.5 text-xs hover:border-haze">
                      {idx.get(c)?.flag} {idx.get(c)?.name || c}
                    </Link>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-haze">{likely.length} likely countries. Keep answering to narrow it down.</p>
              ))}
          </div>
        </div>
      </div>
    </section>
  );
}

function MapCard({ m, base }: { m: RefMapDto; base: Set<string> }) {
  return (
    <Link to={`/maps/${m.id}`} className="group flex flex-col overflow-hidden rounded-[var(--radius-card)] border border-ridge/60 bg-dusk/50 transition hover:border-haze/50">
      <div className="relative aspect-[16/9] overflow-hidden bg-night-deep">
        {m.image ? (
          <img src={m.image.thumb} alt="" loading="lazy" className="size-full object-cover transition duration-300 group-hover:scale-[1.03]" />
        ) : (
          <WorldMap className="rounded-none border-0" frame={scopeFrame(m.scope)} styleOf={groupStyle(m, base)} label={m.title} />
        )}
      </div>
      <div className="flex flex-1 flex-col gap-1 p-3.5">
        <div className="flex items-start justify-between gap-2">
          <h3 className="font-medium leading-snug">{m.title}</h3>
          {m.slide != null && <span className="tabular shrink-0 text-xs text-haze">slide {m.slide}</span>}
        </div>
        <p className="line-clamp-2 text-sm text-haze">{m.question}</p>
        <div className="mt-auto flex flex-wrap gap-1.5 pt-2">
          {m.kind === "coverage" && <MetaBadge />}
          {m.scope !== "world" && <span className="rounded-full border border-ridge px-1.5 py-px text-[10.5px] text-haze">{m.scope === "europe" ? "Europe" : m.scope === "us" ? "United States" : "Canada"}</span>}
        </div>
      </div>
    </Link>
  );
}

/** The trainings are maps to walk through, so they are listed with the maps too. */
function TrainingCard({ to, title, text, children }: { to: string; title: string; text: string; children: ReactNode }) {
  return (
    <Link to={to} className="group flex flex-wrap items-end gap-x-8 gap-y-3 overflow-hidden rounded-[var(--radius-card)] border border-ridge/60 bg-dusk/50 px-5 pt-5 transition hover:border-haze/50">
      <div className="min-w-60 flex-1 pb-5">
        <h3 className="font-display text-lg">{title}</h3>
        <p className="mt-1 text-sm text-haze">{text}</p>
      </div>
      <div className="flex h-[84px] items-end gap-1.5" aria-hidden>
        {children}
      </div>
    </Link>
  );
}

export default function Maps() {
  const { data, error } = useMaps();
  const { hideMeta } = useConfig();
  const base = useMemo(() => new Set(data?.base || []), [data]);
  if (error) return <Empty title="Couldn't load the reference maps">{error}</Empty>;
  if (!data)
    return (
      <div className="grid min-h-[40vh] place-items-center">
        <Spinner className="size-6 text-sun" />
      </div>
    );
  const shown = data.maps.filter((m) => m.id !== "coverage" && (!hideMeta || m.kind !== "coverage"));
  return (
    <div>
      <PageHeader
        title="Reference maps"
        lede={
          <>
            The maps strong players keep in their heads, from{" "}
            <a href={VIDEO_URL} target="_blank" rel="noreferrer" className="text-tide hover:underline">
              zi8gzag's “Most Useful Maps 2026”
            </a>
            , turned into data. Answer what you see and watch the world narrow down.
          </>
        }
      />
      <Sandbox data={data} />

      <section aria-labelledby="all-maps-h">
        <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
          <h2 id="all-maps-h" className="font-display text-xl">
            All maps
          </h2>
          {!data.slidesInstalled && (
            <p className="max-w-md text-sm text-haze">
              The original slides aren't downloaded. Run <code className="rounded bg-dusk-2 px-1">npm run assets</code> to fetch them; the data maps work without them.
            </p>
          )}
        </div>
        <div className="mb-4 grid gap-4 xl:grid-cols-2">
          <TrainingCard to="/bollards" title="Bollard basic training" text="The bollards of 32 countries, one card at a time, with pictures from zi8gzag's video. Then a quiz.">
            {["ecuador", "japan", "poland", "czechia-slovakia", "italy", "france", "iceland"].map((id) => (
              <MiniPost key={id} id={id} className="h-[72px] w-[24px]" />
            ))}
          </TrainingCard>
          <TrainingCard to="/poles" title="Utility pole basic training" text="The poles of 44 countries outside Europe and of the Australian states, the same way. Then a quiz.">
            {["brazil", "peru", "taiwan", "turkey", "senegal", "south-australia", "victoria"].map((id) => (
              <MiniPole key={id} id={id} className="h-[72px] w-[32px]" />
            ))}
          </TrainingCard>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {shown.map((m) => (
            <MapCard key={m.id} m={m} base={base} />
          ))}
        </div>
      </section>

      <Panel className="mt-12 p-5 text-sm text-haze">
        <p>
          Maps and commentary by{" "}
          <a href={ZI8GZAG_URL} target="_blank" rel="noreferrer" className="text-paper hover:underline">
            zi8gzag
          </a>{" "}
          (
          <a href={VIDEO_URL} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-tide hover:underline">
            video <ExternalLink size={12} />
          </a>
          ,{" "}
          <a href={DECK_URL} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-tide hover:underline">
            slides <ExternalLink size={12} />
          </a>
          ), with individual maps credited on their pages. GeoTrainer read the colour groups off each slide and checked them against the video; where a slide and the video disagree, the video wins. Treat the groups as strong
          hints, not laws: every map has exceptions.
        </p>
      </Panel>
    </div>
  );
}
