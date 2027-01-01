import "server-only";
import crypto from "crypto";

// scrypt ile şifre özeti: "scrypt$<salt>$<hash>" (ek bağımlılık yok)
export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const hash = crypto.scryptSync(password, salt, 64).toString("hex");
  return `scrypt$${salt}$${hash}`;
}

export function verifyPassword(password: string, stored: string | null | undefined): boolean {
  const [alg, salt, hash] = String(stored || "").split("$");
  if (alg !== "scrypt" || !salt || !hash) return false;
  const test = crypto.scryptSync(password, salt, 64);
  const real = Buffer.from(hash, "hex");
  return real.length === test.length && crypto.timingSafeEqual(real, test);
}

export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
export const validPassword = (p: string) => typeof p === "string" && p.length >= 8 && p.length <= 100;

// Basit, sunucu örneği başına deneme sınırı (en iyi çaba)
const hits = new Map<string, number[]>();
export function tooMany(key: string, max: number, windowMs: number) {
  const now = Date.now();
  const list = (hits.get(key) || []).filter((t) => now - t < windowMs);
  if (list.length >= max) { hits.set(key, list); return true; }
  hits.set(key, [...list, now]);
  return false;
}
