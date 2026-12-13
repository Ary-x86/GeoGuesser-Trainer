import crypto from "node:crypto";
import type { Request, Response, NextFunction } from "express";
import { APP_PASSWORD } from "./config.js";

const secret = crypto.createHash("sha256").update("geotrainer:" + APP_PASSWORD).digest();
const sign = (v: string) => crypto.createHmac("sha256", secret).update(v).digest("base64url");

function readCookie(req: Request, name: string) {
  const raw = req.headers.cookie || "";
  for (const part of raw.split(";")) {
    const [k, ...v] = part.trim().split("=");
    if (k === name) return decodeURIComponent(v.join("="));
  }
  return null;
}

export function isAuthed(req: Request) {
  if (!APP_PASSWORD) return true;
  const c = readCookie(req, "gt_session");
  if (!c) return false;
  const [payload, sig] = c.split(".");
  if (!payload || !sig) return false;
  const expected = sign(payload);
  return sig.length === expected.length && crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(sig));
}

export function login(req: Request, res: Response) {
  const pw = String(req.body?.password || "");
  const a = crypto.createHash("sha256").update(pw).digest();
  const b = crypto.createHash("sha256").update(APP_PASSWORD).digest();
  if (!APP_PASSWORD || !crypto.timingSafeEqual(a, b)) return res.status(401).json({ error: "Wrong password." });
  const payload = Buffer.from(JSON.stringify({ t: Date.now() })).toString("base64url");
  res.setHeader("Set-Cookie", `gt_session=${payload}.${sign(payload)}; HttpOnly; Path=/; SameSite=Lax; Max-Age=${60 * 60 * 24 * 30}`);
  res.json({ ok: true });
}

/** Only active when APP_PASSWORD is set (e.g. when exposed through a Cloudflare tunnel). */
export function requireAuth(req: Request, res: Response, next: NextFunction) {
  if (isAuthed(req)) return next();
  res.status(401).json({ error: "Login required", auth: true });
}
