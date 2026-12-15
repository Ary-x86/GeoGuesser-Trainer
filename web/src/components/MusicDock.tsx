import { Music2, Pause, Play, SkipForward, Volume2, VolumeX } from "lucide-react";
import clsx from "clsx";
import { useAudio } from "../lib/audio/AudioProvider";

export function MusicDock({ compact }: { compact?: boolean }) {
  const a = useAudio();
  return (
    <div className={clsx("rounded-2xl border border-ridge/70 bg-night-deep/60 p-3", compact && "p-2")}>
      <div className="flex items-center gap-2.5">
        <button
          onClick={a.toggleMusic}
          aria-label={a.musicOn ? "Pause music" : "Play music"}
          className={clsx(
            "grid size-9 shrink-0 cursor-pointer place-items-center rounded-full transition",
            a.musicOn ? "bg-sun text-night shadow-[0_0_24px_-6px_rgb(242_165_65/0.8)]" : "bg-dusk-2 text-paper hover:bg-ridge",
          )}
        >
          {a.musicOn ? <Pause size={16} /> : <Play size={16} className="translate-x-px" />}
        </button>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5 truncate text-sm font-medium">
            <Music2 size={13} className="shrink-0 text-ember" />
            <span className="truncate">{a.station.name}</span>
          </div>
          <div className="truncate text-[11px] text-haze">{a.usingFiles ? a.station.mood || "Karl Casey" : a.musicOn ? a.station.mood : "Synthwave, generated live"}</div>
        </div>
        <button onClick={a.nextStation} aria-label={a.usingFiles ? "Next track" : "Next station"} className="cursor-pointer rounded-lg p-1.5 text-haze hover:bg-dusk-2 hover:text-paper">
          <SkipForward size={15} />
        </button>
      </div>
      {!compact && (
        <div className="mt-3 space-y-2">
          <label className="flex items-center gap-2 text-[11px] text-haze">
            <span className="w-9">Music</span>
            <input type="range" min={0} max={1} step={0.01} value={a.musicVolume} onChange={(e) => a.setMusicVolume(+e.target.value)} className="h-1 flex-1 accent-sun" aria-label="Music volume" />
          </label>
          <label className="flex items-center gap-2 text-[11px] text-haze">
            <button onClick={a.toggleSfx} className="w-9 cursor-pointer text-left hover:text-paper" aria-label={a.sfxOn ? "Mute sound effects" : "Unmute sound effects"}>
              {a.sfxOn ? <Volume2 size={14} /> : <VolumeX size={14} />}
            </button>
            <input type="range" min={0} max={1} step={0.01} value={a.sfxVolume} disabled={!a.sfxOn} onChange={(e) => a.setSfxVolume(+e.target.value)} className="h-1 flex-1 accent-tide" aria-label="Effects volume" />
          </label>
          {a.credit && (
            <p className="text-[10.5px] leading-snug text-haze/80">
              {a.creditLink ? (
                <a href={a.creditLink} target="_blank" rel="noreferrer" className="hover:text-paper hover:underline">
                  {a.credit}
                </a>
              ) : (
                a.credit
              )}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
