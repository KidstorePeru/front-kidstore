import crypto from "node:crypto";

// Segundo paso del panel: código de 6 cifras que cambia cada 30 s (TOTP, RFC 6238, SHA-1), el de Google Authenticator
// y parecidos. Solo servidor. Se activa si existe ADMIN_TOTP_SECRET; sin esa variable, el panel entra como siempre.

const ABC = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
const STEP_MS = 30_000;

/** Clave en base32 → bytes. Acepta espacios, guiones, minúsculas y el enlace otpauth:// entero. null = mal escrita. */
export function base32Decode(raw: string): Buffer | null {
  let s = raw.trim();
  if (/^otpauth:\/\//i.test(s)) { try { s = new URL(s).searchParams.get("secret") ?? ""; } catch { return null; } }
  s = s.toUpperCase().replace(/[\s-]/g, "").replace(/=+$/, "");
  if (!/^[A-Z2-7]{16,128}$/.test(s)) return null;
  const out: number[] = [];
  let bits = 0, acc = 0;
  for (const ch of s) {
    acc = ((acc << 5) | ABC.indexOf(ch)) & 0xfff;
    bits += 5;
    if (bits >= 8) { bits -= 8; out.push((acc >> bits) & 255); }
  }
  return Buffer.from(out);
}

/** Código de un tramo de 30 s. */
export function totpAt(key: Buffer, step: number, digits = 6): string {
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(step));
  const h = crypto.createHmac("sha1", key).update(counter).digest();
  const at = h[h.length - 1] & 15;
  return String((h.readUInt32BE(at) & 0x7fffffff) % 10 ** digits).padStart(digits, "0");
}

/** Apagado, encendido, o con la clave mal escrita (entonces no se deja entrar a nadie: es lo que se quiso proteger). */
export function totpState(): "off" | "on" | "bad" {
  const raw = process.env.ADMIN_TOTP_SECRET?.trim();
  return !raw ? "off" : base32Decode(raw) ? "on" : "bad";
}

// Un código ya usado no vale otra vez, aunque alguien lo haya visto escribir.
const shared = globalThis as typeof globalThis & { __ksTotpUsed?: { key: string; step: number } };

/** ¿Es el código de ahora? Con 30 s de margen a cada lado por el reloj del celular. Al acertar, ese código se gasta. */
export function checkTotp(secret: string, code: string, now = Date.now()): boolean {
  const key = base32Decode(secret);
  if (!key || !/^\d{6}$/.test(code)) return false;
  const id = crypto.createHash("sha256").update(key).digest("base64url");
  const last = shared.__ksTotpUsed?.key === id ? shared.__ksTotpUsed.step : -1;
  const step = Math.floor(now / STEP_MS), given = Buffer.from(code);
  let hit = -1;
  for (const s of [step - 1, step, step + 1]) if (crypto.timingSafeEqual(Buffer.from(totpAt(key, s)), given) && s > last) hit = s;
  if (hit < 0) return false;
  shared.__ksTotpUsed = { key: id, step: hit };
  return true;
}
