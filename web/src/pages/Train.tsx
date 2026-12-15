import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router";
import { AnimatePresence, motion } from "motion/react";
import clsx from "clsx";
import { Clock, Crosshair, Flag, Maximize2, Minimize2, Play, RotateCcw, X } from "lucide-react";
import { api } from "../lib/api";
import { useConfig } from "../lib/config";
import { useToast } from "../lib/toast";
import { audio } from "../lib/audio/engine";
import type { CaseItem, CountryDetail, GuessResult, RoundSpec } from "../lib/types";
import { flagOf, formatKm } from "../lib/geo";
import { Button, PageHeader, Panel, Segmented, Spinner, Toggle, CategoryChip } from "../components/ui";
import { GuessMap, type LatLng } from "../components/maps";
import { StreetView, type MoveMode, type StreetViewHandle } from "../components/StreetView";
import { PhotoViewer } from "../components/PhotoViewer";
import { StoryCards } from "../components/analysis";
import { useConfig as useCfg } from "../lib/config";

interface Setup {
  mode: "streetview" | "photos";
  move: MoveMode;
  rounds: number;
  timer: number;
  continent: string;
  weakSpots: boolean;
  onlyAnalyzed: boolean;
  source: "any" | "user" | "seed";
}

const SETUP_KEY = "gt-train-setup";

export default function Train() {
  const { config } = useConfig();
  const loc = useLocation();
  const nav = useNavigate();
  const toast = useToast();
  const caseIds: string[] | undefined = (loc.state as any)?.caseIds;
  const [setup, setSetup] = useState<Setup>(() => {
    try {
      return { mode: "photos", move: "move", rounds: 5, timer: 0, continent: "all", weakSpots: false, onlyAnalyzed: false, source: "any", ...JSON.parse(localStorage.getItem(SETUP_KEY) || "{}") };
    } catch {
      return { mode: "photos", move: "move", rounds: 5, timer: 0, continent: "all", weakSpots: false, onlyAnalyzed: false, source: "any" };
    }
  });
  const [session, setSession] = useState<{ id: string; mode: string; rounds: RoundSpec[] } | null>(null);
  const [starting, setStarting] = useState(false);
  const hasMaps = !!config?.googleMapsKey;
  useEffect(() => {
    if (!hasMaps && setup.mode === "streetview") setSetup((s) => ({ ...s, mode: "photos" }));
  }, [hasMaps, setup.mode]);
  useEffect(() => {
    localStorage.setItem(SETUP_KEY, JSON.stringify(setup));
  }, [setup]);

  const start = async (s = setup) => {
    setStarting(true);
    try {
      const r = await api.startSession({
        mode: s.mode,
        rounds: caseIds ? caseIds.length : s.rounds,
        continent: s.continent === "all" ? undefined : s.continent,
        weakSpots: s.weakSpots,
        onlyAnalyzed: s.onlyAnalyzed,
        source: s.source,
        caseIds,
        settings: { move: s.move, timer: s.timer },
      });
      audio.play("start");
      setSession(r);
    } catch (e: any) {
      toast("error", e.message);
    } finally {
      setStarting(false);
    }
  };

  if (session) return <Game key={session.id} session={session} setup={setup} onExit={() => (setSession(null), caseIds && nav(-1))} onAgain={() => start()} />;

  const S = <K extends keyof Setup>(k: K, v: Setup[K]) => setSetup((s) => ({ ...s, [k]: v }));
  return (
    <div>
      <PageHeader
        title={caseIds ? "Play this spot" : "Train"}
        lede="Rounds work like GeoGuessr: look around, drop a pin, see how far off you were. Then the debrief walks you through the clues you could have used."
      />
      <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
        <Panel className="space-y-7 p-6">
          <div>
            <h3 className="mb-2 font-medium">What you look at</h3>
            <Segmented
              value={setup.mode}
              onChange={(v) => S("mode", v)}
              options={[
                { value: "streetview", label: "Live Street View", hint: hasMaps ? "Walk around the real panorama" : "Needs a Google Maps key" },
                { value: "photos", label: "Captured frames", hint: "The frames saved in each case file" },
              ]}
            />
            {!hasMaps && <p className="mt-2 text-sm text-haze">Live Street View needs a Google Maps key (Settings). Captured-frame rounds work without one.</p>}
          </div>
          {setup.mode === "streetview" && (
            <div>
              <h3 className="mb-2 font-medium">Movement</h3>
              <Segmented
                value={setup.move}
                onChange={(v) => S("move", v)}
                options={[
                  { value: "move", label: "Moving" },
                  { value: "nm", label: "No move", hint: "Pan and zoom only" },
                  { value: "nmpz", label: "NMPZ", hint: "No moving, panning or zooming" },
                ]}
              />
            </div>
          )}
          {!caseIds && (
            <>
              <div className="flex flex-wrap gap-8">
                <div>
                  <h3 className="mb-2 font-medium">Rounds</h3>
                  <Segmented value={String(setup.rounds)} onChange={(v) => S("rounds", +v)} options={["3", "5", "10"].map((v) => ({ value: v, label: v }))} />
                </div>
                <div>
                  <h3 className="mb-2 font-medium">Timer</h3>
                  <Segmented value={String(setup.timer)} onChange={(v) => S("timer", +v)} options={[{ value: "0", label: "Off" }, { value: "30", label: "30 s" }, { value: "60", label: "1 min" }, { value: "120", label: "2 min" }]} />
                </div>
              </div>
              <div>
                <h3 className="mb-2 font-medium">Where</h3>
                <Segmented
                  value={setup.continent}
                  onChange={(v) => S("continent", v)}
                  options={["all", "Europe", "Asia", "Africa", "North America", "South America", "Oceania"].map((c) => ({ value: c, label: c === "all" ? "World" : c }))}
                />
              </div>
              <div className="flex flex-wrap gap-x-8 gap-y-3">
                <Toggle checked={setup.weakSpots} onChange={(v) => S("weakSpots", v)} label="Weak spots: favour countries you miss" />
                <Toggle checked={setup.onlyAnalyzed} onChange={(v) => S("onlyAnalyzed", v)} label="Only analysed cases (full debrief)" />
              </div>
              <div>
                <h3 className="mb-2 font-medium">From</h3>
                <Segmented value={setup.source} onChange={(v) => S("source", v)} options={[{ value: "any", label: "Everything" }, { value: "user", label: "My captures" }, { value: "seed", label: "Starter set" }]} />
              </div>
            </>
          )}
          <Button variant="sun" size="lg" onClick={() => start()} disabled={starting}>
            {starting ? <Spinner /> : <Play size={18} />} Start
          </Button>
        </Panel>
        <Panel className="space-y-3 p-5 text-sm text-haze">
          <p className="font-medium text-paper">Controls</p>
          <p>
            <kbd className="rounded bg-dusk-2 px-1.5">Space</kbd> or <kbd className="rounded bg-dusk-2 px-1.5">Enter</kbd> guesses once a pin is down.
          </p>
          <p>Hover the map in the corner to enlarge it. The pin icon pins it open.</p>
          <p>
            Scoring follows GeoGuessr's world map: 5,000 points inside 25 m, falling off exponentially (about 2,500 at 1,000 km).
          </p>
          <p className="pt-2 font-medium text-paper">How to get better faster</p>
          <p>After each round, read the debrief even when you scored well. The clue you didn't need today is the one you'll need tomorrow.</p>
          <Link to="/guides/how-to-approach-a-round" className="inline-block text-tide hover:underline">
            Read: how pros approach a round
          </Link>
        </Panel>
      </div>
    </div>
  );
}

// ------------------------------------------------------------------------------------------ game
function Game({ session, setup, onExit, onAgain }: { session: { id: string; mode: string; rounds: RoundSpec[] }; setup: Setup; onExit: () => void; onAgain: () => void }) {
  const { config } = useConfig();
  const toast = useToast();
  const [idx, setIdx] = useState(0);
  const [guess, setGuess] = useState<LatLng | null>(null);
  const [result, setResult] = useState<GuessResult | null>(null);
  const [results, setResults] = useState<(GuessResult & { guess: LatLng | null })[]>([]);
  const [done, setDone] = useState(false);
  const [mapBig, setMapBig] = useState(false);
  const [mapPinned, setMapPinned] = useState(false);
  const [left, setLeft] = useState(setup.timer);
  const [submitting, setSubmitting] = useState(false);
  const t0 = useRef(Date.now());
  const sv = useRef<StreetViewHandle>(null);
  const round = session.rounds[idx];
  const total = results.reduce((s, r) => s + r.score, 0);

  const submit = useCallback(
    async (timedOut = false) => {
      if (result || submitting) return;
      if (!guess && !timedOut) return;
      setSubmitting(true);
      try {
        const r = await api.guess(session.id, { roundNo: round.roundNo, caseId: round.caseId, guessLat: guess?.lat ?? null, guessLng: guess?.lng ?? null, timeMs: Date.now() - t0.current });
        audio.play("submit");
        setTimeout(() => audio.play(r.score >= 4500 ? "great" : r.score >= 2500 ? "good" : "poor"), 450);
        setResult(r);
        setResults((x) => [...x, { ...r, guess }]);
      } catch (e: any) {
        toast("error", e.message);
      } finally {
        setSubmitting(false);
      }
    },
    [guess, result, submitting, session.id, round, toast],
  );

  // Timer
  useEffect(() => {
    if (!setup.timer || result) return;
    setLeft(setup.timer);
    const started = Date.now();
    const t = setInterval(() => {
      const l = Math.max(0, setup.timer - Math.floor((Date.now() - started) / 1000));
      setLeft(l);
      if (l <= 5 && l > 0) audio.play("tick");
      if (l === 0) {
        clearInterval(t);
        void submit(true);
      }
    }, 250);
    return () => clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [idx, result, setup.timer]);

  const next = () => {
    if (idx + 1 >= session.rounds.length) {
      setDone(true);
      void api.finish(session.id);
      audio.play("reveal");
      return;
    }
    setIdx(idx + 1);
    setGuess(null);
    setResult(null);
    t0.current = Date.now();
    audio.play("start");
  };

  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.closest("input,textarea")) return;
      if (e.key === " " || e.key === "Enter") {
        e.preventDefault();
        if (done) return;
        if (result) next();
        else void submit();
      }
    };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  });

  if (done) return <Summary session={session} results={results} onExit={onExit} onAgain={onAgain} />;

  return (
    <div className="fixed inset-0 z-[60] bg-night-deep">
      {/* View */}
      {session.mode === "streetview" && config?.googleMapsKey ? (
        <StreetView ref={sv} key={round.caseId + idx} apiKey={config.googleMapsKey} lat={round.lat} lng={round.lng} panoId={round.panoId} mode={setup.move} purpose="train" className="absolute inset-0" />
      ) : (
        <PhotoViewer images={round.images} className="absolute inset-0" />
      )}

      {/* HUD */}
      <div className="pointer-events-none absolute inset-x-0 top-0 z-30 flex items-start justify-between gap-3 p-3">
        <div className="pointer-events-auto flex items-center gap-2">
          <button onClick={onExit} aria-label="Leave game" className="cursor-pointer rounded-xl border border-ridge/70 bg-night/80 p-2.5 text-haze backdrop-blur hover:text-paper">
            <X size={18} />
          </button>
          {session.mode === "streetview" && setup.move === "move" && (
            <button onClick={() => sv.current?.returnToStart()} className="cursor-pointer rounded-xl border border-ridge/70 bg-night/80 p-2.5 text-haze backdrop-blur hover:text-paper" aria-label="Return to start">
              <RotateCcw size={18} />
            </button>
          )}
        </div>
        <div className="flex items-stretch overflow-hidden rounded-xl border border-ridge/70 bg-night/85 text-sm backdrop-blur">
          <div className="px-4 py-2">
            <div className="text-[11px] text-haze">Round</div>
            <div className="tabular font-display font-semibold">
              {idx + 1}/{session.rounds.length}
            </div>
          </div>
          <div className="border-l border-ridge/70 px-4 py-2">
            <div className="text-[11px] text-haze">Score</div>
            <div className="tabular font-display font-semibold text-ember">{total.toLocaleString()}</div>
          </div>
          {setup.timer > 0 && !result && (
            <div className={clsx("border-l border-ridge/70 px-4 py-2", left <= 10 && "bg-alarm/20")}>
              <div className="text-[11px] text-haze">Time</div>
              <div className={clsx("tabular flex items-center gap-1 font-display font-semibold", left <= 10 && "text-alarm")}>
                <Clock size={13} /> {left}s
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Guess map */}
      {!result && (
        <div
          className={clsx(
            "absolute right-3 bottom-3 z-30 flex flex-col overflow-hidden rounded-2xl border border-ridge/80 bg-night shadow-2xl transition-all duration-300",
            mapBig || mapPinned ? "h-[min(62vh,520px)] w-[min(92vw,720px)]" : "h-[200px] w-[min(70vw,320px)] opacity-80",
          )}
          onMouseEnter={() => setMapBig(true)}
          onMouseLeave={() => setMapBig(false)}
        >
          <div className="relative flex-1">
            <GuessMap guess={guess} onGuess={(p) => (setGuess(p), audio.play("pin"))} className="absolute inset-0" />
            <button onClick={() => setMapPinned(!mapPinned)} aria-label={mapPinned ? "Unpin map" : "Pin map open"} className="absolute top-2 right-2 z-[500] cursor-pointer rounded-lg bg-night/85 p-1.5 text-haze hover:text-paper">
              {mapPinned ? <Minimize2 size={15} /> : <Maximize2 size={15} />}
            </button>
          </div>
          <Button variant="sun" silent className="m-2 h-11 rounded-xl" disabled={!guess || submitting} onClick={() => submit()}>
            {submitting ? <Spinner /> : <Crosshair size={17} />} {guess ? "Guess" : "Place your pin on the map"}
          </Button>
        </div>
      )}

      {/* Result */}
      <AnimatePresence>{result && <RoundResult key={idx} round={round} result={result} guess={guess} last={idx + 1 >= session.rounds.length} onNext={next} />}</AnimatePresence>
    </div>
  );
}

function CountUp({ value, duration = 1200 }: { value: number; duration?: number }) {
  const [v, setV] = useState(0);
  useEffect(() => {
    let raf = 0;
    let lastTick = 0;
    const s = performance.now() + 350;
    const step = (now: number) => {
      const p = Math.min(1, Math.max(0, (now - s) / duration));
      const e = 1 - Math.pow(1 - p, 3);
      setV(Math.round(value * e));
      if (p > 0 && p < 1 && now - lastTick > 70) {
        audio.play("tick");
        lastTick = now;
      }
      if (p < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [value, duration]);
  return <>{v.toLocaleString()}</>;
}

function RoundResult({ round, result, guess, last, onNext }: { round: RoundSpec; result: GuessResult; guess: LatLng | null; last: boolean; onNext: () => void }) {
  const [c, setC] = useState<CaseItem | null>(null);
  const [country, setCountry] = useState<CountryDetail | null>(null);
  useEffect(() => {
    api.case(round.caseId).then(setC).catch(() => {});
    if (result.answer.countryCode) api.country(result.answer.countryCode).then(setCountry).catch(() => setCountry(null));
  }, [round.caseId, result.answer.countryCode]);
  const answer = { lat: result.answer.lat, lng: result.answer.lng };
  return (
    <motion.div className="absolute inset-0 z-40 overflow-y-auto bg-night" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
      <div className="relative isolate h-[52vh] min-h-[320px]">
        <GuessMap guess={guess} answer={answer} className="absolute inset-0" />
        <div className="pointer-events-none absolute inset-x-0 bottom-0 z-[500] h-24 bg-gradient-to-t from-night to-transparent" />
      </div>
      <div className="relative z-10 mx-auto -mt-16 max-w-[1100px] px-4 pb-28">
        <motion.div initial={{ y: 30, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: 0.2, type: "spring", damping: 22 }} className="rounded-3xl border border-ridge/80 bg-dusk p-6 shadow-2xl">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <div className="text-sm text-haze">{result.distanceKm == null ? "Time ran out" : `${formatKm(result.distanceKm)} away`}</div>
              <div className="tabular font-display text-5xl font-semibold text-ember">
                <CountUp value={result.score} /> <span className="text-xl text-haze">pts</span>
              </div>
            </div>
            <div className="text-right">
              <div className="text-2xl">
                {result.answer.flag} <span className="font-display font-semibold">{result.answer.countryName}</span>
              </div>
              <div className="text-sm text-haze">{result.answer.region}</div>
              <div className={clsx("mt-1 text-sm font-medium", result.countryCorrect ? "text-moss" : "text-alarm")}>
                {result.countryCorrect ? "Right country" : result.guessCountryName ? `You guessed ${flagOf(result.guessCountry)} ${result.guessCountryName}` : "No country"}
              </div>
            </div>
          </div>
          <div className="mt-4 h-2 overflow-hidden rounded-full bg-ridge">
            <motion.div className="h-full bg-gradient-to-r from-ember to-sun" initial={{ width: 0 }} animate={{ width: `${(result.score / 5000) * 100}%` }} transition={{ delay: 0.35, duration: 1.2, ease: [0.2, 0.8, 0.2, 1] }} />
          </div>
        </motion.div>

        <section className="mt-8">
          <h2 className="mb-4 font-display text-xl font-semibold">Debrief</h2>
          {!c ? (
            <Spinner />
          ) : c.analysis ? (
            <div className="space-y-5">
              <p className="text-lg text-paper/90">{c.analysis.headline}</p>
              <StoryCards analysis={c.analysis} images={c.images || []} />
              {c.analysis.takeaways.length > 0 && (
                <Panel className="p-5">
                  <h3 className="mb-2 font-semibold">Takeaways</h3>
                  <ul className="list-disc space-y-1 pl-5 text-paper/90">
                    {c.analysis.takeaways.map((t, i) => (
                      <li key={i}>{t}</li>
                    ))}
                  </ul>
                </Panel>
              )}
              <Link to={`/cases/${c.id}`} target="_blank" className="inline-block text-sm text-tide hover:underline">
                Open the full case file in a new tab
              </Link>
            </div>
          ) : (
            <div className="space-y-4">
              {c.teaching && (
                <Panel className="p-5">
                  <h3 className="font-semibold">{c.teaching.headline}</h3>
                  <ul className="mt-2 list-disc space-y-1 pl-5 text-paper/90">
                    {c.teaching.notes.map((n, i) => (
                      <li key={i}>{n}</li>
                    ))}
                  </ul>
                </Panel>
              )}
              <p className="text-sm text-haze">
                This case has no AI analysis yet, so here is the country cheat sheet.{" "}
                <Link to={`/cases/${c.id}`} target="_blank" className="text-tide hover:underline">
                  Analyse it
                </Link>{" "}
                for a frame-by-frame story.
              </p>
            </div>
          )}
          {country && <CountryCheatSheet country={country} />}
        </section>
      </div>
      <div className="fixed inset-x-0 bottom-0 z-50 flex justify-center bg-gradient-to-t from-night via-night/90 to-transparent p-4 pt-10">
        <Button variant="sun" size="lg" onClick={onNext} className="min-w-56">
          {last ? <Flag size={18} /> : <Play size={18} />} {last ? "See summary" : "Next round"} <kbd className="ml-1 rounded bg-night/25 px-1.5 text-xs">Space</kbd>
        </Button>
      </div>
    </motion.div>
  );
}

function CountryCheatSheet({ country }: { country: CountryDetail }) {
  const { category } = useCfg();
  return (
    <Panel className="mt-6 p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-display text-lg font-semibold">
          {country.flag} {country.name} cheat sheet
        </h3>
        <Link to={`/atlas/${country.code}`} target="_blank" className="text-sm text-tide hover:underline">
          Full country guide
        </Link>
      </div>
      <p className="mt-2 text-haze">{country.summary}</p>
      <div className="mt-4 grid gap-2 md:grid-cols-2">
        {[...country.signature, ...country.clues.filter((c) => c.strength === "strong")].slice(0, 8).map((c, i) => (
          <div key={i} className="rounded-xl bg-night-deep/50 p-3 text-sm">
            <CategoryChip id={c.category} label={category(c.category)?.label} small />
            <p className="mt-1.5 text-paper/90">{c.text}</p>
          </div>
        ))}
      </div>
    </Panel>
  );
}

function Summary({ session, results, onExit, onAgain }: { session: { rounds: RoundSpec[] }; results: (GuessResult & { guess: LatLng | null })[]; onExit: () => void; onAgain: () => void }) {
  const total = results.reduce((s, r) => s + r.score, 0);
  const max = session.rounds.length * 5000;
  const markers = useMemo(
    () =>
      results.flatMap((r, i) => [
        { pos: { lat: r.answer.lat, lng: r.answer.lng }, label: `Round ${i + 1}: ${r.answer.countryName}`, color: "#ee7a5b" },
        ...(r.guess ? [{ pos: r.guess, label: `Your guess, round ${i + 1}`, color: "#4cc9b8" }] : []),
      ]),
    [results],
  );
  useEffect(() => {
    audio.play(total / max > 0.7 ? "great" : "good");
  }, [total, max]);
  return (
    <div className="fixed inset-0 z-[60] overflow-y-auto bg-night">
      <div className="mx-auto max-w-[1000px] px-4 py-10">
        <div className="text-center">
          <p className="text-haze">Final score</p>
          <p className="tabular font-display text-6xl font-semibold text-ember md:text-7xl">
            <CountUp value={total} duration={1800} />
          </p>
          <p className="text-haze">of {max.toLocaleString()}</p>
        </div>
        <div className="mt-8 h-72 overflow-hidden rounded-[var(--radius-card)] border border-ridge/70">
          <GuessMap extraMarkers={markers} className="size-full" />
        </div>
        <div className="mt-6 space-y-2">
          {results.map((r, i) => (
            <div key={i} className="flex items-center justify-between gap-3 rounded-xl border border-ridge/60 bg-dusk/60 px-4 py-3">
              <span className="w-8 text-haze">{i + 1}</span>
              <span className="flex-1 truncate">
                {r.answer.flag} {r.answer.countryName} <span className="text-haze">{r.answer.region}</span>
              </span>
              <span className={clsx("hidden text-sm sm:inline", r.countryCorrect ? "text-moss" : "text-alarm")}>{r.countryCorrect ? "country ✓" : "country ✗"}</span>
              <span className="w-24 text-right text-sm text-haze">{formatKm(r.distanceKm)}</span>
              <span className="tabular w-20 text-right font-semibold text-ember">{r.score.toLocaleString()}</span>
            </div>
          ))}
        </div>
        <div className="mt-8 flex justify-center gap-3">
          <Button variant="sun" size="lg" onClick={onAgain}>
            <RotateCcw size={18} /> Play again
          </Button>
          <Button size="lg" onClick={onExit}>
            Done
          </Button>
        </div>
      </div>
    </div>
  );
}
