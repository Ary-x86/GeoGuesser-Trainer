import { useEffect, useRef } from "react";
import clsx from "clsx";
import type { TrainingStep } from "../../lib/types";
import { MiniPost } from "../MiniPost";
import { MiniPole } from "../MiniPole";

/** Every stop of the training beside a road, in the order of the video. Seen ones light up. */
export function RoadStrip({ training, steps, current, seen, onPick }: { training: string; steps: TrainingStep[]; current?: string; seen?: Set<string>; onPick: (id: string) => void }) {
  const box = useRef<HTMLDivElement>(null);
  const poles = training === "poles";
  // Keep the current stop in view without moving the page itself.
  useEffect(() => {
    const el = box.current;
    const btn = el?.querySelector<HTMLElement>('[aria-current="step"]');
    if (el && btn) el.scrollTo({ left: btn.offsetLeft + btn.offsetParent!.getBoundingClientRect().left - el.firstElementChild!.getBoundingClientRect().left - el.clientWidth / 2 + btn.clientWidth / 2, behavior: "smooth" });
  }, [current]);
  return (
    <nav aria-label="Stops in the order of the video" className="overflow-hidden rounded-[var(--radius-card)] border border-ridge/60 bg-night-deep">
      <div ref={box} className="relative overflow-x-auto">
        <div className="relative w-max min-w-full">
          <ol className="flex justify-between px-3 pt-4">
            {steps.map((s, i) => {
              const here = s.id === current;
              const lit = !seen || here || seen.has(s.id);
              return (
                <li key={s.id} className="relative flex flex-1 justify-center">
                  {/* Every pole has its crossarm at the same height, so the wire can run on. */}
                  {poles && i < steps.length - 1 && (
                    <svg viewBox="0 0 100 10" preserveAspectRatio="none" className="pointer-events-none absolute top-[9px] left-1/2 h-[9px] w-full" aria-hidden>
                      <path d="M0 1Q50 14 100 1" fill="none" stroke="#7f8fa8" strokeOpacity="0.55" strokeWidth="1" vectorEffect="non-scaling-stroke" />
                    </svg>
                  )}
                  <button
                    type="button"
                    onClick={() => onPick(s.id)}
                    aria-current={here ? "step" : undefined}
                    aria-label={s.title}
                    title={s.title}
                    className="group relative flex cursor-pointer flex-col items-center px-0.5"
                  >
                    {here && <span className="pointer-events-none absolute inset-x-[-14px] top-0 bottom-0 bg-[radial-gradient(closest-side,rgb(242_165_65/0.38),transparent)]" aria-hidden />}
                    {poles ? (
                      <MiniPole id={s.id} className={clsx("relative h-[72px] w-[32px] transition duration-300 group-hover:opacity-100", lit ? "opacity-100" : "opacity-35")} />
                    ) : (
                      <MiniPost id={s.id} className={clsx("relative h-[72px] w-[26px] transition duration-300 group-hover:opacity-100", lit ? "opacity-100" : "opacity-30", here && "scale-y-110 origin-bottom")} />
                    )}
                  </button>
                  {s.chapter && (
                    <button type="button" onClick={() => onPick(s.id)} className="absolute top-[calc(100%+24px)] left-1/2 -translate-x-3 cursor-pointer text-[13px] whitespace-nowrap text-haze hover:text-paper hover:underline">
                      {s.chapter}
                    </button>
                  )}
                </li>
              );
            })}
          </ol>
          <div className="relative h-5 border-t-2 border-paper/70 bg-[#1a2433]" aria-hidden>
            <div className="absolute inset-x-0 top-2 h-[3px] bg-[repeating-linear-gradient(90deg,rgb(239_231_216/0.55)_0_22px,transparent_22px_46px)]" />
          </div>
          {steps.some((s) => s.chapter) && <div className="h-7" aria-hidden />}
        </div>
      </div>
    </nav>
  );
}
