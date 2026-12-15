import { Router } from "express";
import multer from "multer";
import { z } from "zod";
import { db, newId, now, caseDto, getCase, getImages, imageDto, type CaseRow, type ImageRow } from "../db.js";
import { reverseGeocode } from "../geo/geocode.js";
import { enqueueAnalysis, deleteImageFile, queueState } from "../services/analysis.js";
import { saveImage, fetchStaticFrame, panoMetadata, imageCount, MAX_IMAGES_PER_CASE, StreetViewError } from "../services/images.js";

export const cases = Router();
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 25 * 1024 * 1024, files: MAX_IMAGES_PER_CASE } });

const wrap =
  (fn: (req: any, res: any) => Promise<any>) =>
  (req: any, res: any) =>
    fn(req, res).catch((e: any) => {
      const status = e instanceof z.ZodError ? 400 : e instanceof StreetViewError ? 400 : e?.status || 500;
      res.status(status).json({ error: e instanceof z.ZodError ? e.issues.map((i) => i.message).join("; ") : e?.message || String(e) });
    });

cases.get(
  "/cases",
  wrap(async (req, res) => {
    const { country, source, status, q, continent } = req.query as Record<string, string | undefined>;
    const where: string[] = [];
    const args: any[] = [];
    if (country) (where.push("country_code = ?"), args.push(country.toUpperCase()));
    if (source) (where.push("source = ?"), args.push(source));
    if (status) (where.push("analysis_status = ?"), args.push(status));
    if (q) (where.push("(title LIKE ? OR country_name LIKE ? OR region LIKE ? OR tags_json LIKE ?)"), args.push(...Array(4).fill(`%${q}%`)));
    const rows = db.prepare(`SELECT * FROM cases ${where.length ? "WHERE " + where.join(" AND ") : ""} ORDER BY updated_at DESC`).all(...args) as CaseRow[];
    const thumbs = db.prepare("SELECT * FROM images WHERE case_id = ? ORDER BY idx LIMIT 1");
    const counts = db.prepare("SELECT COUNT(*) AS n FROM images WHERE case_id = ?");
    let list = rows.map((r) => {
      const t = thumbs.get(r.id) as ImageRow | undefined;
      return { ...caseDto(r), thumb: t ? imageDto(t).url : null, imageCount: (counts.get(r.id) as { n: number }).n };
    });
    if (continent) {
      const { getCountry } = await import("../knowledge/index.js");
      list = list.filter((c) => c.countryCode && getCountry(c.countryCode)?.continent === continent);
    }
    res.json({ cases: list, queue: queueState() });
  }),
);

const CreateCase = z.object({
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
  title: z.string().max(140).optional(),
  notes: z.string().max(4000).optional(),
  tags: z.array(z.string().max(40)).max(20).optional(),
});

cases.post(
  "/cases",
  wrap(async (req, res) => {
    const body = CreateCase.parse(req.body);
    const place = await reverseGeocode(body.lat, body.lng);
    const id = newId("case_");
    const t = now();
    db.prepare(
      `INSERT INTO cases (id, title, lat, lng, country_code, country_name, region, address_json, notes, source, tags_json, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'user', ?, ?, ?)`,
    ).run(id, body.title || place.label, body.lat, body.lng, place.countryCode, place.countryName, place.region, JSON.stringify(place.address), body.notes || "", JSON.stringify(body.tags || []), t, t);
    res.status(201).json(caseDto(getCase(id)!, { images: [], full: true }));
  }),
);

cases.get(
  "/cases/:id",
  wrap(async (req, res) => {
    const c = getCase(req.params.id);
    if (!c) return res.status(404).json({ error: "Case not found" });
    res.json(caseDto(c, { images: getImages(c.id), full: true }));
  }),
);

const PatchCase = z.object({
  title: z.string().max(140).optional(),
  notes: z.string().max(4000).optional(),
  tags: z.array(z.string().max(40)).max(20).optional(),
  lat: z.number().min(-90).max(90).optional(),
  lng: z.number().min(-180).max(180).optional(),
  panoId: z.string().max(200).nullable().optional(),
  heading: z.number().nullable().optional(),
});

cases.patch(
  "/cases/:id",
  wrap(async (req, res) => {
    const c = getCase(req.params.id);
    if (!c) return res.status(404).json({ error: "Case not found" });
    const b = PatchCase.parse(req.body);
    const sets: string[] = [];
    const args: any[] = [];
    if (b.title !== undefined) (sets.push("title = ?"), args.push(b.title));
    if (b.notes !== undefined) (sets.push("notes = ?"), args.push(b.notes));
    if (b.tags !== undefined) (sets.push("tags_json = ?"), args.push(JSON.stringify(b.tags)));
    if (b.panoId !== undefined) (sets.push("pano_id = ?"), args.push(b.panoId));
    if (b.heading !== undefined) (sets.push("heading = ?"), args.push(b.heading));
    if (b.lat !== undefined && b.lng !== undefined) {
      const place = await reverseGeocode(b.lat, b.lng);
      sets.push("lat = ?", "lng = ?", "country_code = ?", "country_name = ?", "region = ?", "address_json = ?");
      args.push(b.lat, b.lng, place.countryCode, place.countryName, place.region, JSON.stringify(place.address));
    }
    if (sets.length) db.prepare(`UPDATE cases SET ${sets.join(", ")}, updated_at = ? WHERE id = ?`).run(...args, now(), c.id);
    res.json(caseDto(getCase(c.id)!, { images: getImages(c.id), full: true }));
  }),
);

cases.delete(
  "/cases/:id",
  wrap(async (req, res) => {
    const c = getCase(req.params.id);
    if (!c) return res.status(404).json({ error: "Case not found" });
    for (const im of getImages(c.id)) deleteImageFile(im.file);
    db.prepare("DELETE FROM cases WHERE id = ?").run(c.id);
    res.json({ ok: true });
  }),
);

// ---- images ---------------------------------------------------------------------------------
cases.post(
  "/cases/:id/images",
  upload.array("files", MAX_IMAGES_PER_CASE),
  wrap(async (req, res) => {
    const c = getCase(req.params.id);
    if (!c) return res.status(404).json({ error: "Case not found" });
    const saved: ImageRow[] = [];
    const files = (req.files as Express.Multer.File[]) || [];
    const metaList = req.body?.meta ? JSON.parse(req.body.meta) : [];
    for (const [i, f] of files.entries()) {
      const m = metaList[i] || {};
      saved.push(await saveImage(c.id, f.buffer, { source: m.source || "upload", heading: m.heading ?? null, pitch: m.pitch ?? null, fov: m.fov ?? null, panoId: m.panoId ?? null, note: m.note || "" }));
    }
    db.prepare("UPDATE cases SET updated_at = ? WHERE id = ?").run(now(), c.id);
    res.status(201).json({ images: saved.map(imageDto) });
  }),
);

const Snapshot = z.object({
  panoId: z.string().nullable().optional(),
  lat: z.number().optional(),
  lng: z.number().optional(),
  heading: z.number(),
  pitch: z.number(),
  fov: z.number(),
  note: z.string().max(500).optional(),
});

/** Grab the current Street View POV through the Static API and attach it to the case. */
cases.post(
  "/cases/:id/snapshot",
  wrap(async (req, res) => {
    const c = getCase(req.params.id);
    if (!c) return res.status(404).json({ error: "Case not found" });
    const b = Snapshot.parse(req.body);
    const buf = await fetchStaticFrame({ panoId: b.panoId, lat: b.lat ?? c.lat, lng: b.lng ?? c.lng, heading: b.heading, pitch: b.pitch, fov: b.fov, purpose: "snap", caseId: c.id });
    const im = await saveImage(c.id, buf, { source: "streetview", panoId: b.panoId, heading: b.heading, pitch: b.pitch, fov: b.fov, note: b.note });
    if (!c.pano_id && b.panoId) db.prepare("UPDATE cases SET pano_id = ? WHERE id = ?").run(b.panoId, c.id);
    res.status(201).json(imageDto(im));
  }),
);

/** Auto-capture N evenly spaced headings at the nearest panorama (used for starter cases). */
cases.post(
  "/cases/:id/autocapture",
  wrap(async (req, res) => {
    const c = getCase(req.params.id);
    if (!c) return res.status(404).json({ error: "Case not found" });
    const n = Math.min(8, Math.max(1, Number(req.body?.count) || 4));
    const meta = c.pano_id ? { panoId: c.pano_id, lat: c.lat, lng: c.lng } : await panoMetadata(c.lat, c.lng, Math.min(50000, Number(req.body?.radius) || 5000), "autocapture");
    if (!meta) return res.status(404).json({ error: "No outdoor Street View panorama within range of this point." });
    const start = Number(c.heading ?? 0);
    const room = MAX_IMAGES_PER_CASE - imageCount(c.id);
    const out: ImageRow[] = [];
    // Tip examples list the exact camera angles that show their feature.
    const shots = ((c.teaching_json && JSON.parse(c.teaching_json).shots) || []) as { heading: number; pitch: number; fov: number; note?: string }[];
    if (shots.length) {
      for (const s of shots.slice(0, room)) {
        const buf = await fetchStaticFrame({ panoId: meta.panoId, heading: s.heading, pitch: s.pitch, fov: s.fov, purpose: "autocapture", caseId: c.id });
        out.push(await saveImage(c.id, buf, { source: "streetview", panoId: meta.panoId, heading: s.heading, pitch: s.pitch, fov: s.fov, note: s.note }));
      }
      db.prepare("UPDATE cases SET pano_id = ?, lat = ?, lng = ?, updated_at = ? WHERE id = ?").run(meta.panoId, meta.lat, meta.lng, now(), c.id);
      return res.status(201).json({ images: out.map(imageDto), panoId: meta.panoId });
    }
    for (let i = 0; i < Math.min(n, room); i++) {
      const heading = (start + (360 / n) * i) % 360;
      const buf = await fetchStaticFrame({ panoId: meta.panoId, heading, pitch: 0, fov: 90, purpose: "autocapture", caseId: c.id });
      out.push(await saveImage(c.id, buf, { source: "streetview", panoId: meta.panoId, heading, pitch: 0, fov: 90 }));
    }
    // One frame looking down at the car: roof bars, tape, snorkels and follow cars are clues too.
    if (req.body?.down !== false && out.length < room) {
      const buf = await fetchStaticFrame({ panoId: meta.panoId, heading: start, pitch: -70, fov: 110, purpose: "autocapture", caseId: c.id });
      out.push(await saveImage(c.id, buf, { source: "streetview", panoId: meta.panoId, heading: start, pitch: -70, fov: 110, note: "Looking down at the Google car" }));
    }
    // Snap the case to the panorama we actually photographed so training rounds score against it.
    db.prepare("UPDATE cases SET pano_id = ?, lat = ?, lng = ?, updated_at = ? WHERE id = ?").run(meta.panoId, meta.lat, meta.lng, now(), c.id);
    res.status(201).json({ images: out.map(imageDto), panoId: meta.panoId });
  }),
);

cases.patch(
  "/images/:id",
  wrap(async (req, res) => {
    const b = z.object({ note: z.string().max(500).optional() }).parse(req.body);
    if (b.note !== undefined) db.prepare("UPDATE images SET note = ? WHERE id = ?").run(b.note, req.params.id);
    const im = db.prepare("SELECT * FROM images WHERE id = ?").get(req.params.id) as ImageRow | undefined;
    if (!im) return res.status(404).json({ error: "Image not found" });
    res.json(imageDto(im));
  }),
);

cases.delete(
  "/images/:id",
  wrap(async (req, res) => {
    const im = db.prepare("SELECT * FROM images WHERE id = ?").get(req.params.id) as ImageRow | undefined;
    if (!im) return res.status(404).json({ error: "Image not found" });
    deleteImageFile(im.file);
    db.prepare("DELETE FROM images WHERE id = ?").run(im.id);
    res.json({ ok: true });
  }),
);

cases.post(
  "/cases/:id/reorder",
  wrap(async (req, res) => {
    const ids = z.array(z.string()).parse(req.body?.ids);
    const stmt = db.prepare("UPDATE images SET idx = ? WHERE id = ? AND case_id = ?");
    db.transaction(() => ids.forEach((id, i) => stmt.run(i, id, req.params.id)))();
    res.json({ images: getImages(req.params.id).map(imageDto) });
  }),
);

// ---- analysis -------------------------------------------------------------------------------
cases.post(
  "/cases/:id/analyze",
  wrap(async (req, res) => {
    const c = getCase(req.params.id);
    if (!c) return res.status(404).json({ error: "Case not found" });
    if (!imageCount(c.id)) return res.status(400).json({ error: "Add at least one image first." });
    enqueueAnalysis(c.id);
    res.status(202).json({ status: "queued" });
  }),
);

cases.post(
  "/cases/analyze-all",
  wrap(async (req, res) => {
    const onlyMissing = req.body?.onlyMissing !== false;
    const rows = db
      .prepare(`SELECT c.id FROM cases c WHERE EXISTS (SELECT 1 FROM images i WHERE i.case_id = c.id) ${onlyMissing ? "AND c.analysis_status IN ('none','error')" : ""}`)
      .all() as { id: string }[];
    rows.forEach((r) => enqueueAnalysis(r.id));
    res.status(202).json({ queued: rows.length });
  }),
);

// ---- geocode helper for the capture form ----------------------------------------------------
cases.get(
  "/geocode/reverse",
  wrap(async (req, res) => {
    const lat = Number(req.query.lat);
    const lng = Number(req.query.lng);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) return res.status(400).json({ error: "lat and lng are required numbers" });
    res.json(await reverseGeocode(lat, lng));
  }),
);
