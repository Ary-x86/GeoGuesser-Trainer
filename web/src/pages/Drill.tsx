import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router";
import { AnimatePresence, motion } from "motion/react";
import clsx from "clsx";
import { Flame, Image as ImageIcon, BookText, ArrowRight } from "lucide-react";
import { api } from "../lib/api";
import { useConfig } from "../lib/config";
import { MetaBadge } from "../components/kind";
import { WatchLink } from "../components/WatchLink";
import { audio } from "../lib/audio/engine";
import { Button, CategoryChip, PageHeader, Panel, Segmented, Spinner } from "../components/ui";
import { FrameWithBoxes } from "../components/analysis";

type Kind = "knowledge" | "image";

export default function Drill() {
  const { category } = useConfig();
  const [kind, setKind] = useState<Kind>("knowledge");
  const [continent, setContinent] = useState("all");
  const [q, setQ] = useState<any>(null);
  const [err, setErr] = useState<string | null>(null);
  const [picked, setPicked] = useState<string | null>(null);
  const [streak, setStreak] = useState(0);
  const [tally, setTally] = useState({ right: 0, total: 0 });

  const load = useCallback(async () => {
    setPicked(null);
    setErr(null);
    setQ(null);
    try {
      setQ(kind === "image" ? await api.imageDrill() : await api.drill(continent === "all" ? undefined : continent));
    } catch (e: any) {
      setErr(e.message);
    }
  }, [kind, continent]);
  useEffect(() => {
    void load();
  }, [load]);

  const pick = (code: string) => {
    if (picked || !q) return;
    setPicked(code);
    const ok = code === q.answer;
    audio.play(ok ? "correct" : "wrong");
    setStreak((s) => (ok ? s + 1 : 0));
    setTally((t) => ({ right: t.right + (ok ? 1 : 0), total: t.total + 1 }));
    void api.drillAnswer({ kind: q.kind, id: q.id, answer: q.answer, picked: code });
  };

  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if (!q) return;
      const n = Number(e.key);
      if (n >= 1 && n <= q.options.length) pick(q.options[n - 1].code);
      if ((e.key === "Enter" || e.key === " ") && picked) {
        e.preventDefault();
        void load();
      }
    };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  });

  return (
    <div>
      <PageHeader
        title="Clue drills"
        lede="Fast multiple choice. One clue, four countries. Countries you miss come back more often. Text drills use the built-in country atlas, so they work with no keys at all."
        actions={
          <div className="flex items-center gap-4 rounded-xl border border-ridge/60 bg-dusk/60 px-4 py-2 text-sm">
            <span className="flex items-center gap-1.5">
              <Flame size={16} className={streak >= 3 ? "text-sun" : "text-haze"} /> <span className="tabular font-semibold">{streak}</span> streak
            </span>
            <span className="text-haze">
              <span className="tabular font-semibold text-paper">{tally.right}</span>/{tally.total}
            </span>
          </div>
        }
      />
      <div className="mb-6 flex flex-wrap gap-3">
        <Segmented
          value={kind}
          onChange={setKind}
          options={[
            { value: "knowledge", label: (<span className="flex items-center gap-1.5"><BookText size={15} /> Text clues</span>) as any },
            { value: "image", label: (<span className="flex items-center gap-1.5"><ImageIcon size={15} /> From your frames</span>) as any },
          ]}
        />
        {kind === "knowledge" && (
          <Segmented
            value={continent}
            onChange={setContinent}
            options={["all", "Europe", "Asia", "Africa", "North America", "South America", "Oceania"].map((c) => ({ value: c, label: c === "all" ? "World" : c }))}
          />
        )}
      </div>

      {err && (
        <Panel className="p-6 text-haze">
          {err}{" "}
          {kind === "image" && (
            <Link to="/cases" className="text-tide underline">
              Go to case files
            </Link>
          )}
        </Panel>
      )}
      {!q && !err && <Spinner className="size-6 text-sun" />}
      <AnimatePresence mode="wait">
        {q && (
          <motion.div key={q.id + q.prompt} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -12 }} transition={{ duration: 0.25 }} className="grid gap-6 lg:grid-cols-[1.3fr_1fr]">
            <Panel className="p-6">
              <CategoryChip id={q.kind === "image" ? q.clue.category : q.category} label={category(q.kind === "image" ? q.clue.category : q.category)?.label} />
              {(q.kind === "image" ? q.clue.kind : q.clueKind) === "meta" && <MetaBadge className="ml-2" />}
              {q.kind === "image" ? (
                <>
                  <FrameWithBoxes src={q.image} clues={[q.clue]} active={q.clue.id} className="mt-4" />
                  <p className="mt-4 text-lg">{q.clue.label}</p>
                  {picked && <p className="mt-1 text-haze">{q.clue.observation}</p>}
                </>
              ) : (
                <p className="mt-4 font-display text-xl leading-relaxed md:text-2xl">{q.prompt}</p>
              )}
              <p className="mt-5 text-sm text-haze">Which country?</p>
            </Panel>
            <div className="space-y-2.5">
              {q.options.map((o: any, i: number) => {
                const right = picked && o.code === q.answer;
                const wrong = picked === o.code && o.code !== q.answer;
                return (
                  <motion.button
                    key={o.code}
                    onClick={() => pick(o.code)}
                    disabled={!!picked}
                    animate={wrong ? { x: [0, -8, 8, -5, 5, 0] } : right ? { scale: [1, 1.03, 1] } : {}}
                    className={clsx(
                      "flex w-full cursor-pointer items-center gap-3 rounded-2xl border px-4 py-3.5 text-left text-lg transition",
                      !picked && "border-ridge/70 bg-dusk/60 hover:border-haze/60 hover:bg-dusk-2",
                      right && "border-moss bg-moss/15",
                      wrong && "border-alarm bg-alarm/10",
                      picked && !right && !wrong && "border-ridge/40 opacity-50",
                    )}
                  >
                    <kbd className="rounded-md bg-night-deep/70 px-2 py-0.5 text-xs text-haze">{i + 1}</kbd>
                    <span className="text-2xl">{o.flag}</span>
                    {o.name}
                  </motion.button>
                );
              })}
              {picked && (
                <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-3 pt-2">
                  {q.kind === "knowledge" && q.explanation && <p className="text-sm text-haze">{q.explanation}</p>}
                  {q.kind === "knowledge" && <WatchLink source={q.source} />}
                  {q.kind === "knowledge" &&
                    q.confusions?.map((c: any) => (
                      <p key={c.code} className="text-sm">
                        <span className="text-haze">vs {c.code}:</span> {c.text}
                      </p>
                    ))}
                  {q.kind === "image" && q.clue.implication && <p className="text-sm text-haze">{q.clue.implication}</p>}
                  <div className="flex gap-2">
                    <Button variant="sun" onClick={load}>
                      Next <ArrowRight size={16} />
                    </Button>
                    <Link to={`/atlas/${q.answer}`} className="inline-flex h-10 items-center px-3 text-sm text-tide hover:underline">
                      Study this country
                    </Link>
                    {q.caseId && (
                      <Link to={`/cases/${q.caseId}`} className="inline-flex h-10 items-center px-3 text-sm text-tide hover:underline">
                        Open case
                      </Link>
                    )}
                  </div>
                </motion.div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
