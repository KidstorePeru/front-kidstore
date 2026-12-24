import crypto from "node:crypto";
import type { NextResponse } from "next/server";
import { ownOrigin } from "@/lib/loginGuard";

// Sesión de administrador: cookie httpOnly firmada con HMAC-SHA256. Vive solo en el servidor (proxy.ts y rutas /api):
// el navegador nunca ve el secreto ni puede forjar la cookie.

const PROD = process.env.NODE_ENV === "production";
// __Host-: el navegador solo la acepta por HTTPS, para esta dirección exacta; un subdominio no la puede pisar.
const PREFIX = PROD ? "__Host-" : "";
export const ADMIN_COOKIE = `${PREFIX}kidstore_admin`;
export const DEVICE_COOKIE = `${PREFIX}ks_admin_device`;

const HOUR = 3_600_000, DAY = 24 * HOUR;
/** Sin usar el panel 12 h, la sesión se cierra; usándolo se renueva sola, como mucho 30 días desde que se entró. */
export const IDLE_MS = 12 * HOUR;
export const MAX_SESSION_MS = 30 * DAY;
const RENEW_EVERY_MS = 10 * 60_000;
const DEVICE_MS = 180 * DAY;
export const TRUST_MS = 30 * DAY;

// En Railway hay que definir ADMIN_AUTH_SECRET. Sin él usamos un valor fijo solo para desarrollo local; en producción,
// vacío: ninguna cookie vale.
const SECRET = process.env.ADMIN_AUTH_SECRET || (PROD ? "" : "dev-only-insecure-admin-secret");

if (PROD && !process.env.ADMIN_AUTH_SECRET) {
  console.warn("[adminSession] ADMIN_AUTH_SECRET no configurado — el login de admin fallará.");
}

/** Correo y contraseña del panel. Todavía se aceptan las variables antiguas NEXT_PUBLIC_ADMIN_* (un nombre que puede
 *  acabar publicado en el navegador) para no dejar fuera al dueño; la pestaña Seguridad avisa. `oldVars`: "used" = se
 *  entra con ellas; "left" = ya hay nuevas, pero las antiguas siguen ahí. */
export function adminCredentials(): { email: string; password: string; oldVars: "none" | "left" | "used" } {
  const oldEmail = process.env.NEXT_PUBLIC_ADMIN_EMAIL || "", oldPass = process.env.NEXT_PUBLIC_ADMIN_PASS || "";
  const email = process.env.ADMIN_EMAIL || oldEmail, password = process.env.ADMIN_PASSWORD || oldPass;
  const used = (!process.env.ADMIN_EMAIL && !!oldEmail) || (!process.env.ADMIN_PASSWORD && !!oldPass);
  return { email: email.trim().toLowerCase(), password, oldVars: used ? "used" : oldEmail || oldPass ? "left" : "none" };
}

const hmac = (purpose: string, text: string) => crypto.createHmac("sha256", SECRET).update(`${purpose}\n${text}`).digest("base64url");

/** Huella del correo, la contraseña y la clave del segundo paso: si cambia cualquiera en Railway, todas las sesiones
 *  abiertas dejan de valer. Va con el secreto del servidor: quien vea la cookie no puede probar contraseñas en su PC. */
const passPrint = () => {
  const { email, password } = adminCredentials();
  return hmac("pass", `${email}\n${password}\n${process.env.ADMIN_TOTP_SECRET?.trim() ?? ""}`).slice(0, 22);
};

// Resúmenes SHA-256 (mismo largo siempre): ni errores ni pistas por el tamaño.
export function safeEqual(a: string, b: string): boolean {
  const digest = (s: string) => crypto.createHash("sha256").update(s).digest();
  return crypto.timingSafeEqual(digest(a), digest(b));
}

const seal = (purpose: string, data: object) => {
  const payload = Buffer.from(JSON.stringify(data)).toString("base64url");
  return `${payload}.${hmac(purpose, payload)}`;
};
function unseal(purpose: string, raw: string | undefined): Record<string, unknown> | null {
  if (!SECRET || !raw || raw.length > 2_000) return null;
  const [payload, mac] = raw.split(".");
  if (!payload || !mac || !safeEqual(mac, hmac(purpose, payload))) return null;
  try {
    const data = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
    return data && typeof data === "object" ? data : null;
  } catch { return null; }
}
const cookieValue = (header: string | null | undefined, name: string) =>
  header?.split(";").map((c) => c.trim()).find((c) => c.startsWith(`${name}=`))?.slice(name.length + 1);

/* ── Sesión ─────────────────────────────────────────────────────────────── */

export interface AdminSession { email: string; sid: string; /** cuándo entró */ iat: number; exp: number }

// Sesiones cerradas con «Cerrar sesión»: una copia de esa cookie tampoco vale. En memoria (globalThis: lo comparten
// proxy.ts y las rutas); al publicar la web de nuevo se olvida, y ahí manda el vencimiento de la propia cookie.
const shared = globalThis as typeof globalThis & { __ksClosedSessions?: Map<string, number> };
const closed = () => (shared.__ksClosedSessions ??= new Map());
const MAX_CLOSED = 2_000;

function sealSession(s: Omit<AdminSession, "exp">, now: number) {
  const exp = Math.min(now + IDLE_MS, s.iat + MAX_SESSION_MS);
  return { value: seal("session", { ...s, pv: passPrint(), exp }), maxAge: Math.max(0, Math.floor((exp - now) / 1000)), exp };
}

/** Cookie de sesión nueva para un administrador que acaba de entrar. */
export const createAdminSession = (email: string, now = Date.now()) =>
  sealSession({ email, sid: crypto.randomBytes(16).toString("base64url"), iat: now }, now);

export function readSession(cookieHeader: string | null | undefined, now = Date.now()): AdminSession | null {
  const d = unseal("session", cookieValue(cookieHeader, ADMIN_COOKIE));
  if (!d || typeof d.exp !== "number" || typeof d.iat !== "number" || typeof d.sid !== "string" || typeof d.email !== "string") return null;
  if (d.exp <= now || d.iat + MAX_SESSION_MS <= now || d.pv !== passPrint() || closed().has(d.sid)) return null;
  return { email: d.email, sid: d.sid, iat: d.iat, exp: d.exp };
}

/** Correo del administrador si la cookie es válida; si no, null. */
export const readAdminSession = (cookieHeader: string | null | undefined): string | null => readSession(cookieHeader)?.email ?? null;

/** «Cerrar sesión» de verdad: esa sesión deja de valer en el servidor, no solo en este navegador. */
export function closeAdminSession(cookieHeader: string | null | undefined, now = Date.now()) {
  const s = readSession(cookieHeader, now);
  if (!s) return;
  const list = closed();
  if (list.size >= MAX_CLOSED) for (const [sid, until] of list) if (until <= now || list.size >= MAX_CLOSED) list.delete(sid);
  list.set(s.sid, s.iat + MAX_SESSION_MS);
}

/** Alarga la sesión mientras se usa el panel (como mucho una cookie nueva cada 10 min). Devuelve la misma respuesta. */
export function renewAdminSession<T extends NextResponse>(cookieHeader: string | null | undefined, res: T, now = Date.now()): T {
  const s = readSession(cookieHeader, now);
  if (!s || s.exp - now > IDLE_MS - RENEW_EVERY_MS) return res;
  const next = sealSession({ email: s.email, sid: s.sid, iat: s.iat }, now);
  if (next.exp - s.exp >= 60_000) setAdminCookie(res, ADMIN_COOKIE, next.value, next.maxAge);
  return res;
}

export function setAdminCookie(res: NextResponse, name: string, value: string, maxAge: number) {
  res.cookies.set(name, value, { httpOnly: true, secure: PROD, sameSite: "lax", path: "/", maxAge });
}

/* ── Equipo conocido ────────────────────────────────────────────────────── */

export interface AdminDevice { id: string; /** aquí ya se puso el código de 6 cifras y se pidió recordarlo */ trusted: boolean }

export function readDevice(cookieHeader: string | null | undefined, now = Date.now()): AdminDevice | null {
  const d = unseal("device", cookieValue(cookieHeader, DEVICE_COOKIE));
  if (!d || typeof d.id !== "string" || typeof d.exp !== "number" || d.exp <= now) return null;
  // Al cambiar la contraseña o la clave del segundo paso, todos los equipos vuelven a pedir el código.
  return { id: d.id, trusted: typeof d.t2 === "number" && d.t2 > now && d.pv === passPrint() };
}

/** Cookie que se deja al entrar bien. `trust`: no volver a pedir el código en este equipo durante 30 días. */
export function setDeviceCookie(res: NextResponse, cookieHeader: string | null | undefined, trust: boolean, now = Date.now()) {
  const old = unseal("device", cookieValue(cookieHeader, DEVICE_COOKIE));
  const known = readDevice(cookieHeader, now);
  const id = known?.id ?? crypto.randomBytes(12).toString("base64url");
  const t2 = trust ? now + TRUST_MS : known?.trusted ? old?.t2 : undefined;
  setAdminCookie(res, DEVICE_COOKIE, seal("device", { id, exp: now + DEVICE_MS, ...(t2 ? { t2, pv: passPrint() } : {}) }), DEVICE_MS / 1000);
}

/* ── Guardia de las rutas del panel ─────────────────────────────────────── */

/** Primera línea de cada ruta /api/admin-*: Response 401/403 si no hay sesión, o si la petición viene de OTRO sitio (un
 *  enlace o formulario ajeno no puede actuar con la sesión del admin, ni siquiera con un GET). */
export function assertAdmin(req: Request): Response | null {
  const site = req.headers.get("sec-fetch-site");
  if (site ? site !== "same-origin" && site !== "none" : !ownOrigin(req.headers)) {
    return Response.json({ success: false, error: "No autorizado." }, { status: 403 });
  }
  return readSession(req.headers.get("cookie"))
    ? null
    : Response.json({ success: false, error: "No autorizado." }, { status: 401 });
}
