import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate, useParams, Link } from "react-router";
import { AnimatePresence, motion } from "motion/react";
import clsx from "clsx";
import { Aperture, ArrowRight, Camera, Clipboard, ImagePlus, MonitorUp, RotateCcw, Shuffle, Sparkles, Trash2, Upload, X } from "lucide-react";
import { api } from "../lib/api";
import { useConfig } from "../lib/config";
import { useToast } from "../lib/toast";
import { audio } from "../lib/audio/engine";
import type { CaseItem, ImageItem } from "../lib/types";
import { compassPoint, flagOf, formatCoord, parseCoordinates } from "../lib/geo";
import { Button, Field, inputCls, PageHeader, Panel, Spinner } from "../components/ui";
import { FollowMap, GuessMap, type LatLng } from "../components/maps";
import { StreetView, type PanoState, type StreetViewHandle } from "../components/StreetView";

const MAX = 20;

export default function Capture() {
  const { id } = useParams();
  return id ? <Studio id={id} /> : <NewCase />;
}

// ---------------------------------------------------------------- step 1: where
function NewCase() {
  const nav = useNavigate();
  const toast = useToast();
  const [text, setText] = useState("");
  const [point, setPoint] = useState<LatLng | null>(null);
  const [place, setPlace] = useState<{ label: string; countryCode: string | null } | null>(null);
  const [title, setTitle] = useState("");
  const [notes, setNotes] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const p = parseCoordinates(text);
    if (p) setPoint({ lat: p.lat, lng: p.lng });
  }, [text]);

  useEffect(() => {
    if (!point) return setPlace(null);
    let live = true;
    const t = setTimeout(() => {
      api
        .reverse(point.lat, point.lng)
        .then((r) => live && setPlace(r))
        .catch(() => {});
    }, 350);
    return () => {
      live = false;
      clearTimeout(t);
    };
  }, [point]);

  const create = async () => {
    if (!point) return;
    setBusy(true);
    try {
      const c = await api.createCase({ lat: point.lat, lng: point.lng, title: title || undefined, notes: notes || undefined });
      audio.play("start");
      nav(`/capture/${c.id}`);
    } catch (e: any) {
      toast("error", e.message);
    } finally {
      setBusy(false);
    }
  };

  const parsedBad = text.trim().length > 3 && !parseCoordinates(text);

  return (
    <div>
      <PageHeader
        title="Capture a location"
        lede="Paste coordinates or a Google Maps link from a round you just played, or click the map. Next you walk around in Street View, snap up to 20 frames, and send them to the AI."
      />
      <div className="grid gap-6 lg:grid-cols-[minmax(0,420px)_1fr]">
        <Panel className="space-y-5 p-5">
          <Field label="Coordinates or Maps link" hint={parsedBad ? <span className="text-alarm">That doesn't look like coordinates yet.</span> : 'e.g. "-33.9249, 18.4241", 33°55\'S 18°25\'E, or a google.com/maps URL'}>
            <input className={inputCls} value={text} onChange={(e) => setText(e.target.value)} placeholder="lat, lng" autoFocus />
          </Field>
          {point && (
            <div className="rounded-xl border border-ridge/70 bg-night-deep/50 p-3.5">
              <div className="text-2xl">{flagOf(place?.countryCode)}</div>
              <div className="mt-1 font-medium">{place?.label || "Looking up the place…"}</div>
              <div className="tabular mt-0.5 font-mono text-xs text-haze">{formatCoord(point.lat, point.lng, 5)}</div>
            </div>
          )}
          <Field label="Title" hint="Optional. Defaults to the place name.">
            <input className={inputCls} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Rural road near Karakol" />
          </Field>
          <Field label="Your notes" hint="What you noticed, what fooled you. The AI reads this too.">
            <textarea className={clsx(inputCls, "min-h-24")} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Guessed Kazakhstan, it was Kyrgyzstan…" />
          </Field>
          <Button variant="sun" size="lg" className="w-full" disabled={!point || busy} onClick={create}>
            {busy ? <Spinner /> : <ArrowRight size={18} />} Open case file
          </Button>
        </Panel>
        <div className="min-h-[420px] overflow-hidden rounded-[var(--radius-card)] border border-ridge/70">
          <GuessMap guess={point} onGuess={(p) => (setPoint(p), setText(`${p.lat.toFixed(5)}, ${p.lng.toFixed(5)}`), audio.play("pin"))} className="h-full min-h-[420px] w-full" />
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- step 2: snap frames
function Studio({ id }: { id: string }) {
  const { config } = useConfig();
  const toast = useToast();
  const nav = useNavigate();
  const sv = useRef<StreetViewHandle>(null);
  const svBox = useRef<HTMLDivElement>(null);
  const [c, setC] = useState<CaseItem | null>(null);
  const [images, setImages] = useState<ImageItem[]>([]);
  const [pano, setPano] = useState<PanoState | null>(null);
  const [snapping, setSnapping] = useState(false);
  const [flash, setFlash] = useState(0);
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [hideHud, setHideHud] = useState(false);
  const [drag, setDrag] = useState(false);
  const videoRef = useRef<HTMLVideoElement | null>(null);

  const load = useCallback(async () => {
    try {
      const r = await api.case(id);
      setC(r);
      setImages(r.images || []);
    } catch (e: any) {
      toast("error", e.message);
    }
  }, [id, toast]);
  useEffect(() => {
    void load();
  }, [load]);

  const full = images.length >= MAX;
  const added = (im: ImageItem | ImageItem[]) => {
    setImages((x) => [...x, ...(Array.isArray(im) ? im : [im])]);
    setFlash((f) => f + 1);
    audio.play("shutter");
  };

  const snapStatic = async () => {
    const s = sv.current?.getState();
    if (!s || full) return;
    setSnapping(true);
    try {
      added(await api.snapshot(id, { panoId: s.panoId, lat: s.lat, lng: s.lng, heading: s.heading, pitch: s.pitch, fov: s.fov }));
    } catch (e: any) {
      toast("error", e.message);
    } finally {
      setSnapping(false);
    }
  };

  // HD: grab the actual pixels of the Street View element from a screen-capture stream of this tab.
  const startScreen = async () => {
    try {
      const st = await navigator.mediaDevices.getDisplayMedia({ video: { displaySurface: "browser", frameRate: 10 } as any, audio: false, preferCurrentTab: true } as any);
      st.getVideoTracks()[0].addEventListener("ended", () => setStream(null));
      const v = document.createElement("video");
      v.srcObject = st;
      v.muted = true;
      await v.play();
      videoRef.current = v;
      setStream(st);
      toast("ok", "HD capture is on. Snaps now grab the exact pixels you see.");
    } catch {
      toast("info", "Screen capture was cancelled. Standard snaps still work.");
    }
  };
  useEffect(() => () => stream?.getTracks().forEach((t) => t.stop()), [stream]);

  const snapScreen = async () => {
    const v = videoRef.current;
    const box = svBox.current;
    const s = sv.current?.getState();
    if (!v || !box || full) return;
    setHideHud(true);
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    await new Promise((r) => setTimeout(r, 120));
    const rect = box.getBoundingClientRect();
    const sx = v.videoWidth / window.innerWidth;
    const sy = v.videoHeight / window.innerHeight;
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(rect.width * sx);
    canvas.height = Math.round(rect.height * sy);
    canvas.getContext("2d")!.drawImage(v, rect.left * sx, rect.top * sy, rect.width * sx, rect.height * sy, 0, 0, canvas.width, canvas.height);
    setHideHud(false);
    const blob: Blob = await new Promise((r) => canvas.toBlob((b) => r(b!), "image/jpeg", 0.92));
    try {
      const r = await api.uploadImages(id, [blob], [{ source: "screen", heading: s?.heading ?? null, pitch: s?.pitch ?? null, fov: s?.fov ?? null, panoId: s?.panoId ?? null }]);
      added(r.images);
    } catch (e: any) {
      toast("error", e.message);
    }
  };

  const uploadFiles = async (files: File[]) => {
    const imgs = files.filter((f) => f.type.startsWith("image/")).slice(0, MAX - images.length);
    if (!imgs.length) return;
    try {
      const r = await api.uploadImages(id, imgs, imgs.map(() => ({ source: "upload" })));
      added(r.images);
    } catch (e: any) {
      toast("error", e.message);
    }
  };

  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const files = [...(e.clipboardData?.files || [])];
      if (files.length) {
        e.preventDefault();
        void uploadFiles(files);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.closest("input,textarea")) return;
      if (e.key === " " || e.key.toLowerCase() === "s") {
        e.preventDefault();
        if (stream) void snapScreen();
        else if (config?.googleMapsKey) void snapStatic();
      }
    };
    window.addEventListener("paste", onPaste);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("paste", onPaste);
      window.removeEventListener("keydown", onKey);
    };
  });

  const remove = async (im: ImageItem) => {
    await api.deleteImage(im.id).catch(() => {});
    setImages((x) => x.filter((i) => i.id !== im.id));
  };
  const setNote = async (im: ImageItem, note: string) => {
    setImages((x) => x.map((i) => (i.id === im.id ? { ...i, note } : i)));
    await api.updateImage(im.id, note).catch(() => {});
  };

  const analyze = async () => {
    if (!config?.llm.ready) {
      toast("info", "Add an AI key in Settings first. Your frames are saved.");
      return;
    }
    try {
      await api.analyze(id);
      audio.play("submit");
      nav(`/cases/${id}`);
    } catch (e: any) {
      toast("error", e.message);
    }
  };

  if (!c) return <div className="grid min-h-[50vh] place-items-center text-haze"><Spinner className="size-6" /></div>;
  const hasMaps = !!config?.googleMapsKey;

  return (
    <div
      onDragOver={(e) => (e.preventDefault(), setDrag(true))}
      onDragLeave={(e) => e.currentTarget === e.target && setDrag(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDrag(false);
        void uploadFiles([...e.dataTransfer.files]);
      }}
    >
      <div className="mb-5 flex flex-wrap items-end justify-between gap-4">
        <div>
          <Link to={`/cases/${id}`} className="text-sm text-haze hover:text-paper">
            Case file
          </Link>
          <h1 className="font-display text-2xl font-semibold md:text-3xl">
            {flagOf(c.countryCode)} {c.title}
          </h1>
          <p className="tabular font-mono text-xs text-haze">{formatCoord(c.lat, c.lng, 5)}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="tabular text-sm text-haze">
            <span className={clsx("font-semibold", full ? "text-ember" : "text-paper")}>{images.length}</span>/{MAX} frames
          </span>
          <Button variant="sun" onClick={analyze} disabled={!images.length}>
            <Sparkles size={17} /> Analyse with AI
          </Button>
        </div>
      </div>

      <div className="grid gap-4 xl:grid-cols-[1fr_300px]">
        <div className="space-y-3">
          {hasMaps ? (
            <div ref={svBox} className="relative aspect-[16/9] w-full overflow-hidden rounded-[var(--radius-card)] border border-ridge/70">
              <StreetView ref={sv} apiKey={config!.googleMapsKey!} lat={c.lat} lng={c.lng} panoId={c.panoId} heading={c.heading} mode="move" hideLabels={false} showCompass={!hideHud} onChange={setPano} onReady={setPano} className="absolute inset-0" />
              <AnimatePresence>
                {flash > 0 && (
                  <motion.div key={flash} className="pointer-events-none absolute inset-0 z-40 bg-white" initial={{ opacity: 0.55 }} animate={{ opacity: 0 }} transition={{ duration: 0.35 }} />
                )}
              </AnimatePresence>
            </div>
          ) : (
            <Panel className="p-6">
              <p className="font-display text-lg font-semibold">No Google Maps key, so no live Street View</p>
              <p className="mt-1 max-w-2xl text-haze">
                You can still build this case: take screenshots while you play GeoGuessr (or in Google Maps) and drop them here, or paste with Ctrl+V. Add a key in{" "}
                <Link to="/settings" className="text-tide underline">
                  Settings
                </Link>{" "}
                to walk around and snap frames right here.
              </p>
            </Panel>
          )}

          {hasMaps && (
            <div className="flex flex-wrap items-center gap-2">
              <Button variant="tide" onClick={stream ? snapScreen : snapStatic} disabled={full || snapping}>
                {snapping ? <Spinner /> : <Aperture size={18} />} Snap frame <kbd className="ml-1 rounded bg-night/30 px-1.5 text-xs">S</kbd>
              </Button>
              {!stream ? (
                <Button onClick={startScreen} title="Capture the exact pixels on screen (sharper text) instead of the 640 px Static API image">
                  <MonitorUp size={17} /> HD capture
                </Button>
              ) : (
                <Button variant="ghost" onClick={() => (stream.getTracks().forEach((t) => t.stop()), setStream(null))}>
                  <X size={16} /> Stop HD capture
                </Button>
              )}
              <Button variant="ghost" onClick={() => sv.current?.returnToStart()}>
                <RotateCcw size={16} /> Back to start
              </Button>
              {pano && (
                <span className="ml-auto text-sm text-haze">
                  facing <span className="tabular text-ember">{Math.round(pano.heading)}°</span> {compassPoint(pano.heading)} · fov {Math.round(pano.fov)}°
                </span>
              )}
            </div>
          )}

          <label
            className={clsx(
              "flex cursor-pointer flex-col items-center justify-center gap-1 rounded-[var(--radius-card)] border-2 border-dashed px-6 py-6 text-center transition",
              drag ? "border-tide bg-tide/10" : "border-ridge hover:border-haze/60",
            )}
          >
            <Upload className="text-haze" />
            <span className="font-medium">Drop screenshots, click to choose, or paste with Ctrl+V</span>
            <span className="text-sm text-haze">From GeoGuessr, Google Maps, your phone… JPEG, PNG or WebP</span>
            <input type="file" accept="image/*" multiple className="hidden" onChange={(e) => uploadFiles([...(e.target.files || [])])} />
          </label>
        </div>

        <aside className="space-y-3">
          {hasMaps && (
            <div className="h-48 overflow-hidden rounded-[var(--radius-card)] border border-ridge/70">
              <FollowMap point={pano ? { lat: pano.lat, lng: pano.lng } : { lat: c.lat, lng: c.lng }} className="size-full" />
            </div>
          )}
          <Panel className="p-4 text-sm text-haze">
            <p className="mb-2 font-medium text-paper">What makes a good set</p>
            <ul className="list-disc space-y-1 pl-4">
              <li>Look both ways down the road, then at the ground and the car.</li>
              <li>Zoom into signs, plates, poles and bollards.</li>
              <li>One frame toward the sun (or the brightest sky) for hemisphere.</li>
              <li>Step a few panoramas along for new signs.</li>
            </ul>
          </Panel>
        </aside>
      </div>

      <section className="mt-6">
        <h2 className="mb-3 flex items-center gap-2 font-display text-lg font-semibold">
          <Camera size={18} className="text-sun" /> Frames
        </h2>
        {images.length ? (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
            <AnimatePresence initial={false}>
              {images.map((im, n) => (
                <motion.figure key={im.id} layout initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.9 }} className="group overflow-hidden rounded-xl border border-ridge/70 bg-dusk">
                  <div className="relative">
                    <img src={im.url} alt={`Frame ${n + 1}`} className="aspect-square w-full object-cover" />
                    <span className="absolute top-1.5 left-1.5 rounded-md bg-night/80 px-1.5 text-xs">{n + 1}</span>
                    {im.heading != null && <span className="absolute bottom-1.5 left-1.5 rounded-md bg-night/80 px-1.5 text-[11px] text-ember">{compassPoint(im.heading)}</span>}
                    <button onClick={() => remove(im)} aria-label="Delete frame" className="absolute top-1.5 right-1.5 rounded-md bg-night/80 p-1 text-haze opacity-0 transition group-hover:opacity-100 hover:text-alarm focus:opacity-100">
                      <Trash2 size={14} />
                    </button>
                  </div>
                  <input
                    defaultValue={im.note}
                    onBlur={(e) => e.target.value !== im.note && setNote(im, e.target.value)}
                    placeholder="Note for the AI…"
                    className="w-full bg-transparent px-2 py-1.5 text-xs outline-none placeholder:text-haze/50"
                  />
                </motion.figure>
              ))}
            </AnimatePresence>
          </div>
        ) : (
          <div className="flex items-center gap-3 rounded-xl border border-ridge/60 p-4 text-sm text-haze">
            <ImagePlus size={18} /> No frames yet. {hasMaps ? "Press S to snap the current view." : "Drop or paste a screenshot."}
            <Clipboard size={16} className="ml-auto" />
          </div>
        )}
      </section>
      {hasMaps && images.length === 0 && (
        <p className="mt-3 flex items-center gap-2 text-xs text-haze">
          <Shuffle size={13} /> Tip: the starter library can auto-capture four directions for you from Case files.
        </p>
      )}
    </div>
  );
}
