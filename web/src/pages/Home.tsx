import { useEffect, useState } from "react";
import { Link } from "react-router";
import { motion } from "motion/react";
import { Camera, Check, Crosshair, KeyRound, Layers, Map } from "lucide-react";
import { api } from "../lib/api";
import { useConfig } from "../lib/config";
import type { CaseItem } from "../lib/types";
import { LinkButton, Panel } from "../components/ui";
import { SynthSun } from "../components/SynthSun";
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
      <section className="relative overflow-hidden rounded-[28px] border border-ridge/70 bg-gradient-to-b from-[#1c1640] to-night-deep">
        <SynthSun className="absolute inset-0 opacity-50 md:opacity-90" sunClass="right-[4%] md:right-[8%]" />
        <div className="absolute inset-0 bg-gradient-to-r from-night/80 via-night/30 to-transparent" />
        <div className="relative z-10 flex min-h-[380px] flex-col justify-end p-6 md:p-10">
          <motion.h1
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, ease: [0.2, 0.8, 0.2, 1] }}
            className="max-w-2xl font-display text-4xl leading-[1.05] font-semibold [text-shadow:0_4px_30px_rgb(15_12_36/0.9)] md:text-6xl"
          >
            Every country leaves fingerprints.
          </motion.h1>
          <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.25, duration: 0.6 }} className="mt-4 max-w-xl text-lg text-paper/85 [text-shadow:0_2px_16px_rgb(15_12_36)]">
            Capture a place, let the AI point out every clue in it, then drill until you spot them without thinking.
          </motion.p>
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.4 }} className="mt-6 flex flex-wrap gap-3">
            <LinkButton to="/train" variant="sun" size="lg">
              <Crosshair size={18} /> Start a round
            </LinkButton>
            <LinkButton to="/capture" size="lg">
              <Camera size={18} /> Capture a location
            </LinkButton>
            <LinkButton to="/drill" size="lg" variant="ghost">
              <Layers size={18} /> Quick clue drill
            </LinkButton>
          </motion.div>
        </div>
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
        <Stat value={stats?.totals?.rounds ? Math.round(stats.totals.avgScore).toLocaleString() : "–"} label="Average score" accent="#ffb547" />
        <Stat value={stats?.totals?.rounds ? `${Math.round((stats.totals.countryHits / stats.totals.rounds) * 100)}%` : "–"} label="Right country" accent="#4de1d2" />
        <Stat value={`${stats?.cases?.analyzed ?? 0}/${stats?.cases?.total ?? 0}`} label="Case files analysed" accent="#ff5da2" />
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
