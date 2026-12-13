import clsx from "clsx";

/** The synthwave sun over a scrolling perspective grid: the one decorative flourish in the app. */
export function SynthSun({ className, animated = true, sunClass = "inset-x-0 mx-auto" }: { className?: string; animated?: boolean; sunClass?: string }) {
  return (
    <div className={clsx("pointer-events-none overflow-hidden", className ?? "relative")} aria-hidden>
      <svg viewBox="0 0 400 220" className={clsx("absolute top-0 h-[62%] w-auto", sunClass)} preserveAspectRatio="xMidYMax meet">
        <defs>
          <linearGradient id="sun-g" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#ffd36b" />
            <stop offset="0.55" stopColor="#ff8a5e" />
            <stop offset="1" stopColor="#ff5da2" />
          </linearGradient>
          <mask id="sun-m">
            <rect width="400" height="220" fill="white" />
            {[0, 1, 2, 3, 4, 5, 6].map((i) => (
              <rect key={i} x="0" y={128 + i * 13} width="400" height={2 + i * 1.6} fill="black" />
            ))}
          </mask>
          <radialGradient id="sun-glow">
            <stop offset="0" stopColor="#ff5da2" stopOpacity="0.45" />
            <stop offset="1" stopColor="#ff5da2" stopOpacity="0" />
          </radialGradient>
        </defs>
        <circle cx="200" cy="150" r="150" fill="url(#sun-glow)" />
        <circle cx="200" cy="140" r="92" fill="url(#sun-g)" mask="url(#sun-m)" />
      </svg>
      <div className="absolute inset-x-0 bottom-0 h-[42%] [perspective:320px]">
        <div
          className={clsx("absolute inset-x-[-50%] top-0 h-[200%] origin-top [transform:rotateX(62deg)]", animated && "motion-safe:animate-[grid_3.2s_linear_infinite]")}
          style={{
            backgroundImage:
              "linear-gradient(to right, rgb(77 225 210 / 0.55) 1px, transparent 1px), linear-gradient(to bottom, rgb(255 93 162 / 0.55) 1px, transparent 1px)",
            backgroundSize: "46px 46px",
            maskImage: "linear-gradient(to bottom, black 0%, black 40%, transparent 85%)",
          }}
        />
        <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-tide to-transparent" />
      </div>
      <style>{`@keyframes grid { from { background-position: 0 0; } to { background-position: 0 46px; } }`}</style>
    </div>
  );
}
