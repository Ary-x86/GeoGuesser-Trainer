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
  stations: Station[];
  station: Station;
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

  useEffect(() => {
    api
      .music()
      .then((r) =>
        setFileStations(r.tracks.map((t) => ({ id: `file:${t.url}`, name: t.name, mood: "Your track", bpm: 0, chords: [], bass: [], fourOnFloor: false, url: t.url }))),
      )
      .catch(() => {});
  }, []);

  const stations = useMemo(() => [...STATIONS, ...fileStations], [fileStations]);
  const station = stations.find((s) => s.id === state.stationId) || STATIONS[0];

  useEffect(() => {
    localStorage.setItem(KEY, JSON.stringify(state));
    audio.sfxEnabled = state.sfxOn;
    audio.setSfxVolume(state.sfxVolume);
    audio.setMusicVolume(state.musicVolume);
  }, [state]);

  const toggleMusic = useCallback(() => {
    setState((s) => {
      if (s.musicOn) audio.stop();
      else audio.start(stations.find((x) => x.id === s.stationId) || STATIONS[0]);
      return { ...s, musicOn: !s.musicOn };
    });
  }, [stations]);

  const setStation = useCallback(
    (id: string) => {
      setState((s) => {
        const st = stations.find((x) => x.id === id) || STATIONS[0];
        if (s.musicOn) audio.start(st);
        return { ...s, stationId: st.id };
      });
    },
    [stations],
  );

  const nextStation = useCallback(() => {
    const i = stations.findIndex((s) => s.id === state.stationId);
    setStation(stations[(i + 1) % stations.length].id);
  }, [stations, state.stationId, setStation]);

  const value: AudioCtx = {
    ...state,
    stations,
    station,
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
