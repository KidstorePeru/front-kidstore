import { NextResponse } from "next/server";
import {
  ADMIN_COOKIE, adminCredentials, createAdminSession, readDevice, safeEqual, setAdminCookie, setDeviceCookie,
} from "@/lib/adminSession";
import { KNOWS_PASSWORD } from "@/lib/auditText";
import { proxyToBackend, readJson } from "@/lib/backend";
import { clientIp, deviceName, fromThisSite, ipKey, loginGuard } from "@/lib/loginGuard";
import { checkTotp, totpState } from "@/lib/totp";

export const dynamic = "force-dynamic";

const MAX_BODY = 4 * 1024;
const FAIL_MS = 700; // todo acceso fallido tarda lo mismo en responder
const ALERT_GAP_MS = 60 * 60_000;
// Códigos de 6 cifras equivocados desde equipos desconocidos: quien llega hasta ahí ya sabe la contraseña, así que tiene un
// tope propio, para todo internet. Con 30 cada 15 min, desde muchas IP, había un 50 % de acertar en 80 días; así, en 2,6 años.
const MAX_WRONG_CODES = 10;
const CODES_WINDOW_MS = 60 * 60_000;

if (!process.env.ADMIN_PASSWORD && process.env.NEXT_PUBLIC_ADMIN_PASS) {
  console.warn("[admin-login] Se está usando NEXT_PUBLIC_ADMIN_PASS: crea ADMIN_EMAIL / ADMIN_PASSWORD en Railway y borra las NEXT_PUBLIC_ADMIN_*.");
}

const reply = (status: number, error: string, extra: Record<string, unknown> = {}, headers?: HeadersInit) =>
  NextResponse.json({ success: false, error, ...extra }, { status, headers });

const tooMany = (wait: number) => {
  const s = Math.ceil(wait / 1000), min = Math.ceil(wait / 60_000);
  return reply(429, `Demasiados intentos fallidos. Espera ${min} min e inténtalo de nuevo.`, { code: "LOCKED", retryAfter: s }, { "Retry-After": String(s) });
};

// Correo al dueño (lo manda el back): entró un equipo nuevo, o alguien agotó los intentos. Va aparte: si el back no
// responde, el acceso sigue igual. Lo de «bloqueado», como mucho una vez por hora; aparte, el más serio: quien probaba
// códigos tenía la contraseña correcta (hay que cambiarla ya).
const shared = globalThis as typeof globalThis & { __ksBlockedAlertAt?: number; __ksStolenAlertAt?: number; __ksWrongCodes?: { n: number; resetAt: number } };
function alertOwner(kind: "login" | "blocked", ip: string, device: string, knowsPassword = false) {
  if (kind === "blocked") {
    const gap = knowsPassword ? "__ksStolenAlertAt" : "__ksBlockedAlertAt";
    if (Date.now() - (shared[gap] ?? 0) < ALERT_GAP_MS) return;
    shared[gap] = Date.now();
  }
  const body = { kind, ip, device: knowsPassword ? device + KNOWS_PASSWORD : device, ...(knowsPassword ? { knowsPassword } : {}) };
  proxyToBackend("/admin/login-alert", { method: "POST", admin: true, body, timeoutMs: 10_000 }).catch(() => {});
}
/** ms que faltan para volver a aceptar códigos de equipos desconocidos (0 = se aceptan). */
const codesWait = (now = Date.now()) => {
  const c = shared.__ksWrongCodes;
  return c && c.resetAt > now && c.n >= MAX_WRONG_CODES ? c.resetAt - now : 0;
};
const noteWrongCode = (now = Date.now()) => {
  const c = shared.__ksWrongCodes;
  if (c && c.resetAt > now) c.n += 1; else shared.__ksWrongCodes = { n: 1, resetAt: now + CODES_WINDOW_MS };
};

export async function POST(request: Request) {
  const started = Date.now();
  if (!fromThisSite(request.headers) || !/^application\/json\b/i.test(request.headers.get("content-type") ?? "")) {
    return reply(403, "Solicitud no válida.");
  }

  const cookies = request.headers.get("cookie");
  const ip = clientIp(request.headers).slice(0, 64);
  const known = readDevice(cookies);
  const key = known ? `equipo:${known.id}` : `ip:${ipKey(ip)}`;
  const device = deviceName(request.headers.get("user-agent"));
  const guard = loginGuard();
  // El intento se cuenta ANTES de esperar nada (si no, mil a la vez pasan todos) y se devuelve si no era un error.
  const turn = guard.take(key, !!known);
  if (turn.wait > 0) return tooMany(turn.wait);

  const fail = async (error: string, code: string) => {
    console.warn(`[admin-login] Intento fallido de acceso al panel (${code}, IP ${ip}).`);
    if (guard.wait(key, !!known) > 0 || (!known && codesWait() > 0)) alertOwner("blocked", ip, device, code === "TOTP_WRONG");
    const left = guard.left(key);
    await new Promise((r) => setTimeout(r, Math.max(0, started + FAIL_MS - Date.now())));
    const hint = left === 0 ? " Era el último intento: espera 15 min." : left <= 2 ? ` Te queda${left === 1 ? "" : "n"} ${left} intento${left === 1 ? "" : "s"}.` : "";
    return reply(401, error + hint, { code });
  };

  const body = (await readJson(request, MAX_BODY)) as { email?: unknown; password?: unknown; code?: unknown; remember?: unknown } | null;
  if (!body) return reply(400, "Solicitud no válida.");
  const email = String(body.email ?? "").trim().toLowerCase(), password = String(body.password ?? "");
  if (!email || !password) return reply(400, "Escribe tu correo y tu contraseña.");

  const cred = adminCredentials();
  if (!cred.email || !cred.password) {
    guard.giveBack(turn);
    console.error("[admin-login] ADMIN_EMAIL / ADMIN_PASSWORD no configurados.");
    return reply(500, "El acceso no está configurado en el servidor.");
  }

  const okEmail = safeEqual(email, cred.email), okPassword = safeEqual(password, cred.password);
  if (!okEmail || !okPassword) return fail("El correo o la contraseña no son correctos.", "BAD_CREDENTIALS");

  const totp = totpState();
  if (totp === "bad") {
    guard.giveBack(turn);
    console.error("[admin-login] ADMIN_TOTP_SECRET está mal escrita: no se deja entrar a nadie hasta corregirla o quitarla en Railway.");
    return reply(503, "La clave ADMIN_TOTP_SECRET de Railway está mal escrita. Corrígela, o bórrala para entrar solo con tu contraseña.", { code: "TOTP_MISCONFIGURED" });
  }
  if (totp === "on" && !known?.trusted) {
    const code = String(body.code ?? "").replace(/\s/g, "");
    if (!code) {
      // Se devuelve solo este intento, sin poner la cuenta a cero: quien sepa la contraseña no gana intentos de código.
      guard.giveBack(turn);
      return reply(401, "Escribe el código de 6 cifras de tu app.", { code: "TOTP_REQUIRED" });
    }
    if (!known && codesWait() > 0) return tooMany(codesWait());
    if (!checkTotp(process.env.ADMIN_TOTP_SECRET ?? "", code)) {
      if (!known) noteWrongCode();
      return fail("Ese código no vale: usa el que sale ahora en tu app (cada uno sirve una sola vez).", "TOTP_WRONG");
    }
  }

  guard.giveBack(turn, key, true);
  if (!known) alertOwner("login", ip, device);

  const { value, maxAge } = createAdminSession(cred.email);
  const res = NextResponse.json({ success: true, admin: { email: cred.email, name: "Administrador", role: "owner" } });
  setAdminCookie(res, ADMIN_COOKIE, value, maxAge);
  setDeviceCookie(res, cookies, totp === "on" && body.remember === true);
  return res;
}
