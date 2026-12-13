import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import clsx from "clsx";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { compassPoint } from "../lib/geo";
import { positioned } from "../lib/positioned";

/** Photo rounds: browse a case's frames like a slideshow (works without any Google key). */
export function PhotoViewer({ images, className }: { images: { id: string; url: string; heading: number | null }[]; className?: string }) {
  const [i, setI] = useState(0);
  useEffect(() => {
    setI(0);
  }, [images]);
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.closest("input,textarea")) return;
      if (e.key === "ArrowLeft") setI((x) => Math.max(0, x - 1));
      if (e.key === "ArrowRight") setI((x) => Math.min(images.length - 1, x + 1));
    };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, [images.length]);
  const im = images[i];
  if (!im) return <div className={clsx("grid place-items-center text-haze", className)}>No frames in this case.</div>;
  return (
    <div className={clsx(positioned(className), "bg-black", className)}>
      <AnimatePresence mode="wait">
        <motion.img key={im.id} src={im.url} alt={`Frame ${i + 1}`} className="absolute inset-0 size-full object-contain" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }} />
      </AnimatePresence>
      {im.heading != null && (
        <div className="absolute top-16 left-1/2 -translate-x-1/2 rounded-full border border-ridge/70 bg-night/80 px-3 py-1 text-sm backdrop-blur">
          <span className="tabular font-mono text-ember">{Math.round(im.heading)}°</span> <span className="text-haze">{compassPoint(im.heading)}</span>
        </div>
      )}
      {images.length > 1 && (
        <>
          <button onClick={() => setI((x) => Math.max(0, x - 1))} disabled={i === 0} aria-label="Previous frame" className="absolute top-1/2 left-3 -translate-y-1/2 cursor-pointer rounded-full bg-night/70 p-2.5 backdrop-blur disabled:opacity-30">
            <ChevronLeft />
          </button>
          <button onClick={() => setI((x) => Math.min(images.length - 1, x + 1))} disabled={i === images.length - 1} aria-label="Next frame" className="absolute top-1/2 right-3 -translate-y-1/2 cursor-pointer rounded-full bg-night/70 p-2.5 backdrop-blur disabled:opacity-30">
            <ChevronRight />
          </button>
          <div className="absolute bottom-4 left-4 flex max-w-[45vw] gap-1.5 overflow-x-auto rounded-xl bg-night/70 p-1.5 backdrop-blur">
            {images.map((x, n) => (
              <button key={x.id} onClick={() => setI(n)} aria-label={`Frame ${n + 1}`} className={clsx("size-12 shrink-0 cursor-pointer overflow-hidden rounded-lg border-2", n === i ? "border-sun" : "border-transparent opacity-60 hover:opacity-100")}>
                <img src={x.url} alt="" className="size-full object-cover" />
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
