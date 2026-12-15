import path from "node:path";
import crypto from "node:crypto";
import Database from "better-sqlite3";
import { DATA_DIR } from "./config.js";

export const db = new Database(path.join(DATA_DIR, "geotrainer.db"));
db.pragma("journal_mode = WAL");
db.pragma("foreign_keys = ON");

db.exec(`
CREATE TABLE IF NOT EXISTS cases (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL DEFAULT '',
  lat REAL NOT NULL,
  lng REAL NOT NULL,
  country_code TEXT,
  country_name TEXT,
  region TEXT,
  address_json TEXT,
  notes TEXT NOT NULL DEFAULT '',
  source TEXT NOT NULL DEFAULT 'user',
  seed_id TEXT UNIQUE,
  tags_json TEXT NOT NULL DEFAULT '[]',
  teaching_json TEXT,
  pano_id TEXT,
  heading REAL,
  analysis_status TEXT NOT NULL DEFAULT 'none',
  analysis_error TEXT,
  analysis_json TEXT,
  analysis_model TEXT,
  analyzed_at TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS cases_country ON cases(country_code);

CREATE TABLE IF NOT EXISTS images (
  id TEXT PRIMARY KEY,
  case_id TEXT NOT NULL REFERENCES cases(id) ON DELETE CASCADE,
  idx INTEGER NOT NULL,
  file TEXT NOT NULL,
  width INTEGER,
  height INTEGER,
  source TEXT NOT NULL,
  pano_id TEXT,
  heading REAL,
  pitch REAL,
  fov REAL,
  note TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS images_case ON images(case_id, idx);

CREATE TABLE IF NOT EXISTS sessions (
  id TEXT PRIMARY KEY,
  mode TEXT NOT NULL,
  settings_json TEXT NOT NULL DEFAULT '{}',
  total_score INTEGER NOT NULL DEFAULT 0,
  rounds_planned INTEGER NOT NULL DEFAULT 5,
  started_at TEXT NOT NULL,
  finished_at TEXT
);

CREATE TABLE IF NOT EXISTS rounds (
  id TEXT PRIMARY KEY,
  session_id TEXT REFERENCES sessions(id) ON DELETE CASCADE,
  case_id TEXT REFERENCES cases(id) ON DELETE SET NULL,
  round_no INTEGER NOT NULL,
  answer_lat REAL NOT NULL,
  answer_lng REAL NOT NULL,
  answer_country TEXT,
  guess_lat REAL,
  guess_lng REAL,
  guess_country TEXT,
  distance_km REAL,
  score INTEGER NOT NULL DEFAULT 0,
  time_ms INTEGER,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS rounds_session ON rounds(session_id);

CREATE TABLE IF NOT EXISTS drill_answers (
  id TEXT PRIMARY KEY,
  kind TEXT NOT NULL,
  prompt_ref TEXT,
  answer_country TEXT NOT NULL,
  picked_country TEXT,
  correct INTEGER NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS geocode_cache (
  key TEXT PRIMARY KEY,
  json TEXT NOT NULL,
  created_at TEXT NOT NULL
);
`);

// Additive migrations (SQLite has no "ADD COLUMN IF NOT EXISTS").
for (const [table, col, type] of [["cases", "analysis_stage", "TEXT"]] as const) {
  const cols = (db.prepare(`PRAGMA table_info(${table})`).all() as { name: string }[]).map((c) => c.name);
  if (!cols.includes(col)) db.exec(`ALTER TABLE ${table} ADD COLUMN ${col} ${type}`);
}

export const newId = (prefix = "") => prefix + crypto.randomBytes(8).toString("hex");
export const now = () => new Date().toISOString();

export interface CaseRow {
  id: string;
  title: string;
  lat: number;
  lng: number;
  country_code: string | null;
  country_name: string | null;
  region: string | null;
  address_json: string | null;
  notes: string;
  source: string;
  seed_id: string | null;
  tags_json: string;
  teaching_json: string | null;
  pano_id: string | null;
  heading: number | null;
  analysis_status: string;
  analysis_error: string | null;
  analysis_stage: string | null;
  analysis_json: string | null;
  analysis_model: string | null;
  analyzed_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface ImageRow {
  id: string;
  case_id: string;
  idx: number;
  file: string;
  width: number | null;
  height: number | null;
  source: string;
  pano_id: string | null;
  heading: number | null;
  pitch: number | null;
  fov: number | null;
  note: string;
  created_at: string;
}

const parse = <T>(s: string | null, fallback: T): T => {
  if (!s) return fallback;
  try {
    return JSON.parse(s) as T;
  } catch {
    return fallback;
  }
};

export function imageDto(r: ImageRow) {
  return {
    id: r.id,
    caseId: r.case_id,
    index: r.idx,
    url: `/media/${r.file}`,
    width: r.width,
    height: r.height,
    source: r.source,
    panoId: r.pano_id,
    heading: r.heading,
    pitch: r.pitch,
    fov: r.fov,
    note: r.note,
    createdAt: r.created_at,
  };
}

export function caseDto(r: CaseRow, opts: { images?: ImageRow[]; full?: boolean } = {}) {
  const analysis = parse<any>(r.analysis_json, null);
  return {
    id: r.id,
    title: r.title,
    lat: r.lat,
    lng: r.lng,
    countryCode: r.country_code,
    countryName: r.country_name,
    region: r.region,
    address: parse<Record<string, string> | null>(r.address_json, null),
    notes: r.notes,
    source: r.source,
    seedId: r.seed_id,
    tags: parse<string[]>(r.tags_json, []),
    teaching: parse<any>(r.teaching_json, null),
    panoId: r.pano_id,
    heading: r.heading,
    analysisStatus: r.analysis_status,
    analysisError: r.analysis_error,
    analysisStage: r.analysis_stage,
    analysisModel: r.analysis_model,
    analyzedAt: r.analyzed_at,
    analysis: opts.full ? analysis : undefined,
    headline: analysis?.headline ?? null,
    clueCount: analysis?.images ? analysis.images.reduce((n: number, i: any) => n + (i.clues?.length || 0), 0) : 0,
    cost: typeof analysis?.cost === "number" ? analysis.cost : null,
    images: opts.images ? opts.images.map(imageDto) : undefined,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
}

export function getCase(id: string) {
  return db.prepare("SELECT * FROM cases WHERE id = ?").get(id) as CaseRow | undefined;
}

export function getImages(caseId: string) {
  return db.prepare("SELECT * FROM images WHERE case_id = ? ORDER BY idx, created_at").all(caseId) as ImageRow[];
}
