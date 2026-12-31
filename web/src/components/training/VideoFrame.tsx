import type { TrainingDto } from "../../lib/types";

export const clock = (t: number) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, "0")}`;
export const watchUrl = (id: string, t = 0) => `https://www.youtube.com/watch?v=${id}${t ? `&t=${Math.floor(t)}s` : ""}`;

/** The YouTube player. With a start it plays right away, because someone just pressed a play button. */
export function VideoFrame({ video, start, end }: { video: TrainingDto["video"]; start?: number; end?: number }) {
  const q = new URLSearchParams({ rel: "0" });
  if (start != null) {
    q.set("start", String(Math.floor(start)));
    q.set("autoplay", "1");
  }
  if (end != null) q.set("end", String(Math.ceil(end)));
  return (
    <iframe
      key={q.toString()}
      src={`https://www.youtube-nocookie.com/embed/${video.id}?${q}`}
      title={`${video.title}, by ${video.channel}`}
      className="aspect-video w-full rounded-[var(--radius-card)] border border-ridge/60 bg-night-deep"
      allow="accelerometer; autoplay; encrypted-media; gyroscope; picture-in-picture; fullscreen"
      referrerPolicy="strict-origin-when-cross-origin"
      allowFullScreen
    />
  );
}
