import type { AppConfig, CaseItem, CountryDetail, CountrySummary, Guide, GuideMeta, SettingsDto, ImageItem, RoundSpec, GuessResult, MapsDto, RefMapDto, UsageDto, PhotoLibrary, PhotoQuestion, TrainingDto, TrainingJob, TrainingSummary } from "./types";

export class ApiError extends Error {
  status: number;
  auth: boolean;
  constructor(message: string, status: number, auth = false) {
    super(message);
    this.status = status;
    this.auth = auth;
  }
}

async function req<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers: Record<string, string> = { ...(init.headers as Record<string, string>) };
  if (init.body && !(init.body instanceof FormData)) headers["Content-Type"] = "application/json";
  const res = await fetch(`/api${path}`, { ...init, headers, credentials: "same-origin" });
  const text = await res.text();
  let data: any = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = { error: text };
  }
  if (!res.ok) {
    if (res.status === 401 && data?.auth) window.dispatchEvent(new CustomEvent("gt:auth-required"));
    throw new ApiError(data?.error || `Request failed (${res.status})`, res.status, !!data?.auth);
  }
  return data as T;
}

const json = (body: unknown) => JSON.stringify(body);

export const api = {
  config: () => req<AppConfig>("/config"),
  auth: () => req<{ required: boolean; authed: boolean }>("/auth"),
  login: (password: string) => req<{ ok: boolean }>("/login", { method: "POST", body: json({ password }) }),

  cases: (q: Record<string, string> = {}) => req<{ cases: CaseItem[]; queue: { running: number; queued: number } }>(`/cases?${new URLSearchParams(q)}`),
  case: (id: string) => req<CaseItem>(`/cases/${id}`),
  createCase: (b: { lat: number; lng: number; title?: string; notes?: string; tags?: string[] }) => req<CaseItem>("/cases", { method: "POST", body: json(b) }),
  updateCase: (id: string, b: Partial<{ title: string; notes: string; tags: string[]; lat: number; lng: number; panoId: string | null; heading: number | null }>) =>
    req<CaseItem>(`/cases/${id}`, { method: "PATCH", body: json(b) }),
  deleteCase: (id: string) => req<{ ok: boolean }>(`/cases/${id}`, { method: "DELETE" }),
  uploadImages: (id: string, files: Blob[], meta: Record<string, unknown>[] = []) => {
    const fd = new FormData();
    files.forEach((f, i) => fd.append("files", f, (f as File).name || `frame-${i}.jpg`));
    fd.append("meta", JSON.stringify(meta));
    return req<{ images: ImageItem[] }>(`/cases/${id}/images`, { method: "POST", body: fd });
  },
  snapshot: (id: string, b: { panoId: string | null; lat?: number; lng?: number; heading: number; pitch: number; fov: number; note?: string }) =>
    req<ImageItem>(`/cases/${id}/snapshot`, { method: "POST", body: json(b) }),
  autocapture: (id: string, count = 4) => req<{ images: ImageItem[]; panoId: string }>(`/cases/${id}/autocapture`, { method: "POST", body: json({ count }) }),
  deleteImage: (id: string) => req<{ ok: boolean }>(`/images/${id}`, { method: "DELETE" }),
  updateImage: (id: string, note: string) => req<ImageItem>(`/images/${id}`, { method: "PATCH", body: json({ note }) }),
  reorder: (caseId: string, ids: string[]) => req<{ images: ImageItem[] }>(`/cases/${caseId}/reorder`, { method: "POST", body: json({ ids }) }),
  analyze: (id: string) => req<{ status: string }>(`/cases/${id}/analyze`, { method: "POST" }),
  analyzeAll: () => req<{ queued: number }>("/cases/analyze-all", { method: "POST", body: json({ onlyMissing: true }) }),
  reverse: (lat: number, lng: number) =>
    req<{ countryCode: string | null; countryName: string | null; continent: string | null; region: string | null; label: string }>(`/geocode/reverse?lat=${lat}&lng=${lng}`),

  countries: () => req<{ countries: CountrySummary[]; world: { code: string; name: string; flag: string; continent: string }[] }>("/countries"),
  country: (code: string) => req<CountryDetail>(`/countries/${code}`),
  guides: () => req<{ guides: GuideMeta[] }>("/guides"),
  guide: (slug: string) => req<Guide>(`/guides/${slug}`),
  clues: (q: Record<string, string> = {}) => req<{ clues: any[] }>(`/clues?${new URLSearchParams(q)}`),

  startSession: (b: Record<string, unknown>) => req<{ id: string; mode: string; rounds: RoundSpec[] }>("/trainer/sessions", { method: "POST", body: json(b) }),
  guess: (sessionId: string, b: { roundNo: number; caseId: string; guessLat: number | null; guessLng: number | null; timeMs?: number }) =>
    req<GuessResult>(`/trainer/sessions/${sessionId}/guess`, { method: "POST", body: json(b) }),
  finish: (sessionId: string) => req<unknown>(`/trainer/sessions/${sessionId}/finish`, { method: "POST" }),
  drill: (continent?: string) => req<any>(`/drill/question${continent ? `?continent=${encodeURIComponent(continent)}` : ""}`),
  imageDrill: () => req<any>("/drill/image"),
  photos: () => req<PhotoLibrary>("/photos"),
  fetchPhotos: () => req<{ fetched: number; failed: string[]; total: number; missing: number; note?: string }>("/photos/fetch", { method: "POST" }),
  photoDrill: (set: string, continent?: string) =>
    req<PhotoQuestion>(`/drill/photo?set=${encodeURIComponent(set)}${continent ? `&continent=${encodeURIComponent(continent)}` : ""}`),
  trainings: () => req<TrainingSummary[]>("/trainings"),
  training: (id: string) => req<TrainingDto>(`/training/${id}`),
  trainingPictures: (id: string) => req<TrainingJob>(`/training/${id}/pictures`),
  fetchTrainingPictures: (id: string) => req<TrainingJob>(`/training/${id}/pictures`, { method: "POST" }),
  drillAnswer: (b: { kind: string; id: string; answer: string; picked: string | null }) => req<{ ok: boolean }>("/drill/answer", { method: "POST", body: json(b) }),
  stats: () => req<any>("/stats"),

  settings: () => req<SettingsDto>("/settings"),
  saveSettings: (b: unknown) => req<SettingsDto>("/settings", { method: "PUT", body: json(b) }),
  testLlm: () => req<{ ok: boolean; model?: string; answer?: unknown; ms?: number; error?: string }>("/settings/test-llm", { method: "POST" }),
  testGoogle: () => req<{ ok: boolean; panoId?: string; date?: string; error?: string }>("/settings/test-google", { method: "POST" }),
  maps: () => req<MapsDto>("/maps"),
  map: (id: string) => req<RefMapDto>(`/maps/${id}`),
  usage: () => req<UsageDto>("/usage"),
  /** Report a Street View panorama load (billed by Google as Dynamic Street View). Fire-and-forget. */
  panoramaLoaded: (purpose: string) => {
    void req("/usage/event", { method: "POST", body: json({ kind: "sv_dynamic", purpose }) }).catch(() => {});
  },
  music: () => req<{ credit: string | null; link: string | null; tracks: { name: string; url: string; artist: string | null; credit: string | null }[] }>("/music"),
};
