import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router";
import { motion } from "motion/react";
import clsx from "clsx";
import { ArrowRight, RotateCcw } from "lucide-react";
import { api } from "../../lib/api";
import { audio } from "../../lib/audio/engine";
import type { TrainingDto, TrainingPic, TrainingStep } from "../../lib/types";
import { placeName, useCountryIndex, type CountryName } from "../../lib/countries";
import { trainingInfo, whereFrom, type TrainingInfo } from "../../lib/trainings";
import { Button, Empty, LinkButton, Panel, Segmented } from "../ui";
import { WorldMap, type Frame } from "../WorldMap";
import { WatchLink } from "../WatchLink";
import { frameFor } from "./Learn";

interface Item {
  pic: TrainingPic;
  step: TrainingStep;
  /** Most questions are about the country. Some pictures also give away the region. */
  ask?: "country" | "region";
}
interface Question extends Item {
  /** Country codes, or region names when the region is asked. */
  answer: string;
  /** Every answer that counts as right. */
  right: string[];
  options: string[];
}
type Length = "10" | "20" | "all";
type Mode = "choices" | "map";

const shuffle = <T,>(a: T[]) => {
  const out = [...a];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
};

/** Three wrong answers: look-alikes first, then the same continent. Never one that could also be right. */
export function wrongAnswers(pic: TrainingPic, step: TrainingStep, right: string[], steps: TrainingStep[], idx: Map<string, CountryName>) {
  const banned = new Set([...right, ...(pic.avoid || [])]);
  // One country per stop: Czechia and Slovakia side by side would cancel each other out.
  // And one stop per country: some have a card for every region.
  const pool = steps
    .filter((s, i) => s !== step && s.kind !== "note" && !s.countries.some((c) => banned.has(c)) && steps.findIndex((o) => o.countries[0] === s.countries[0]) === i)
    .map((s) => ({ code: s.countries[Math.floor(Math.random() * s.countries.length)], all: s.countries }));
  const alike = new Set((step.lookalikes || []).map((l) => l.code));
  const home = idx.get(right[0])?.continent;
  // One or two of them, or the same names would come back with this picture every time.
  const near = shuffle(pool.filter((x) => x.all.some((c) => alike.has(c)))).slice(0, Math.random() < 0.5 ? 1 : 2);
  const neighbours = shuffle(pool.filter((x) => !near.includes(x) && idx.get(x.code)?.continent === home));
  // Outside Europe there are only a few: use one, so the same names don't come back every time.
  const local = neighbours.length < 5 ? neighbours.slice(0, 1) : neighbours;
  const rest = shuffle(pool.filter((x) => !near.includes(x) && !local.includes(x)));
  return [...near, ...local, ...rest].slice(0, 3).map((x) => x.code);
}

/** "Where in the United States is this pole?" */
const inCountry = (name: string) => (/^(United|Dominican|Philippines)/.test(name) ? `the ${name}` : name);
const question = (q: Question, info: TrainingInfo, idx: Map<string, CountryName>) =>
  q.ask === "region" ? `Where in ${inCountry(idx.get(q.step.countries[0])?.name || "")} ${info.ask.are ? "are" : "is"} ${info.ask.this}?` : whereFrom(info);

export function Quiz({ data }: { data: TrainingDto }) {
  const idx = useCountryIndex();
  const info = trainingInfo(data.id);
  const [length, setLength] = useState<Length>("10");
  const [mode, setMode] = useState<Mode>("choices");
  const [round, setRound] = useState<Question[] | null>(null);
  const [at, setAt] = useState(0);
  const [missed, setMissed] = useState<Question[]>([]);
  const [good, setGood] = useState(0);

  const all = useMemo(() => data.steps.flatMap((step) => step.pics.filter((p) => p.quiz && p.url).map((pic) => ({ pic, step }))), [data]);
  const build = useCallback(
    (list: Item[]) =>
      list.map(({ pic, step, ask }): Question => {
        // On the map only countries can be clicked, so there it always asks for the country.
        if (pic.region && pic.regions && mode === "choices" && (ask ? ask === "region" : Math.random() < 0.5))
          return { pic, step, ask: "region", answer: pic.region, right: [pic.region], options: shuffle([pic.region, ...shuffle(pic.regions).slice(0, 3)]) };
        const answer = pic.country || step.countries[0];
        const right = [...new Set([answer, ...step.countries, ...(pic.also || [])])];
        return { pic, step, ask: "country", answer, right, options: shuffle([answer, ...wrongAnswers(pic, step, right, data.steps, idx)]) };
      }),
    [data, idx, mode],
  );
  const start = (list: Item[]) => {
    setMissed([]);
    setGood(0);
    setAt(0);
    setRound(build(list));
  };

  if (!all.length)
    return (
      <Empty title="The quiz needs the pictures" action={<LinkButton to={info.path}>Back to the training</LinkButton>}>
        Download them on the training page first.
      </Empty>
    );

  if (!round)
    return (
      <Panel className="max-w-xl p-6">
        <h2 className="font-display text-2xl">{whereFrom(info)}</h2>
        <p className="mt-2 text-haze">You get a picture from the video and name the country. {all.length} pictures in total, in random order.
          {all.some((x) => x.pic.region) && " With choices it sometimes asks for the region instead."}</p>
        <div className="mt-6 space-y-4">
          <div>
            <p className="mb-1.5 text-sm font-medium">Number of pictures</p>
            <Segmented
              value={length}
              onChange={setLength}
              options={[
                { value: "10", label: "10" },
                { value: "20", label: "20" },
                { value: "all", label: `All ${all.length}` },
              ]}
            />
          </div>
          <div>
            <p className="mb-1.5 text-sm font-medium">How to answer</p>
            <Segmented
              value={mode}
              onChange={setMode}
              options={[
                { value: "choices", label: "Four choices" },
                { value: "map", label: "Click the map" },
              ]}
            />
          </div>
        </div>
        <Button variant="sun" size="lg" className="mt-7" disabled={!idx.size} onClick={() => start(shuffle(all).slice(0, length === "all" ? undefined : Number(length)))}>
          Start the quiz
        </Button>
      </Panel>
    );

  if (at >= round.length) {
    return (
      <div className="max-w-3xl">
        <h2 className="font-display text-3xl">
          {good} of {round.length} right
        </h2>
        <p className="mt-2 text-haze">{missed.length ? "These are the ones to look at again." : "Not a single miss. Try all pictures, or answer on the map."}</p>
        {missed.length > 0 && (
          <ul className="mt-6 grid gap-4 sm:grid-cols-2">
            {missed.map((q) => (
              <li key={q.pic.id}>
                <Link to={`${info.path}/learn/${q.step.id}`} className="flex h-full gap-4 rounded-[var(--radius-card)] border border-ridge/60 bg-dusk/50 p-3 hover:border-haze/60">
                  <img src={q.pic.url!} alt="" className="h-28 w-[90px] shrink-0 rounded-lg object-cover" />
                  <span>
                    <span className="font-semibold">
                      {q.ask === "region" ? `${idx.get(q.step.countries[0])?.flag} ${q.answer}` : `${idx.get(q.answer)?.flag} ${idx.get(q.answer)?.name}`}
                    </span>
                    <span className="mt-1 block text-sm text-haze">{q.step.tell}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
        <div className="mt-7 flex flex-wrap gap-3">
          {missed.length > 0 && (
            <Button variant="sun" onClick={() => start(shuffle(missed.map(({ pic, step, ask }) => ({ pic, step, ask }))))}>
              <RotateCcw size={16} /> Practise the ones you missed
            </Button>
          )}
          <Button variant={missed.length ? "outline" : "sun"} onClick={() => setRound(null)}>
            New quiz
          </Button>
        </div>
      </div>
    );
  }

  return (
    <Ask
      key={`${at}-${round[at].pic.id}`}
      q={round[at]}
      mode={mode}
      data={data}
      idx={idx}
      label={`${at + 1} of ${round.length}`}
      score={`${good} right`}
      onAnswer={(ok) => (ok ? setGood((n) => n + 1) : setMissed((m) => [...m, round[at]]))}
      onNext={() => setAt((n) => n + 1)}
    />
  );
}

function Ask({ q, mode, data, idx, label, score, onAnswer, onNext }: { q: Question; mode: Mode; data: TrainingDto; idx: Map<string, CountryName>; label: string; score: string; onAnswer: (ok: boolean) => void; onNext: () => void }) {
  const { video, steps } = data;
  const info = trainingInfo(data.id);
  const region = q.ask === "region";
  const [picked, setPicked] = useState<string | null>(null);
  const ok = !!picked && q.right.includes(picked);
  const name = (c: string) => idx.get(c)?.name || c;

  const pick = (code: string) => {
    if (picked) return;
    setPicked(code);
    const good = q.right.includes(code);
    audio.play(good ? "correct" : "wrong");
    onAnswer(good);
    // The statistics are per country, so region questions are only for practice.
    if (region) return;
    // A country with the same one counts as right, so it is stored as the answer itself.
    void api.drillAnswer({ kind: info.noun, id: q.pic.id, answer: q.answer, picked: good ? q.answer : code }).catch(() => {});
  };

  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if (e.altKey || e.ctrlKey || e.metaKey) return;
      const n = Number(e.key);
      if (mode === "choices" && !picked && n >= 1 && n <= q.options.length) pick(q.options[n - 1]);
      if (picked && (e.key === "Enter" || e.key === " ")) {
        e.preventDefault();
        onNext();
      }
    };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  });

  const others = q.right.filter((c) => c !== q.answer);
  const mixup = picked && !ok ? q.step.lookalikes?.find((l) => (region ? !!l.step && steps.find((s) => s.id === l.step)?.title === picked : l.code === picked)) : null;
  const wide = q.pic.box[2] * 16 > q.pic.box[3] * 9;

  const verdict = picked && (
    <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} className="space-y-3" aria-live="polite">
      <p className={clsx("font-display text-2xl leading-snug", ok ? "text-moss" : "text-alarm")}>
        {ok ? (picked === q.answer ? `Right, ${name(q.answer)}.` : `${name(picked)} is right too. This one is in ${name(q.answer)}.`) : `${name(q.answer)}, not ${name(picked)}.`}
      </p>
      {!region && q.pic.region && <p>Region: {q.pic.region}.</p>}
      <p className="text-lg">{q.step.tell}</p>
      <p className="text-haze">{q.pic.caption}</p>
      {mixup && (
        <p>
          <span className="font-medium">
            {idx.get(mixup.code)?.flag} {region ? picked : name(mixup.code)}:
          </span>{" "}
          {mixup.how}
        </p>
      )}
      {q.step.trick && !q.pic.noTrick && <p className="border-l-2 border-sun pl-3">{q.step.trick}</p>}
      {others.length > 0 && <p className="text-sm text-haze">Also counted as right: {others.map(name).join(", ")}.</p>}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 pt-1">
        <Button variant="sun" onClick={onNext}>
          Next <ArrowRight size={16} />
        </Button>
        <Link to={`${info.path}/learn/${q.step.id}`} className="text-sm text-tide hover:underline">
          Open the {q.step.title} card
        </Link>
        <WatchLink source={{ video: video.id, t: q.pic.t, title: video.title, channel: video.channel }} />
      </div>
    </motion.div>
  );

  return (
    <div>
      <div className="mb-4 flex items-baseline justify-between gap-4">
        <h2 className="font-display text-xl md:text-2xl">{question(q, info, idx)}</h2>
        <p className="tabular shrink-0 text-sm text-haze">
          {label}, {score}
        </p>
      </div>
      <div className={clsx("grid gap-6", mode === "map" ? "lg:grid-cols-[minmax(0,360px)_minmax(0,1fr)]" : wide ? "lg:grid-cols-[1.5fr_1fr]" : "lg:grid-cols-[minmax(0,460px)_minmax(0,1fr)]")}>
        <div className="flex justify-center self-start overflow-hidden rounded-[var(--radius-card)] border border-ridge/60 bg-night-deep">
          <img src={q.pic.url!} alt={info.alt} className="max-h-[42vh] w-full object-contain lg:max-h-[66vh]" />
        </div>
        {mode === "choices" ? (
          <div className="space-y-2.5">
            {q.options.map((c, i) => {
              const right = picked && c === q.answer;
              const wrong = picked === c && !ok;
              return (
                <button
                  key={c}
                  type="button"
                  onClick={() => pick(c)}
                  disabled={!!picked}
                  className={clsx(
                    "flex w-full items-center gap-3 rounded-2xl border px-4 py-3 text-left text-lg transition",
                    !picked && "cursor-pointer border-ridge/70 bg-dusk/60 hover:border-haze/60 hover:bg-dusk-2",
                    right && "border-moss bg-moss/15",
                    wrong && "border-alarm bg-alarm/10",
                    picked && !right && !wrong && "border-ridge/40 opacity-50",
                  )}
                >
                  <kbd className="rounded-md bg-night-deep/70 px-2 py-0.5 text-xs text-haze">{i + 1}</kbd>
                  {!region && <span className="text-2xl leading-none">{idx.get(c)?.flag}</span>}
                  {name(c)}
                </button>
              );
            })}
            {picked ? <div className="pt-3">{verdict}</div> : <p className="hidden pt-1 text-sm text-haze lg:block">Keys 1 to {q.options.length} answer, Enter goes to the next picture.</p>}
          </div>
        ) : (
          <MapAnswer q={q} steps={steps} info={info} idx={idx} picked={picked} onPick={pick} verdict={verdict} />
        )}
      </div>
    </div>
  );
}

const FRAMES: { value: Frame; label: string }[] = [
  { value: "world", label: "World" },
  { value: "europe", label: "Europe" },
  { value: "asia", label: "Asia" },
  { value: "africa", label: "Africa" },
  { value: "americas", label: "Americas" },
  { value: "oceania", label: "Oceania" },
];
// The view stays where the player left it between questions.
let lastFrame: Frame = "world";

function MapAnswer({ q, steps, info, idx, picked, onPick, verdict }: { q: Question; steps: TrainingStep[]; info: TrainingInfo; idx: Map<string, CountryName>; picked: string | null; onPick: (code: string) => void; verdict: React.ReactNode }) {
  // Only the parts of the world this training visits.
  const frames = useMemo(() => {
    const used = new Set(steps.flatMap((s) => s.countries.map((c) => frameFor(idx, [c]))));
    return FRAMES.filter((f) => f.value === "world" || used.has(f.value));
  }, [steps, idx]);
  const [frame, setFrame] = useState<Frame>(lastFrame);
  const [pin, setPin] = useState<string | null>(null);
  const [hover, setHover] = useState<string | null>(null);
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if (e.key === "Enter" && pin && !picked) {
        e.preventDefault();
        e.stopImmediatePropagation();
        onPick(pin);
      }
    };
    // Capture: this Enter confirms the guess and must not also skip to the next picture.
    window.addEventListener("keydown", h, true);
    return () => window.removeEventListener("keydown", h, true);
  });
  const show = hover || pin;
  // After a wrong guess, show both countries: zoom in when they share a continent, else the world.
  const home = frameFor(idx, [q.answer]);
  const shown = frames.some((f) => f.value === frame) ? frame : "world";
  const view = !picked || q.right.includes(picked) ? shown : home === frameFor(idx, [picked]) ? home : "world";
  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center gap-3">
        <Segmented
          value={view}
          onChange={(f) => {
            lastFrame = f;
            setFrame(f);
          }}
          options={frames}
        />
        {!picked && (
          <Button variant="sun" className="ml-auto" disabled={!pin} onClick={() => pin && onPick(pin)}>
            {pin ? `Guess ${placeName(idx, pin)}` : "Click a country"}
          </Button>
        )}
      </div>
      <div className="relative">
        <WorldMap
          frame={view}
          version={`${pin}-${picked}`}
          styleOf={(code) => {
            const c = code.slice(0, 2);
            if (picked) return c === q.answer ? { fill: "#8fd18b", emphasize: true } : c === picked ? { fill: q.right.includes(c) ? "#8fd18b" : "#ef5b5b" } : { fill: "#22344f" };
            return { fill: c === pin ? "#f2a541" : "#2d4568", emphasize: c === pin };
          }}
          onHover={(code) => setHover(code ? code.slice(0, 2) : null)}
          onSelect={picked ? undefined : (code) => setPin(code.slice(0, 2))}
          label={`Click the country ${info.ask.this} ${info.ask.are ? "are" : "is"} from`}
        />
        {show && (
          <div className="pointer-events-none absolute top-3 left-3 rounded-lg border border-ridge bg-night/90 px-3 py-1.5 text-sm">
            {idx.get(show)?.flag} {placeName(idx, show)}
          </div>
        )}
      </div>
      {verdict && <div className="mt-5">{verdict}</div>}
    </div>
  );
}
