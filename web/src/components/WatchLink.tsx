import { CirclePlay } from "lucide-react";
import type { TipSource } from "../lib/types";

const clock = (t: number) => {
  const s = Math.max(0, Math.round(t));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  return `${h ? `${h}:${String(m).padStart(2, "0")}` : m}:${String(s % 60).padStart(2, "0")}`;
};

/** Opens the YouTube video at the second where this tip is explained. */
export function WatchLink({ source, className = "" }: { source?: TipSource; className?: string }) {
  if (!source) return null;
  const from = [source.channel, source.title].filter(Boolean).join(": ");
  return (
    <a
      href={`https://www.youtube.com/watch?v=${source.video}&t=${Math.max(0, Math.floor(source.t) - 2)}s`}
      target="_blank"
      rel="noreferrer"
      title={from || undefined}
      className={`inline-flex items-center gap-1 align-middle text-xs text-tide hover:underline ${className}`}
    >
      <CirclePlay size={13} aria-hidden /> Watch at {clock(source.t)}
    </a>
  );
}
