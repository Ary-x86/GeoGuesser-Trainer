import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router";
import { motion, useReducedMotion } from "motion/react";
import clsx from "clsx";
import { Camera, Check, Compass, Crosshair, KeyRound, Map } from "lucide-react";
import { ELIMINATED, reason, shapeScore, type MapObservation } from "../../../shared/reasoning";
import { api } from "../lib/api";
import { useConfig } from "../lib/config";
import type { CaseItem } from "../lib/types";
import { LinkButton, Panel } from "../components/ui";
import { WorldMap } from "../components/WorldMap";
import { scoreStyle } from "../components/reasoning";
import { useMaps } from "./Maps";
import { StarterBuilder } from "../components/StarterBuilder";
import { flagOf } from "../lib/geo";

function Stat({ value, label, accent }: { value: string; label: string; accent?: string }) {
  return (
    <div className="rounded-2xl border border-ridge/60 bg-night-deep/40 px-4 py-3.5">
      <div className="tabular font-display text-2xl font-semibold" style={{ color: accent }}>
        {value}
      </div>
      <div className="text-sm text-haze">{label}</div>
    </div>
  );
}

/** A round, solved in four looks: the map goes dark country by country. Loops; static with reduced motion. */
const DEMO: MapObservation[] = [
  { map: "driving-side", value: "right", frames: [], confidence: 1 },
  { map: "hemisphere", value: "north", frames: [], confidence: 1 },
  { map: "script", value: "cyrillic", frames: [], confidence: 1 },
  { map: "stop-signs", value: "mongolian", frames: [], confidence: 1 },
];
const DEMO_LABELS = ["Cars keep to the right", "The sun sits in the south", "Signs are in Cyrillic", "The stop sign says ЗОГС"];

function HeroDemo() {
  const { data } = useMaps();
  const still = useReducedMotion();
  const [at, setAt] = useState(-1);
  const run = useMemo(() => (data ? reason(data.maps, data.base, DEMO, { order: "given" }) : null), [data]);
  const n = run?.steps.length ?? 0;
  useEffect(() => {
    if (!n) return;
    if (still) {
      setAt(n - 1);
      return;
    }
    const t = window.setTimeout(() => setAt((a) => (a >= n - 1 ? -1 : a + 1)), at === -1 ? 1400 : at === n - 1 ? 4200 : 1900);
    return () => window.clearTimeout(t);
  }, [at, n, still]);
  const base = useMemo(() => new Set(data?.base || []), [data]);
  const step = run && at >= 0 ? run.steps[at] : null;
  const scores = step ? step.scores : Object.fromEntries((data?.base || []).map((c) => [c, 1]));
  const removed = new Set(step?.removed || []);
  const left = (data?.base || []).filter((c) => (scores[c] ?? 0) >= ELIMINATED).length;
  return (
    <div className="relative">
      <WorldMap
        className="border-ridge/40"
        styleOf={(code) => {
          const sc = shapeScore(scores, code);
          return scoreStyle(sc, base.has(code.slice(0, 2)), removed.has(code.slice(0, 2)) && sc < ELIMINATED);
        }}
        label="Example: four clues narrow the world down to Mongolia"
      />
      <ol className="mt-3 grid grid-cols-2 gap-1.5 sm:grid-cols-4" aria-label="Example round">
        {DEMO_LABELS.map((l, i) => (
          <li
            key={l}
            className={clsx(
              "rounded-lg border px-2.5 py-1.5 text-[12.5px] leading-snug transition duration-500",
              i <= at ? "border-sun/50 bg-dusk-2 text-paper" : "border-ridge/40 text-haze/60",
            )}
          >
            {l}
          </li>
        ))}
      </ol>
      <div className="absolute top-3 right-3 rounded-lg bg-night/85 px-3 py-1.5 text-right" aria-live="polite">
        <div className="tabular font-display text-2xl leading-none font-bold text-sun">{left}</div>
        <div className="text-[11px] text-haze">{left === 1 ? "country: Mongolia" : "countries left"}</div>
      </div>
    </div>
  );
}

export default function Home() {
  const { config } = useConfig();
  const [stats, setStats] = useState<any>(null);
  const [recent, setRecent] = useState<CaseItem[]>([]);
  const load = () => {
    api.stats().then(setStats).catch(() => {});
    api
      .cases()
      .then((r) => setRecent(r.cases.filter((c) => c.source === "user" || c.analysisStatus === "done").slice(0, 6)))
      .catch(() => {});
  };
  useEffect(load, []);

  const weak = (stats?.perCountry || []).filter((c: any) => c.n >= 1).sort((a: any, b: any) => a.avg - b.avg).slice(0, 5);
  const setup = [
    { done: !!config?.llm.ready, label: "Add an AI key", detail: "DeepSeek, Gemini or any OpenAI-compatible vision model", to: "/settings", icon: KeyRound },
    { done: !!config?.googleMapsKey, label: "Add a Google Maps key", detail: "Live Street View for capturing and training (optional)", to: "/settings", icon: Map },
    { done: (stats?.cases?.analyzed || 0) > 0, label: "Analyse your first location", detail: "Capture a place or build the starter library", to: "/capture", icon: Camera },
  ];
  const setupLeft = setup.filter((s) => !s.done).length;

  return (
    <div className="space-y-10">
      <section className="grid items-center gap-8 lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)] lg:gap-10">
        <div>
          <motion.h1
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, ease: [0.2, 0.8, 0.2, 1] }}
            className="font-display text-[2.6rem] leading-[1.02] md:text-[3.6rem]"
          >
            Train your eye for GeoGuessr.
          </motion.h1>
          <p className="mt-5 max-w-lg text-lg text-paper/85">
            Every country leaves clues: which side cars drive on, the shape of its signs, its poles, its road lines. GeoTrainer teaches them on purpose, shows how each one rules countries out, and drills
            you until you spot them in seconds.
          </p>
          <div className="mt-7 flex flex-wrap gap-3">
            <LinkButton to="/train" variant="sun" size="lg">
              <Crosshair size={18} /> Start a round
            </LinkButton>
            {setupLeft > 0 || !(stats?.totals?.rounds > 0) ? (
              <LinkButton to="/start" size="lg">
                <Compass size={18} /> New here? Start here
              </LinkButton>
            ) : (
              <LinkButton to="/capture" size="lg">
                <Camera size={18} /> Capture a location
              </LinkButton>
            )}
          </div>
        </div>
        <HeroDemo />
      </section>

      {setupLeft > 0 && (
        <section>
          <h2 className="mb-3 font-display text-lg font-semibold">Get set up</h2>
          <div className="grid gap-3 md:grid-cols-3">
            {setup.map((s) => (
              <Link key={s.label} to={s.to} className="group rounded-2xl border border-ridge/60 bg-dusk/60 p-4 transition hover:border-haze/50">
                <div className="flex items-center gap-3">
                  <span className={`grid size-9 place-items-center rounded-xl ${s.done ? "bg-moss/15 text-moss" : "bg-dusk-2 text-haze group-hover:text-paper"}`}>
                    {s.done ? <Check size={18} /> : <s.icon size={18} />}
                  </span>
                  <span className={s.done ? "text-haze line-through" : "font-medium"}>{s.label}</span>
                </div>
                <p className="mt-2 text-sm text-haze">{s.detail}</p>
              </Link>
            ))}
          </div>
        </section>
      )}

      <section className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat value={String(stats?.totals?.rounds ?? 0)} label="Rounds played" />
        <Stat value={stats?.totals?.rounds ? Math.round(stats.totals.avgScore).toLocaleString() : "–"} label="Average score" accent="#f2a541" />
        <Stat value={stats?.totals?.rounds ? `${Math.round((stats.totals.countryHits / stats.totals.rounds) * 100)}%` : "–"} label="Right country" accent="#4cc9b8" />
        <Stat value={`${stats?.cases?.analyzed ?? 0}/${stats?.cases?.total ?? 0}`} label="Case files analysed" accent="#ee7a5b" />
      </section>

      {stats && (stats.cases?.total ?? 0) > 0 && (stats.images ?? 0) === 0 && <StarterBuilder onDone={load} />}

      <section className="grid gap-6 lg:grid-cols-[1fr_1.4fr]">
        <Panel className="p-5">
          <h2 className="font-display text-lg font-semibold">Where you slip</h2>
          {weak.length ? (
            <ul className="mt-4 space-y-3">
              {weak.map((c: any) => (
                <li key={c.code} className="flex items-center justify-between gap-3">
                  <Link to={`/atlas/${c.code}`} className="flex items-center gap-2 hover:text-sun">
                    <span className="text-xl">{c.flag}</span> {c.name}
                  </Link>
                  <span className="tabular text-sm text-haze">
                    avg <span className="text-ember">{Math.round(c.avg)}</span> · {c.n} round{c.n > 1 ? "s" : ""}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-3 text-sm text-haze">Play a few rounds and your weakest countries show up here. "Weak spots" mode in Train then serves them more often.</p>
          )}
          {stats?.confusions?.length > 0 && (
            <>
              <h3 className="mt-6 mb-2 text-sm font-semibold text-haze">Mix-ups</h3>
              <ul className="space-y-1.5 text-sm">
                {stats.confusions.slice(0, 4).map((m: any, i: number) => (
                  <li key={i}>
                    {m.answerFlag} {m.answerName} <span className="text-haze">guessed as</span> {m.guessFlag} {m.guessName}{" "}
                    <span className="text-haze">×{m.n}</span>
                  </li>
                ))}
              </ul>
            </>
          )}
        </Panel>
        <div>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-display text-lg font-semibold">Recent case files</h2>
            <Link to="/cases" className="text-sm text-tide hover:underline">
              All case files
            </Link>
          </div>
          {recent.length ? (
            <div className="grid gap-3 sm:grid-cols-2">
              {recent.map((c) => (
                <Link key={c.id} to={`/cases/${c.id}`} className="group flex gap-3 rounded-2xl border border-ridge/60 bg-dusk/50 p-2.5 transition hover:border-haze/50">
                  <div className="size-20 shrink-0 overflow-hidden rounded-xl bg-night-deep">
                    {c.thumb ? <img src={c.thumb} alt="" className="size-full object-cover transition group-hover:scale-105" /> : <div className="grid size-full place-items-center text-3xl">{flagOf(c.countryCode)}</div>}
                  </div>
                  <div className="min-w-0 py-1">
                    <div className="truncate font-medium">
                      {flagOf(c.countryCode)} {c.countryName || "Unknown"}
                    </div>
                    <div className="truncate text-sm text-haze">{c.headline || c.title}</div>
                    <div className="mt-1 text-xs text-haze">{c.analysisStatus === "done" ? `${c.clueCount} clues` : c.analysisStatus === "none" ? "Not analysed" : c.analysisStatus}</div>
                  </div>
                </Link>
              ))}
            </div>
          ) : (
            <Panel className="p-6 text-sm text-haze">No case files yet. Capture a location you just played, or build the starter library.</Panel>
          )}
        </div>
      </section>
    </div>
  );
}
