import { api } from "../lib/api";
import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from "react";
import { loadGoogleMaps, nearestPano } from "../lib/google";
import { compassPoint } from "../lib/geo";
import clsx from "clsx";
import { positioned } from "../lib/positioned";

export type MoveMode = "move" | "nm" | "nmpz";

export interface PanoState {
  panoId: string | null;
  lat: number;
  lng: number;
  heading: number;
  pitch: number;
  zoom: number;
  fov: number;
}

export interface StreetViewHandle {
  getState: () => PanoState | null;
  returnToStart: () => void;
}

interface Props {
  apiKey: string;
  lat: number;
  lng: number;
  panoId?: string | null;
  heading?: number | null;
  mode?: MoveMode;
  /** Hide road names and other giveaways (training rounds). */
  hideLabels?: boolean;
  className?: string;
  onReady?: (s: PanoState) => void;
  onChange?: (s: PanoState) => void;
  onMissing?: () => void;
  showCompass?: boolean;
  /** what the panorama load is for, in the spending breakdown */
  purpose?: string;
}

const fovFromZoom = (z: number) => Math.max(10, Math.min(120, 180 / Math.pow(2, z)));

export const StreetView = forwardRef<StreetViewHandle, Props>(function StreetView(
  { apiKey, lat, lng, panoId, heading, mode = "move", hideLabels = true, className, onReady, onChange, onMissing, showCompass = true, purpose = "capture" },
  ref,
) {
  const el = useRef<HTMLDivElement>(null);
  const pano = useRef<google.maps.StreetViewPanorama | null>(null);
  const start = useRef<{ pano: string; heading: number } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [state, setState] = useState<PanoState | null>(null);
  const cbs = useRef({ onReady, onChange, onMissing });
  cbs.current = { onReady, onChange, onMissing };

  const read = (): PanoState | null => {
    const p = pano.current;
    if (!p) return null;
    const pos = p.getPosition();
    const pov = p.getPov();
    const zoom = p.getZoom() ?? 1;
    return { panoId: p.getPano() || null, lat: pos?.lat() ?? lat, lng: pos?.lng() ?? lng, heading: ((pov.heading % 360) + 360) % 360, pitch: pov.pitch, zoom, fov: fovFromZoom(zoom) };
  };

  useImperativeHandle(ref, () => ({
    getState: read,
    returnToStart: () => {
      if (pano.current && start.current) {
        pano.current.setPano(start.current.pano);
        pano.current.setPov({ heading: start.current.heading, pitch: 0 });
        pano.current.setZoom(0);
      }
    },
  }));

  useEffect(() => {
    let cancelled = false;
    setError(null);
    (async () => {
      try {
        const g = await loadGoogleMaps(apiKey);
        if (cancelled || !el.current) return;
        let id = panoId || null;
        if (!id) {
          const near = await nearestPano(g, lat, lng, 1500);
          if (!near) {
            if (!cancelled) {
              setError("No Street View panorama within 1.5 km of this point.");
              cbs.current.onMissing?.();
            }
            return;
          }
          id = near.panoId;
        }
        const h = heading ?? Math.random() * 360;
        start.current = { pano: id, heading: h };
        const p = new g.maps.StreetViewPanorama(el.current, {
          pano: id!,
          pov: { heading: h, pitch: 0 },
          zoom: 0,
          addressControl: !hideLabels,
          showRoadLabels: !hideLabels,
          linksControl: mode === "move",
          clickToGo: mode === "move",
          panControl: false,
          zoomControl: mode !== "nmpz",
          scrollwheel: mode !== "nmpz",
          fullscreenControl: false,
          motionTracking: false,
          motionTrackingControl: false,
          enableCloseButton: false,
          imageDateControl: false,
          disableDefaultUI: true,
        });
        pano.current = p;
        const emit = () => {
          const s = read();
          if (s) {
            setState(s);
            cbs.current.onChange?.(s);
          }
        };
        p.addListener("pov_changed", emit);
        p.addListener("position_changed", emit);
        p.addListener("pano_changed", emit);
        p.addListener("zoom_changed", emit);
        g.maps.event.addListenerOnce(p, "status_changed", () => {
          if (p.getStatus() !== "OK") {
            setError("Street View could not load this panorama.");
            cbs.current.onMissing?.();
          } else {
            // Each panorama the browser opens is one billable Dynamic Street View load.
            api.panoramaLoaded(purpose);
            const s = read();
            if (s) cbs.current.onReady?.(s);
          }
        });
      } catch (e: any) {
        if (!cancelled) setError(e?.message || String(e));
      }
    })();
    return () => {
      cancelled = true;
      if (pano.current) {
        google.maps.event.clearInstanceListeners(pano.current);
        pano.current.setVisible(false);
        pano.current = null;
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [apiKey, lat, lng, panoId, mode, hideLabels]);

  return (
    <div className={clsx(positioned(className), "overflow-hidden bg-night-deep", className)}>
      <div ref={el} className="absolute inset-0" />
      {mode === "nmpz" && <div className="absolute inset-0 z-10" aria-hidden />}
      {showCompass && state && (
        <div className="pointer-events-none absolute top-3 left-1/2 z-20 -translate-x-1/2 rounded-full border border-ridge/70 bg-night/80 px-3 py-1 text-sm backdrop-blur">
          <span className="tabular font-mono text-ember">{Math.round(state.heading)}°</span> <span className="text-haze">{compassPoint(state.heading)}</span>
        </div>
      )}
      {error && (
        <div className="absolute inset-0 z-30 grid place-items-center p-6 text-center">
          <div className="max-w-sm rounded-2xl border border-ridge bg-dusk/95 p-5">
            <p className="font-medium">Street View unavailable</p>
            <p className="mt-1 text-sm text-haze">{error}</p>
          </div>
        </div>
      )}
    </div>
  );
});
