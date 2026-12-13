let loading: Promise<typeof google> | null = null;
let loadedKey: string | null = null;

/** Load the Maps JavaScript API once. Street View panoramas need it; the guess map does not (Leaflet). */
export function loadGoogleMaps(key: string): Promise<typeof google> {
  if (loading && loadedKey === key) return loading;
  loadedKey = key;
  loading = new Promise((resolve, reject) => {
    if ((window as any).google?.maps?.StreetViewPanorama) return resolve((window as any).google);
    const cb = `__gtMaps${Date.now()}`;
    (window as any)[cb] = () => resolve((window as any).google);
    (window as any).gm_authFailure = () => reject(new Error("Google rejected the Maps API key. Check that the Maps JavaScript API is enabled and the key allows this site."));
    const s = document.createElement("script");
    s.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(key)}&v=weekly&callback=${cb}&loading=async`;
    s.async = true;
    s.onerror = () => reject(new Error("Could not load Google Maps (offline or blocked)."));
    document.head.appendChild(s);
  });
  return loading;
}

/** Find the closest outdoor panorama to a point. Resolves null when there is none in range. */
export async function nearestPano(g: typeof google, lat: number, lng: number, radius = 1000) {
  const svc = new g.maps.StreetViewService();
  try {
    const r = await svc.getPanorama({
      location: { lat, lng },
      radius,
      source: g.maps.StreetViewSource.OUTDOOR,
      preference: g.maps.StreetViewPreference.NEAREST,
    });
    const loc = r.data.location;
    return loc?.pano ? { panoId: loc.pano, lat: loc.latLng!.lat(), lng: loc.latLng!.lng(), date: r.data.imageDate || null } : null;
  } catch {
    return null;
  }
}
