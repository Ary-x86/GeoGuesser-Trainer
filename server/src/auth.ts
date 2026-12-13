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
  if (sig.length !== expected.length || !crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(sig))) return false;
  try {
    const { t } = JSON.parse(Buffer.from(payload, "base64url").toString());
    return typeof t === "number" && Date.now() - t < SESSION_MS;
  } catch {
    return false;
  }
}

const SESSION_MS = 30 * 24 * 3600 * 1000;

// Login throttling. Behind a tunnel every request comes from 127.0.0.1, so count per client IP header
// when present and also cap failures globally.
const WINDOW_MS = 15 * 60 * 1000;
const fails = new Map<string, number[]>();
function clientKey(req: Request) {
  return String(req.headers["cf-connecting-ip"] || req.headers["x-real-ip"] || req.socket.remoteAddress || "?");
}
function recent(key: string) {
  const now = Date.now();
  const list = (fails.get(key) || []).filter((t) => now - t < WINDOW_MS);
  fails.set(key, list);
  return list;
}

export function login(req: Request, res: Response) {
  const key = clientKey(req);
  if (recent(key).length >= 8 || recent("*").length >= 40)
    return res.status(429).json({ error: "Too many wrong passwords. Wait 15 minutes and try again." });
  const pw = String(req.body?.password || "");
  const a = crypto.createHash("sha256").update(pw).digest();
  const b = crypto.createHash("sha256").update(APP_PASSWORD).digest();
  if (!APP_PASSWORD || !crypto.timingSafeEqual(a, b)) {
    fails.get(key)!.push(Date.now());
    fails.get("*")!.push(Date.now());
    return res.status(401).json({ error: "Wrong password." });
  }
  const payload = Buffer.from(JSON.stringify({ t: Date.now() })).toString("base64url");
  const secure = req.headers["x-forwarded-proto"] === "https" || req.secure ? "; Secure" : "";
  res.setHeader("Set-Cookie", `gt_session=${payload}.${sign(payload)}; HttpOnly; Path=/; SameSite=Lax; Max-Age=${SESSION_MS / 1000}${secure}`);
  res.json({ ok: true });
}

/** Only active when APP_PASSWORD is set (e.g. when exposed through a Cloudflare tunnel). */
export function requireAuth(req: Request, res: Response, next: NextFunction) {
  if (isAuthed(req)) return next();
  res.status(401).json({ error: "Login required", auth: true });
}
