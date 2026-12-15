import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { audio, STATIONS, type Sfx, type Station } from "./engine";
import { api } from "../api";

interface AudioState {
  musicOn: boolean;
  musicVolume: number;
  sfxOn: boolean;
  sfxVolume: number;
  stationId: string;
}

interface AudioCtx extends AudioState {
  /** What the player shows: the soundtrack files when installed, otherwise the generated stations. */
  stations: Station[];
  station: Station;
  /** "Music by Karl Casey @ White Bat Audio" when the soundtrack is installed */
  credit: string | null;
  creditLink: string | null;
  usingFiles: boolean;
  toggleMusic: () => void;
  nextStation: () => void;
  setStation: (id: string) => void;
  setMusicVolume: (v: number) => void;
  setSfxVolume: (v: number) => void;
  toggleSfx: () => void;
  play: (s: Sfx) => void;
}

const Ctx = createContext<AudioCtx | null>(null);
const KEY = "gt-audio";

export function AudioProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AudioState>(() => {
    const base: AudioState = { musicOn: false, musicVolume: 0.45, sfxOn: true, sfxVolume: 0.6, stationId: STATIONS[0].id };
    try {
      // Music never auto-starts: browsers block it, and it should be the player's choice.
      return { ...base, ...JSON.parse(localStorage.getItem(KEY) || "{}"), musicOn: false };
    } catch {
      return base;
    }
  });
  const [fileStations, setFileStations] = useState<Station[]>([]);
  const [credit, setCredit] = useState<{ text: string | null; link: string | null }>({ text: null, link: null });
  const [fileFailed, setFileFailed] = useState(false);

  useEffect(() => {
    api
      .music()
      .then((r) => {
        setCredit({ text: r.credit, link: r.link });
        setFileStations(
          r.tracks.map((t) => ({ id: `file:${t.url}`, name: t.name, mood: t.artist ? `${t.artist}` : "Your track", bpm: 0, chords: [], bass: [], fourOnFloor: false, url: t.url })),
        );
      })
      .catch(() => {});
  }, []);

  // The real soundtrack replaces the generated stations in the player. The generator stays as a silent
  // fallback for when no tracks are installed or a file cannot be played.
  const usingFiles = fileStations.length > 0 && !fileFailed;
  const stations = useMemo(() => (usingFiles ? fileStations : STATIONS), [usingFiles, fileStations]);
  const station = stations.find((s) => s.id === state.stationId) || stations[0];

  useEffect(() => {
    localStorage.setItem(KEY, JSON.stringify(state));
    audio.sfxEnabled = state.sfxOn;
    audio.setSfxVolume(state.sfxVolume);
    audio.setMusicVolume(state.musicVolume);
  }, [state]);

  // Playlist behaviour for files: when a track ends, the next one starts.
  const playFrom = useCallback(
    (st: Station) => {
      if (!st.url) return audio.start(st);
      audio.start(st, {
        onEnded: () => {
          const i = stations.findIndex((x) => x.id === st.id);
          const next = stations[(i + 1) % stations.length];
          setState((s) => ({ ...s, stationId: next.id }));
          playFrom(next);
        },
        onError: () => {
          setFileFailed(true);
          audio.start(STATIONS[0]);
        },
      });
    },
    [stations],
  );

  const toggleMusic = useCallback(() => {
    setState((s) => {
      if (s.musicOn) audio.stop();
      else playFrom(stations.find((x) => x.id === s.stationId) || stations[0]);
      return { ...s, musicOn: !s.musicOn };
    });
  }, [stations, playFrom]);

  const setStation = useCallback(
    (id: string) => {
      setState((s) => {
        const st = stations.find((x) => x.id === id) || stations[0];
        if (s.musicOn) playFrom(st);
        return { ...s, stationId: st.id };
      });
    },
    [stations, playFrom],
  );

  const nextStation = useCallback(() => {
    const i = stations.findIndex((s) => s.id === state.stationId);
    setStation(stations[(i + 1) % stations.length].id);
  }, [stations, state.stationId, setStation]);

  const value: AudioCtx = {
    ...state,
    stations,
    station,
    credit: usingFiles ? credit.text : null,
    creditLink: usingFiles ? credit.link : null,
    usingFiles,
    toggleMusic,
    nextStation,
    setStation,
    setMusicVolume: (v) => setState((s) => ({ ...s, musicVolume: v })),
    setSfxVolume: (v) => setState((s) => ({ ...s, sfxVolume: v })),
    toggleSfx: () => setState((s) => ({ ...s, sfxOn: !s.sfxOn })),
    play: (s) => audio.play(s),
  };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAudio() {
  const c = useContext(Ctx);
  if (!c) throw new Error("useAudio outside AudioProvider");
  return c;
}
