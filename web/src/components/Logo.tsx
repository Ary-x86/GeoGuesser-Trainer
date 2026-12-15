import clsx from "clsx";

/** Globe with a dropped pin: "find where this is". Same drawing as /favicon.svg, without the tile. */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="6 2 52 56" className={clsx("shrink-0", className)} aria-hidden>
      <g fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round">
        <circle cx="28" cy="37" r="19" />
        <ellipse cx="28" cy="37" rx="7.5" ry="19" />
        <path d="M9.6 32h36.8M10.3 44h35.4" strokeOpacity=".5" />
      </g>
      <path
        d="M44 35c-1.2-3.6-9-9.6-9-16.2a9 9 0 0 1 18 0c0 6.6-7.8 12.6-9 16.2z"
        fill="var(--color-sun)"
        stroke="var(--color-night)"
        strokeWidth="2.6"
        paintOrder="stroke"
      />
      <circle cx="44" cy="18.6" r="3.3" fill="var(--color-night)" />
    </svg>
  );
}

export function Wordmark({ sub = true }: { sub?: boolean }) {
  return (
    <span className="flex items-center gap-2.5">
      <LogoMark className="size-9 text-paper" />
      <span className="leading-none">
        <span className="block font-display text-[18px] font-bold tracking-tight [font-stretch:120%]">GeoTrainer</span>
        {sub && <span className="font-label mt-1 block text-[11.5px] text-haze">GeoGuessr training</span>}
      </span>
    </span>
  );
}
