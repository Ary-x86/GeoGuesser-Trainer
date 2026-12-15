/**
 * All sound in GeoTrainer is synthesised live with the Web Audio API: UI effects and a
 * procedural synthwave soundtrack. Nothing is sampled, so there is nothing to license.
 * Extra tracks dropped into data/music/ play as additional stations.
 */

type Sfx =
  | "click" | "pin" | "submit" | "reveal" | "tick" | "great" | "good" | "poor"
  | "success" | "error" | "card" | "start" | "correct" | "wrong" | "shutter";

export interface Station {
  id: string;
  name: string;
  mood: string;
  bpm: number;
  chords: number[][]; // pad voicings (MIDI)
  bass: number[]; // bass root per chord (MIDI)
  swing?: number;
  fourOnFloor: boolean;
  url?: string; // file-based station
}

export const STATIONS: Station[] = [
  {
    id: "night-drive",
    name: "Night Drive",
    mood: "A minor · 96 bpm",
    bpm: 96,
    chords: [[57, 60, 64], [57, 60, 65], [55, 60, 64], [55, 59, 62]],
    bass: [45, 41, 48, 43],
    fourOnFloor: true,
  },
  {
    id: "neon-coast",
    name: "Neon Coast",
    mood: "F minor · 88 bpm",
    bpm: 88,
    chords: [[53, 56, 60], [53, 56, 61], [51, 56, 60], [51, 55, 58]],
    bass: [41, 37, 44, 39],
    fourOnFloor: false,
  },
  {
    id: "grid-runner",
    name: "Grid Runner",
    mood: "D minor · 116 bpm",
    bpm: 116,
    chords: [[57, 62, 65], [58, 62, 65], [57, 60, 65], [55, 60, 64]],
    bass: [38, 46, 41, 48],
    fourOnFloor: true,
  },
  {
    id: "low-orbit",
    name: "Low Orbit",
    mood: "E minor · 76 bpm, ambient",
    bpm: 76,
    chords: [[55, 59, 64], [55, 60, 64], [55, 59, 62], [54, 57, 62]],
    bass: [40, 48, 43, 50],
    fourOnFloor: false,
  },
];

const mtof = (m: number) => 440 * Math.pow(2, (m - 69) / 12);

function mulberry32(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

type Section = "intro" | "verse" | "chorus" | "break";
const FORM: Section[] = ["intro", "verse", "chorus", "verse", "chorus", "break", "chorus"];

export class AudioEngine {
  ctx: AudioContext | null = null;
  private master!: GainNode;
  private musicBus!: GainNode;
  private sfxBus!: GainNode;
  private padBus!: GainNode;
  private reverb!: ConvolverNode;
  private reverbSend!: GainNode;
  private delay!: DelayNode;
  private delayFb!: GainNode;
  private delaySend!: GainNode;
  private noise!: AudioBuffer;

  private timer: number | null = null;
  private step = 0;
  private nextTime = 0;
  private station: Station = STATIONS[0];
  private rand = mulberry32(7);
  private melody: (number | null)[] = [];
  private fileEl: HTMLAudioElement | null = null;
  private fileSrc: MediaElementAudioSourceNode | null = null;
  playing = false;

  musicVolume = 0.5;
  sfxVolume = 0.6;
  sfxEnabled = true;

  /** Must run inside a user gesture the first time (browser autoplay rules). */
  unlock() {
    if (!this.ctx) this.build();
    if (this.ctx!.state === "suspended") void this.ctx!.resume();
    return this.ctx!;
  }

  private build() {
    const ctx = new AudioContext({ latencyHint: "interactive" });
    this.ctx = ctx;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14;
    comp.ratio.value = 3;
    comp.attack.value = 0.01;
    comp.release.value = 0.2;
    this.master = ctx.createGain();
    this.master.gain.value = 0.9;
    this.master.connect(comp).connect(ctx.destination);

    this.musicBus = ctx.createGain();
    this.musicBus.gain.value = this.musicVolume * 0.55;
    this.musicBus.connect(this.master);
    this.sfxBus = ctx.createGain();
    this.sfxBus.gain.value = this.sfxVolume;
    this.sfxBus.connect(this.master);
    this.padBus = ctx.createGain();
    this.padBus.connect(this.musicBus);

    // Reverb from a synthetic impulse response.
    this.reverb = ctx.createConvolver();
    const len = ctx.sampleRate * 2.8;
    const ir = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = ir.getChannelData(ch);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.6);
    }
    this.reverb.buffer = ir;
    this.reverbSend = ctx.createGain();
    this.reverbSend.gain.value = 0.35;
    this.reverbSend.connect(this.reverb).connect(this.musicBus);

    this.delay = ctx.createDelay(2);
    this.delayFb = ctx.createGain();
    this.delayFb.gain.value = 0.32;
    const delayTone = ctx.createBiquadFilter();
    delayTone.type = "lowpass";
    delayTone.frequency.value = 2600;
    this.delaySend = ctx.createGain();
    this.delaySend.gain.value = 0.3;
    this.delaySend.connect(this.delay);
    this.delay.connect(delayTone).connect(this.delayFb).connect(this.delay);
    delayTone.connect(this.musicBus);
    delayTone.connect(this.reverbSend);

    this.noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const nd = this.noise.getChannelData(0);
    for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
  }

  setMusicVolume(v: number) {
    this.musicVolume = v;
    if (this.ctx) this.musicBus.gain.setTargetAtTime(v * 0.55, this.ctx.currentTime, 0.05);
    if (this.fileEl) this.fileEl.volume = 1;
  }
  setSfxVolume(v: number) {
    this.sfxVolume = v;
    if (this.ctx) this.sfxBus.gain.setTargetAtTime(v, this.ctx.currentTime, 0.05);
  }

  // ---------------------------------------------------------------- music
  start(station: Station, opts: { onEnded?: () => void; onError?: () => void } = {}) {
    const ctx = this.unlock();
    this.stop();
    this.station = station;
    this.playing = true;
    if (station.url) {
      const el = new Audio(station.url);
      el.crossOrigin = "anonymous";
      el.loop = !opts.onEnded;
      if (opts.onEnded) el.onended = opts.onEnded;
      if (opts.onError) el.onerror = opts.onError;
      // The generator may have faded the shared bus down; bring it back for the file.
      this.musicBus.gain.cancelScheduledValues(ctx.currentTime);
      this.musicBus.gain.setTargetAtTime(Math.max(0.001, this.musicVolume * 0.9), ctx.currentTime, 0.2);
      this.fileEl = el;
      this.fileSrc = ctx.createMediaElementSource(el);
      this.fileSrc.connect(this.musicBus);
      void el.play();
      return;
    }
    this.rand = mulberry32(station.bpm * 31 + station.chords.length);
    this.melody = this.makeMelody();
    this.step = 0;
    this.nextTime = ctx.currentTime + 0.08;
    this.musicBus.gain.cancelScheduledValues(ctx.currentTime);
    this.musicBus.gain.setValueAtTime(0.0001, ctx.currentTime);
    this.musicBus.gain.exponentialRampToValueAtTime(Math.max(0.001, this.musicVolume * 0.55), ctx.currentTime + 2.5);
    this.delay.delayTime.value = (60 / station.bpm) * 0.75; // dotted eighth
    this.timer = window.setInterval(() => this.schedule(), 25);
  }

  stop() {
    this.playing = false;
    if (this.timer != null) window.clearInterval(this.timer);
    this.timer = null;
    if (this.fileEl) {
      this.fileEl.onended = null;
      this.fileEl.onerror = null;
      this.fileEl.pause();
      this.fileSrc?.disconnect();
      this.fileEl = null;
      this.fileSrc = null;
    }
  }

  private makeMelody() {
    // 4 bars × 8 eighth-notes, built from chord tones with a little passing motion.
    const out: (number | null)[] = [];
    for (let bar = 0; bar < 4; bar++) {
      const chord = this.station.chords[bar];
      for (let e = 0; e < 8; e++) {
        const r = this.rand();
        if (r < 0.38) out.push(null);
        else {
          const tone = chord[Math.floor(this.rand() * chord.length)] + 12;
          out.push(this.rand() < 0.15 ? tone + 2 : tone);
        }
      }
    }
    return out;
  }

  private schedule() {
    const ctx = this.ctx!;
    const sixteenth = 60 / this.station.bpm / 4;
    while (this.nextTime < ctx.currentTime + 0.14) {
      this.playStep(this.step, this.nextTime, sixteenth);
      this.nextTime += sixteenth;
      this.step++;
    }
  }

  private playStep(step: number, t: number, s16: number) {
    const st = this.station;
    const barTotal = Math.floor(step / 16);
    const inBar = step % 16;
    const sectionIdx = Math.floor(barTotal / 8) % FORM.length;
    const section = FORM[sectionIdx];
    const chordIdx = barTotal % 4;
    const chord = st.chords[chordIdx];
    const root = st.bass[chordIdx];
    const ambient = st.id === "low-orbit";
    if (inBar === 0 && barTotal % 32 === 0 && barTotal > 0) this.melody = this.makeMelody();

    // Pad: one chord per bar.
    if (inBar === 0) this.pad(t, chord, s16 * 16, section === "intro" || section === "break" ? 0.13 : 0.1);

    const drums = section !== "intro" && !(ambient && section === "break");
    if (drums) {
      const kickHit = st.fourOnFloor ? inBar % 4 === 0 : inBar === 0 || inBar === 8 || (inBar === 10 && barTotal % 2 === 1);
      if (kickHit && !(ambient && section === "verse")) this.kick(t);
      if ((inBar === 4 || inBar === 12) && section !== "verse") this.snare(t);
      if ((inBar === 4 || inBar === 12) && section === "verse" && !ambient) this.snare(t, 0.55);
      if (inBar % 2 === 0) this.hat(t, inBar % 4 === 2 ? 0.07 : 0.035, inBar % 4 === 2 ? 0.09 : 0.04);
    }

    // Bass: driving eighths outside the intro.
    if (section !== "intro" && inBar % 2 === 0) {
      const note = inBar === 14 && barTotal % 2 ? root + 12 : root;
      this.bass(t, note, s16 * 1.8, ambient ? 0.16 : 0.22);
    }

    // Arpeggio in chorus/break.
    if ((section === "chorus" || section === "break" || (section === "intro" && barTotal % 8 >= 4)) && !(ambient && section === "chorus" && inBar % 2)) {
      const pattern = [0, 1, 2, 1, 2, 0, 1, 2];
      const n = chord[pattern[inBar % 8]] + (inBar >= 8 ? 24 : 12);
      this.arp(t, n, s16 * 0.9, section === "intro" ? 0.045 : 0.06);
    }

    // Lead melody in choruses.
    if (section === "chorus" && inBar % 2 === 0) {
      const n = this.melody[(barTotal % 4) * 8 + inBar / 2];
      if (n != null) this.lead(t, n, s16 * 2.6);
    }
  }

  private env(g: GainNode, t: number, peak: number, a: number, d: number, sustain: number, rel: number, end: number) {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + a);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0001, peak * sustain), t + a + d);
    g.gain.setValueAtTime(Math.max(0.0001, peak * sustain), end);
    g.gain.exponentialRampToValueAtTime(0.0001, end + rel);
  }

  private kick(t: number) {
    const ctx = this.ctx!;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.frequency.setValueAtTime(150, t);
    o.frequency.exponentialRampToValueAtTime(42, t + 0.12);
    g.gain.setValueAtTime(0.9, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.38);
    o.connect(g).connect(this.musicBus);
    o.start(t);
    o.stop(t + 0.4);
    // Sidechain-style pump on the pad.
    this.padBus.gain.cancelScheduledValues(t);
    this.padBus.gain.setValueAtTime(0.35, t);
    this.padBus.gain.linearRampToValueAtTime(1, t + 0.28);
  }

  private snare(t: number, level = 1) {
    const ctx = this.ctx!;
    const n = ctx.createBufferSource();
    n.buffer = this.noise;
    const bp = ctx.createBiquadFilter();
    bp.type = "bandpass";
    bp.frequency.value = 1900;
    bp.Q.value = 0.7;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.42 * level, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.22);
    n.connect(bp).connect(g);
    g.connect(this.musicBus);
    g.connect(this.reverbSend);
    n.start(t);
    n.stop(t + 0.25);
    const o = ctx.createOscillator();
    o.type = "triangle";
    o.frequency.setValueAtTime(190, t);
    const og = ctx.createGain();
    og.gain.setValueAtTime(0.25 * level, t);
    og.gain.exponentialRampToValueAtTime(0.0001, t + 0.09);
    o.connect(og).connect(this.musicBus);
    o.start(t);
    o.stop(t + 0.1);
  }

  private hat(t: number, level: number, len: number) {
    const ctx = this.ctx!;
    const n = ctx.createBufferSource();
    n.buffer = this.noise;
    const hp = ctx.createBiquadFilter();
    hp.type = "highpass";
    hp.frequency.value = 7500;
    const g = ctx.createGain();
    g.gain.setValueAtTime(level, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    n.connect(hp).connect(g).connect(this.musicBus);
    n.start(t, Math.random() * 0.5);
    n.stop(t + len + 0.01);
  }

  private bass(t: number, midi: number, dur: number, level: number) {
    const ctx = this.ctx!;
    const o = ctx.createOscillator();
    o.type = "sawtooth";
    o.frequency.value = mtof(midi);
    const sub = ctx.createOscillator();
    sub.type = "square";
    sub.frequency.value = mtof(midi - 12);
    const subG = ctx.createGain();
    subG.gain.value = 0.35;
    const lp = ctx.createBiquadFilter();
    lp.type = "lowpass";
    lp.Q.value = 6;
    lp.frequency.setValueAtTime(180, t);
    lp.frequency.exponentialRampToValueAtTime(950, t + 0.02);
    lp.frequency.exponentialRampToValueAtTime(260, t + dur);
    const g = ctx.createGain();
    this.env(g, t, level, 0.005, 0.08, 0.7, 0.05, t + dur);
    o.connect(lp);
    sub.connect(subG).connect(lp);
    lp.connect(g).connect(this.musicBus);
    o.start(t);
    sub.start(t);
    o.stop(t + dur + 0.1);
    sub.stop(t + dur + 0.1);
  }

  private pad(t: number, notes: number[], dur: number, level: number) {
    const ctx = this.ctx!;
    const lp = ctx.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.setValueAtTime(900, t);
    lp.frequency.linearRampToValueAtTime(1700, t + dur * 0.6);
    const g = ctx.createGain();
    this.env(g, t, level, 0.5, 0.4, 0.8, 1.2, t + dur - 0.2);
    lp.connect(g);
    g.connect(this.padBus);
    g.connect(this.reverbSend);
    for (const n of [...notes, notes[0] - 12]) {
      for (const det of [-9, 8]) {
        const o = ctx.createOscillator();
        o.type = "sawtooth";
        o.frequency.value = mtof(n);
        o.detune.value = det;
        o.connect(lp);
        o.start(t);
        o.stop(t + dur + 1.4);
      }
    }
  }

  private arp(t: number, midi: number, dur: number, level: number) {
    const ctx = this.ctx!;
    const o = ctx.createOscillator();
    o.type = "square";
    o.frequency.value = mtof(midi);
    const lp = ctx.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.setValueAtTime(3200, t);
    lp.frequency.exponentialRampToValueAtTime(900, t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(level, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(lp).connect(g);
    g.connect(this.musicBus);
    g.connect(this.delaySend);
    o.start(t);
    o.stop(t + dur + 0.02);
  }

  private lead(t: number, midi: number, dur: number) {
    const ctx = this.ctx!;
    const g = ctx.createGain();
    this.env(g, t, 0.075, 0.02, 0.2, 0.7, 0.25, t + dur);
    const lp = ctx.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.value = 2800;
    const vib = ctx.createOscillator();
    vib.frequency.value = 5.2;
    const vibG = ctx.createGain();
    vibG.gain.value = 6;
    vib.connect(vibG);
    for (const det of [-6, 6]) {
      const o = ctx.createOscillator();
      o.type = "sawtooth";
      o.frequency.value = mtof(midi);
      o.detune.value = det;
      vibG.connect(o.detune);
      o.connect(lp);
      o.start(t);
      o.stop(t + dur + 0.3);
    }
    vib.start(t);
    vib.stop(t + dur + 0.3);
    lp.connect(g);
    g.connect(this.musicBus);
    g.connect(this.delaySend);
    g.connect(this.reverbSend);
  }

  // ---------------------------------------------------------------- sfx
  play(name: Sfx) {
    if (!this.sfxEnabled) return;
    const ctx = this.unlock();
    const t = ctx.currentTime + 0.005;
    const tone = (f: number, at: number, len: number, type: OscillatorType = "sine", level = 0.25, slideTo?: number) => {
      const o = ctx.createOscillator();
      o.type = type;
      o.frequency.setValueAtTime(f, at);
      if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, at + len);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, at);
      g.gain.exponentialRampToValueAtTime(level, at + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0001, at + len);
      o.connect(g).connect(this.sfxBus);
      o.start(at);
      o.stop(at + len + 0.02);
    };
    const noise = (at: number, len: number, freq: number, level = 0.2, type: BiquadFilterType = "bandpass", sweepTo?: number) => {
      const n = ctx.createBufferSource();
      n.buffer = this.noise;
      const f = ctx.createBiquadFilter();
      f.type = type;
      f.frequency.setValueAtTime(freq, at);
      if (sweepTo) f.frequency.exponentialRampToValueAtTime(sweepTo, at + len);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, at);
      g.gain.exponentialRampToValueAtTime(level, at + len * 0.3);
      g.gain.exponentialRampToValueAtTime(0.0001, at + len);
      n.connect(f).connect(g).connect(this.sfxBus);
      n.start(at);
      n.stop(at + len + 0.02);
    };
    switch (name) {
      case "click":
        tone(1400, t, 0.04, "triangle", 0.08);
        break;
      case "card":
        noise(t, 0.12, 2400, 0.06, "bandpass", 5200);
        break;
      case "pin":
        tone(880, t, 0.09, "sine", 0.2);
        tone(1320, t + 0.05, 0.12, "sine", 0.15);
        break;
      case "submit":
        noise(t, 0.35, 400, 0.12, "bandpass", 3200);
        tone(330, t, 0.25, "triangle", 0.12, 660);
        break;
      case "reveal":
        [0, 4, 7, 12].forEach((s, i) => tone(mtof(64 + s), t + i * 0.07, 0.35, "triangle", 0.12));
        break;
      case "tick":
        tone(2200, t, 0.025, "square", 0.025);
        break;
      case "great":
        [0, 4, 7, 11, 14].forEach((s, i) => tone(mtof(67 + s), t + i * 0.06, 0.6, "sawtooth", 0.06));
        tone(mtof(55), t, 0.9, "triangle", 0.15);
        break;
      case "good":
        [0, 4, 7].forEach((s, i) => tone(mtof(64 + s), t + i * 0.08, 0.4, "triangle", 0.12));
        break;
      case "poor":
        tone(220, t, 0.35, "triangle", 0.15, 150);
        break;
      case "correct":
        tone(mtof(76), t, 0.12, "triangle", 0.15);
        tone(mtof(83), t + 0.08, 0.25, "triangle", 0.15);
        break;
      case "wrong":
        tone(196, t, 0.18, "square", 0.06);
        tone(185, t + 0.12, 0.28, "square", 0.06);
        break;
      case "success":
        [0, 7, 12, 16].forEach((s, i) => tone(mtof(60 + s), t + i * 0.09, 0.5, "sine", 0.14));
        break;
      case "error":
        tone(160, t, 0.25, "sawtooth", 0.08, 110);
        break;
      case "start":
        noise(t, 0.6, 200, 0.08, "lowpass", 4000);
        [0, 7, 12].forEach((s, i) => tone(mtof(57 + s), t + 0.1 + i * 0.1, 0.5, "sawtooth", 0.05));
        break;
      case "shutter":
        noise(t, 0.05, 3000, 0.15, "highpass");
        noise(t + 0.07, 0.06, 2000, 0.12, "highpass");
        break;
    }
  }
}

export const audio = new AudioEngine();
export type { Sfx };
