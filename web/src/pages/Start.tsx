import { useEffect, useState } from "react";
import { Link } from "react-router";
import clsx from "clsx";
import { Check, KeyRound, Map as MapIcon } from "lucide-react";
import { api } from "../lib/api";
import { useConfig } from "../lib/config";
import { LinkButton, PageHeader, Panel } from "../components/ui";
import { MetaBadge } from "../components/kind";

/**
 * The first page a newcomer should read: what the app is for, what needs setting up (and what
 * doesn't), a first-session path, the vocabulary, and keyboard controls.
 */

const PATH = [
  {
    title: "Play one round",
    body: "Open Train and play a round with the starter locations. Don't worry about the score: notice what you looked at and where you got stuck.",
    to: "/train",
    cta: "Open Train",
  },
  {
    title: "Learn the five quick checks",
    body: "Driving side, the alphabet on signs, where the sun is, road-line colours and bollards rule out most of the world in under a minute. The round checklist guide walks you through them in order.",
    to: "/guides/approach-a-round",
    cta: "Read the checklist",
  },
  {
    title: "See the easy tips on real roads",
    body: "Each tip example is a real Street View spot picked to show one clue: buried power lines in the Netherlands, holey poles in Hungary, ARRÊT signs in Québec. Look at the frames before reading the explanation.",
    to: "/cases?show=tips",
    cta: "Open tip examples",
  },
  {
    title: "Narrow a round down with the maps",
    body: "On Reference maps, answer what you saw (driving side, stop-sign text, pole type…) and watch countries drop out. This is the thinking strong players do in their heads.",
    to: "/maps",
    cta: "Try Narrow it down",
  },
  {
    title: "Learn poles, stop signs and scripts by sight",
    body: "The photo trainer puts real Street View pictures side by side: each country's utility poles, where power lines are buried, stop signs per region and the scripts of the world. Study the gallery, then drill it.",
    to: "/photos",
    cta: "Open the photo trainer",
  },
  {
    title: "Drill the clues",
    body: "Clue drills show you a clue or a frame and ask for the country. Five minutes a day beats an hour once a week.",
    to: "/drill",
    cta: "Start a drill",
  },
  {
    title: "Turn your own rounds into case files",
    body: "After a GeoGuessr game, paste the location of a round you missed into Capture. The AI breaks the place down clue by clue and shows which countries each clue rules out.",
    to: "/capture",
    cta: "Capture a location",
  },
];

const TERMS: { t: string; d: React.ReactNode }[] = [
  { t: "Clue", d: "Anything in the picture that points to a place: a sign, a pole, a plate, the soil, the side of the road people drive on." },
  {
    t: "Coverage meta",
    d: (
      <>
        A clue about how Google filmed the place rather than the place itself: the colour of the car, a snorkel, blur, the camera generation. Marked <MetaBadge /> throughout. Useful in GeoGuessr, useless in
        the real world, and it can change. You can hide it in Settings.
      </>
    ),
  },
  { t: "Real-world clue", d: "Something physically there: road markings, signs, bollards, poles, architecture, plants. It works on any photo, not just Street View." },
  { t: "Gen 3 / Gen 4", d: "Google camera generations. Gen 4 is sharp and recent; Gen 3 is softer, with a bluish tint and an older car. Which generation a country has is itself a clue." },
  { t: "Bollard", d: "The short post at the edge of a road (a delineator). Their shape and reflector colours differ country by country." },
  { t: "Chevron", d: "The arrow sign on the outside of a bend. Its colours (white on red, yellow on black…) narrow things down." },
  { t: "Moving, NM, NMPZ", d: "Game modes: moving allowed; no moving; no moving, panning or zooming. GeoTrainer's Train page has all three." },
  { t: "Case file", d: "A location saved with its frames and the AI's breakdown: every clue, the elimination trail, look-alike countries and what to look for next time." },
];

const KEYS = [
  { k: "Space or Enter", d: "Train: make your guess, then go to the next round" },
  { k: "1 to 4", d: "Clue drills: pick an answer" },
  { k: "Space or S", d: "Capture: take a snapshot of the current view" },
  { k: "← →", d: "Case files and photo rounds: previous and next frame" },
  { k: "Tab", d: "Everything else is reachable with the keyboard; the focused item gets a teal outline" },
];

export default function Start() {
  const { config } = useConfig();
  const [stats, setStats] = useState<any>(null);
  useEffect(() => {
    api.stats().then(setStats).catch(() => {});
  }, []);
  const setup = [
    {
      done: !!config?.llm.ready,
      icon: KeyRound,
      title: "An AI key (for case files)",
      body: "Needed only to analyse locations. DeepSeek costs about 1 to 2 US cents per case; Gemini and OpenAI-compatible models also work.",
      cta: "Add in Settings",
    },
    {
      done: !!config?.googleMapsKey,
      icon: MapIcon,
      title: "A Google Maps key (for live Street View)",
      body: "Needed to walk around in Street View while training or capturing. Without it you play photo rounds from saved frames. Google's free monthly allowance covers normal use.",
      cta: "Add in Settings",
    },
  ];
  return (
    <div className="max-w-4xl">
      <PageHeader
        title="Getting started"
        lede="GeoTrainer is a practice ground for GeoGuessr. Instead of playing thousands of rounds and hoping patterns stick, you learn the clues on purpose and test yourself on them."
      />

      <section className="mb-12">
        <h2 className="mb-3 font-display text-xl">What you need</h2>
        <p className="mb-4 text-haze">Nothing, to start. The guides, the country atlas, the reference maps, the clue bank and the drills all work without any keys.</p>
        <div className="grid gap-3 md:grid-cols-2">
          {setup.map((s) => (
            <Panel key={s.title} className="p-4">
              <div className="flex items-center gap-3">
                <span className={clsx("grid size-9 shrink-0 place-items-center rounded-xl", s.done ? "bg-moss/15 text-moss" : "bg-dusk-2 text-haze")}>{s.done ? <Check size={18} /> : <s.icon size={18} />}</span>
                <h3 className="font-medium">{s.title}</h3>
              </div>
              <p className="mt-2 text-sm text-haze">{s.body}</p>
              {!s.done ? (
                <Link to="/settings" className="mt-3 inline-block text-sm text-tide hover:underline">
                  {s.cta}
                </Link>
              ) : (
                <p className="mt-3 text-sm text-moss">Set up</p>
              )}
            </Panel>
          ))}
        </div>
      </section>

      <section className="mb-12">
        <h2 className="mb-1 font-display text-xl">Your first session</h2>
        <p className="mb-5 text-haze">About twenty minutes, in this order.</p>
        <ol className="relative space-y-6 border-l border-ridge/70 pl-7">
          {PATH.map((p, i) => {
            const done = (i === 0 && (stats?.totals?.rounds ?? 0) > 0) || (i === PATH.length - 1 && (stats?.cases?.analyzed ?? 0) > 0 && stats?.cases?.mine > 0);
            return (
              <li key={p.title} className="relative">
                <span
                  className={clsx(
                    "tabular absolute top-0 -left-[42px] grid size-7 place-items-center rounded-full border text-sm font-semibold",
                    done ? "border-moss bg-moss text-night-deep" : "border-ridge bg-night text-paper",
                  )}
                  aria-hidden
                >
                  {done ? <Check size={14} /> : i + 1}
                </span>
                <h3 className="text-lg font-medium">{p.title}</h3>
                <p className="mt-1 max-w-2xl text-haze">{p.body}</p>
                <LinkButton to={p.to} size="sm" className="mt-3" variant={i === 0 ? "sun" : "outline"}>
                  {p.cta}
                </LinkButton>
              </li>
            );
          })}
        </ol>
      </section>

      <section className="mb-12">
        <h2 className="mb-4 font-display text-xl">Words you'll see</h2>
        <dl className="grid gap-x-8 gap-y-4 md:grid-cols-2">
          {TERMS.map((t) => (
            <div key={t.t}>
              <dt className="font-medium">{t.t}</dt>
              <dd className="mt-0.5 text-[15px] text-haze">{t.d}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section className="mb-8">
        <h2 className="mb-4 font-display text-xl">Keyboard</h2>
        <dl className="divide-y divide-ridge/50 rounded-[var(--radius-card)] border border-ridge/60">
          {KEYS.map((k) => (
            <div key={k.k} className="flex flex-wrap gap-x-6 gap-y-1 px-4 py-3">
              <dt className="w-36 shrink-0">
                <kbd className="rounded-md border border-ridge bg-dusk-2 px-2 py-0.5 font-mono text-[13px]">{k.k}</kbd>
              </dt>
              <dd className="text-[15px] text-haze">{k.d}</dd>
            </div>
          ))}
        </dl>
        <p className="mt-3 text-sm text-haze">Animations follow your system's reduced-motion setting, and music never starts on its own.</p>
      </section>
    </div>
  );
}
