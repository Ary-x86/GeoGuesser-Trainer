import { useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import clsx from "clsx";
import { Camera, ChevronLeft, ChevronRight, Compass, Lightbulb, Shuffle, Target, ZoomIn } from "lucide-react";
import type { Analysis, Clue, ImageItem } from "../lib/types";
import { MetaBadge, byKind, META_EXPLAINER } from "./kind";
import { CATEGORY_COLORS, CategoryChip, StrengthMeter } from "./ui";
import { useConfig } from "../lib/config";
import { compassPoint, flagOf } from "../lib/geo";
import { audio } from "../lib/audio/engine";
import { positioned } from "../lib/positioned";

/** Map analysis frame index → stored image, surviving later reorders. */
export function frameImage(a: Analysis, images: ImageItem[], index: number) {
  const id = a.frameIds?.[index];
  return (id && images.find((i) => i.id === id)) || images[index];
}

export function FrameWithBoxes({ src, clues, active, onHover, className }: { src: string; clues: Clue[]; active?: string | null; onHover?: (id: string | null) => void; className?: string }) {
  return (
    <div className={clsx(positioned(className), "overflow-hidden rounded-xl bg-night-deep", className)}>
      <img src={src} alt="" className="block h-auto w-full" loading="lazy" />
      {clues
        .filter((c) => c.box)
        .map((c) => {
          const color = CATEGORY_COLORS[c.category];
          const on = active === c.id;
          return (
            <button
              key={c.id}
              type="button"
              onMouseEnter={() => onHover?.(c.id)}
              onMouseLeave={() => onHover?.(null)}
              onFocus={() => onHover?.(c.id)}
              aria-label={c.label}
              className="absolute cursor-help rounded-md transition-all duration-200"
              style={{
                left: `${c.box!.x * 100}%`,
                top: `${c.box!.y * 100}%`,
                width: `${c.box!.w * 100}%`,
                height: `${c.box!.h * 100}%`,
                border: `2px solid ${color}`,
                boxShadow: on ? `0 0 0 9999px rgb(9 17 29 / 0.55), 0 0 18px ${color}` : "none",
                opacity: active && !on ? 0.35 : 1,
                zIndex: on ? 5 : 1,
              }}
            >
              <span className="absolute -top-[1px] -left-[1px] max-w-[160px] truncate rounded-br-md px-1.5 py-0.5 text-left text-[10px] font-semibold text-night" style={{ background: color }}>
                {c.label}
              </span>
            </button>
          );
        })}
    </div>
  );
}

export function ClueRow({ clue, active, onHover, flagCodes = true }: { clue: Clue; active?: boolean; onHover?: (id: string | null) => void; flagCodes?: boolean }) {
  const { category } = useConfig();
  return (
    <div
      onMouseEnter={() => onHover?.(clue.id)}
      onMouseLeave={() => onHover?.(null)}
      className={clsx("rounded-xl border p-3.5 transition", active ? "border-ember/60 bg-dusk-2" : "border-ridge/60 bg-night-deep/40")}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <CategoryChip id={clue.category} label={category(clue.category)?.label} small />
          <span className="font-semibold">{clue.label}</span>
          {clue.kind === "meta" && <MetaBadge />}
        </div>
        <StrengthMeter strength={clue.strength} />
      </div>
      {clue.observation && <p className="mt-2 text-sm text-paper/90">{clue.observation}</p>}
      {clue.implication && (
        <p className="mt-1.5 flex gap-2 text-sm text-haze">
          <Lightbulb size={15} className="mt-0.5 shrink-0 text-ember" />
          <span>{clue.implication}</span>
        </p>
      )}
      {clue.zoom?.detail && (
        <p className="mt-1.5 flex gap-2 text-sm text-haze">
          <ZoomIn size={15} className="mt-0.5 shrink-0 text-tide" />
          <span>Close-up: {clue.zoom.detail}</span>
        </p>
      )}
      {flagCodes && (clue.pointsTo.length > 0 || clue.rulesOut.length > 0) && (
        <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-xs text-haze">
          {clue.pointsTo.length > 0 && (
            <span>
              Fits: <span className="text-paper">{clue.pointsTo.map((c) => `${flagOf(c)} ${c}`).join("  ")}</span>
            </span>
          )}
          {clue.rulesOut.length > 0 && (
            <span>
              Rules out: <span className="text-paper/70 line-through decoration-alarm/70">{clue.rulesOut.map((c) => `${flagOf(c)} ${c}`).join("  ")}</span>
            </span>
          )}
        </div>
      )}
    </div>
  );
}

/** The deduction, told as a sequence of cards: each card is one step from "anywhere" towards the answer. */
export function StoryCards({ analysis, images, compact }: { analysis: Analysis; images: ImageItem[]; compact?: boolean }) {
  const { hideMeta } = useConfig();
  const steps = analysis.deduction;
  const [i, setI] = useState(0);
  const [dir, setDir] = useState(1);
  const allClues = useMemo(() => new Map(analysis.images.flatMap((f) => f.clues.map((c) => [c.id, { clue: c, frame: f.index }] as const))), [analysis]);
  if (!steps.length) return <p className="text-haze">This analysis has no deduction steps.</p>;
  const step = steps[i];
  const prevCands = i > 0 ? steps[i - 1].candidates : [];
  const frameIdx = step.images[0] ?? allClues.get(step.clues[0])?.frame ?? 0;
  const img = frameImage(analysis, images, frameIdx);
  const stepClues = byKind(step.clues.map((id) => allClues.get(id)?.clue).filter(Boolean) as Clue[], hideMeta);
  const boxClues = stepClues.filter((c) => (allClues.get(c.id)?.frame ?? -1) === frameIdx);
  const go = (n: number) => {
    if (n < 0 || n >= steps.length) return;
    audio.play("card");
    setDir(n > i ? 1 : -1);
    setI(n);
  };
  const last = i === steps.length - 1;
  return (
    <div className="select-none">
      <div className="mb-3 flex items-center gap-1.5" role="tablist" aria-label="Deduction steps">
        {steps.map((s, n) => (
          <button
            key={n}
            role="tab"
            aria-selected={n === i}
            aria-label={`Step ${n + 1}: ${s.title}`}
            onClick={() => go(n)}
            className={clsx("h-1.5 flex-1 cursor-pointer rounded-full transition", n < i ? "bg-sun/60" : n === i ? "bg-sun" : "bg-ridge")}
          />
        ))}
      </div>
      <div className="relative overflow-hidden">
        <AnimatePresence mode="popLayout" custom={dir} initial={false}>
          <motion.article
            key={i}
            custom={dir}
            initial={{ opacity: 0, x: dir * 60, rotate: dir * 1.2 }}
            animate={{ opacity: 1, x: 0, rotate: 0 }}
            exit={{ opacity: 0, x: -dir * 60, rotate: -dir * 1.2 }}
            transition={{ type: "spring", damping: 26, stiffness: 260 }}
            className={clsx("grid gap-5 rounded-[var(--radius-card)] border border-ridge/70 bg-dusk p-4 md:p-5", !compact && "lg:grid-cols-[1.25fr_1fr]")}
          >
            <div>
              {img ? (
                <FrameWithBoxes src={img.url} clues={boxClues} />
              ) : (
                <div className="grid aspect-video place-items-center rounded-xl bg-night-deep text-haze">No frame</div>
              )}
              {img?.heading != null && (
                <p className="mt-2 flex items-center gap-1.5 text-xs text-haze">
                  <Compass size={13} /> Frame {frameIdx + 1} · facing {Math.round(img.heading)}° {compassPoint(img.heading)}
                </p>
              )}
            </div>
            <div className="flex flex-col">
              <div className="text-sm text-sun">
                Step {i + 1} of {steps.length}
              </div>
              <h3 className="mt-1 font-display text-xl leading-snug font-semibold">{step.title}</h3>
              <p className="mt-3 leading-relaxed text-paper/90">{step.reasoning}</p>
              {stepClues.length > 0 && (
                <div className="mt-4 flex flex-wrap gap-1.5">
                  {stepClues.map((c) => (
                    <span key={c.id} className="rounded-lg border border-ridge bg-night-deep/60 px-2 py-1 text-xs" style={{ color: CATEGORY_COLORS[c.category] }}>
                      {c.label}
                    </span>
                  ))}
                </div>
              )}
              {step.candidates.length > 0 && (
                <div className="mt-5">
                  <div className="mb-2 flex items-center gap-2 text-xs text-haze">
                    <Target size={13} /> Still in play ({step.candidates.length})
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {step.candidates.map((c) => (
                      <span key={c} className={clsx("rounded-full px-2.5 py-1 text-xs", last ? "bg-sun text-night font-semibold" : "bg-dusk-2 text-paper")}>
                        {c}
                      </span>
                    ))}
                    {prevCands
                      .filter((c) => !step.candidates.includes(c))
                      .map((c) => (
                        <span key={c} className="rounded-full px-2.5 py-1 text-xs text-haze/60 line-through decoration-alarm/60">
                          {c}
                        </span>
                      ))}
                  </div>
                </div>
              )}
              <div className="mt-auto pt-5">
                <div className="mb-1 flex justify-between text-xs text-haze">
                  <span>Confidence</span>
                  <span className="tabular">{Math.round(step.confidence * 100)}%</span>
                </div>
                <div className="h-1.5 overflow-hidden rounded-full bg-ridge">
                  <motion.div className="h-full bg-gradient-to-r from-ember to-sun" initial={{ width: 0 }} animate={{ width: `${step.confidence * 100}%` }} transition={{ duration: 0.7, delay: 0.15 }} />
                </div>
              </div>
            </div>
          </motion.article>
        </AnimatePresence>
      </div>
      <div className="mt-4 flex items-center justify-between">
        <button onClick={() => go(i - 1)} disabled={i === 0} className="inline-flex cursor-pointer items-center gap-1 rounded-lg px-3 py-2 text-sm text-haze hover:text-paper disabled:opacity-30">
          <ChevronLeft size={16} /> Previous
        </button>
        <span className="text-xs text-haze">Use ← → keys</span>
        <button onClick={() => go(i + 1)} disabled={last} className="inline-flex cursor-pointer items-center gap-1 rounded-lg px-3 py-2 text-sm text-paper hover:text-sun disabled:opacity-30">
          Next step <ChevronRight size={16} />
        </button>
      </div>
      <KeyNav onLeft={() => go(i - 1)} onRight={() => go(i + 1)} />
    </div>
  );
}

function KeyNav({ onLeft, onRight }: { onLeft: () => void; onRight: () => void }) {
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.closest("input,textarea,select")) return;
      if (e.key === "ArrowLeft") onLeft();
      if (e.key === "ArrowRight") onRight();
    };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, [onLeft, onRight]);
  return null;
}

/** Every frame with its labelled clues; hovering a clue highlights its box. */
export function FrameBreakdown({ analysis, images }: { analysis: Analysis; images: ImageItem[] }) {
  const [active, setActive] = useState<string | null>(null);
  const { hideMeta } = useConfig();
  return (
    <div className="space-y-10">
      {analysis.images.map((frame) => {
        const f = { ...frame, clues: byKind(frame.clues, hideMeta) };
        const img = frameImage(analysis, images, f.index);
        return (
          <section key={f.index} className="grid gap-5 lg:grid-cols-[1.2fr_1fr]">
            <div className="lg:sticky lg:top-6 lg:self-start">
              {img && <FrameWithBoxes src={img.url} clues={f.clues} active={active} onHover={setActive} />}
              <div className="mt-2 flex flex-wrap items-center gap-x-3 text-xs text-haze">
                <span>Frame {f.index + 1}</span>
                {img?.heading != null && (
                  <span>
                    facing {Math.round(img.heading)}° {compassPoint(img.heading)}
                  </span>
                )}
                {img?.note && <span className="text-paper/80">“{img.note}”</span>}
              </div>
            </div>
            <div>
              <h3 className="font-display text-lg font-semibold">{f.title}</h3>
              {f.description && <p className="mt-1 text-haze">{f.description}</p>}
              <div className="mt-4 space-y-2.5">
                {f.clues.length ? f.clues.map((c) => <ClueRow key={c.id} clue={c} active={active === c.id} onHover={setActive} />) : <p className="text-sm text-haze">No clues found in this frame.</p>}
              </div>
            </div>
          </section>
        );
      })}
    </div>
  );
}

export function AllCluesTable({ analysis }: { analysis: Analysis }) {
  const { category } = useConfig();
  const { hideMeta } = useConfig();
  const [cat, setCat] = useState<string>("all");
  const every = analysis.images.flatMap((f) => f.clues.map((c) => ({ ...c, frame: f.index })));
  const all = byKind(every, hideMeta);
  const hidden = every.length - all.length;
  const cats = [...new Set(all.map((c) => c.category))];
  const shown = all.filter((c) => cat === "all" || c.category === cat).sort((a, b) => ["decisive", "strong", "medium", "weak"].indexOf(a.strength) - ["decisive", "strong", "medium", "weak"].indexOf(b.strength));
  return (
    <div>
      <div className="mb-4 flex flex-wrap gap-2">
        <button onClick={() => setCat("all")} className={clsx("cursor-pointer rounded-full border px-3 py-1 text-sm", cat === "all" ? "border-paper text-paper" : "border-ridge text-haze")}>
          All {all.length}
        </button>
        {cats.map((c) => (
          <button key={c} onClick={() => setCat(c)} className={clsx("cursor-pointer rounded-full", cat === c ? "ring-2 ring-paper/60" : "")}>
            <CategoryChip id={c} label={`${category(c)?.label || c} ${all.filter((x) => x.category === c).length}`} />
          </button>
        ))}
      </div>
      {hidden > 0 && <p className="-mt-1 mb-4 text-xs text-haze">{hidden} coverage-meta clue{hidden > 1 ? "s are" : " is"} hidden (Settings → Learning).</p>}
      <div className="grid gap-2.5 md:grid-cols-2">
        {shown.map((c) => (
          <div key={c.id} className="relative">
            <span className="absolute top-3.5 right-3.5 text-[11px] text-haze">frame {c.frame + 1}</span>
            <ClueRow clue={c} />
          </div>
        ))}
      </div>
    </div>
  );
}

export function LookForList({ analysis }: { analysis: Analysis }) {
  const { category, hideMeta } = useConfig();
  const lookFor = byKind(analysis.lookFor, hideMeta);
  return (
    <div className="space-y-6">
      {lookFor.length > 0 && (
        <div>
          <h3 className="mb-3 font-display text-lg font-semibold">Not visible here, but worth checking next time</h3>
          <ul className="grid gap-2 md:grid-cols-2">
            {lookFor.map((l, i) => (
              <li key={i} className="rounded-xl border border-ridge/60 bg-night-deep/40 p-3.5 text-sm">
                <CategoryChip id={l.category} label={category(l.category)?.label} small />
                {l.kind === "meta" && <MetaBadge className="ml-1.5" />}
                <p className="mt-2 text-paper/90">{l.tip}</p>
              </li>
            ))}
          </ul>
        </div>
      )}
      {analysis.confusions.length > 0 && (
        <div>
          <h3 className="mb-3 flex items-center gap-2 font-display text-lg font-semibold">
            <Shuffle size={18} className="text-tide" /> Easily confused with
          </h3>
          <div className="grid gap-2 md:grid-cols-2">
            {analysis.confusions.map((c, i) => (
              <div key={i} className="rounded-xl border border-ridge/60 bg-night-deep/40 p-3.5">
                <div className="font-semibold">
                  {flagOf(c.code)} {c.country}
                </div>
                <p className="mt-1 text-sm text-haze">{c.howToTell}</p>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

/** Shortcuts that only work because of how Google filmed the place. Kept apart from the real-world story. */
export function MetaShortcuts({ analysis, images }: { analysis: Analysis; images: ImageItem[] }) {
  const { hideMeta } = useConfig();
  const list = analysis.metaShortcuts || [];
  if (hideMeta || !list.length) return null;
  return (
    <section className="mt-8 rounded-[var(--radius-card)] border border-twilight/40 bg-twilight/[0.07] p-5">
      <h3 className="flex items-center gap-2 font-display text-lg">
        <Camera size={18} className="text-[#b9b0f2]" /> Coverage-meta shortcuts
      </h3>
      <p className="mt-1 max-w-3xl text-sm text-haze">{META_EXPLAINER}</p>
      <ul className="mt-4 space-y-3">
        {list.map((m, i) => (
          <li key={i} className="rounded-xl bg-night-deep/50 p-3.5">
            <div className="font-medium">{m.title}</div>
            <p className="mt-1 text-[15px] text-paper/90">{m.reasoning}</p>
            {m.images.length > 0 && <p className="mt-1 text-xs text-haze">Frame {m.images.map((n) => n + 1).join(", ")}</p>}
          </li>
        ))}
      </ul>
      {images.length === 0 && null}
    </section>
  );
}
