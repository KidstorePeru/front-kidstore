import crypto from "node:crypto";

// Sesión de administrador: cookie httpOnly firmada con HMAC-SHA256. Vive solo
// en el servidor (route handlers) — el navegador nunca ve el secreto ni puede
// forjar la cookie. Sustituye a la comprobación de contraseña en el cliente,
// que enviaba NEXT_PUBLIC_ADMIN_PASS dentro del bundle de JS a cada visitante.

export const ADMIN_COOKIE = "kidstore_admin";
const MAX_AGE_S = 8 * 60 * 60; // 8 h

// En Railway hay que definir ADMIN_AUTH_SECRET. Sin él usamos un valor fijo
// solo para desarrollo local (las sesiones no son seguras en ese caso).
const SECRET =
  process.env.ADMIN_AUTH_SECRET ||
  (process.env.NODE_ENV === "production"
    ? "" // en prod obligamos a configurarlo (firma vacía -> todo inválido)
    : "dev-only-insecure-admin-secret");

if (process.env.NODE_ENV === "production" && !process.env.ADMIN_AUTH_SECRET) {
  console.warn("[adminSession] ADMIN_AUTH_SECRET no configurado — el login de admin fallará.");
}

const b64url = (b: Buffer | string) =>
  Buffer.from(b).toString("base64url");

function sign(payload: string): string {
  return crypto.createHmac("sha256", SECRET).update(payload).digest("base64url");
}

// Huella de la contraseña actual del panel: si se cambia ADMIN_PASSWORD en Railway, todas las
// sesiones abiertas dejan de valer (también una cookie robada).
const ADMIN_PASS = process.env.ADMIN_PASSWORD || process.env.NEXT_PUBLIC_ADMIN_PASS || "";
const passPrint = () => crypto.createHash("sha256").update(`kidstore-admin:${ADMIN_PASS}`).digest("base64url").slice(0, 16);

/** Genera el valor de la cookie de sesión para un admin ya autenticado. */
export function createAdminSession(email: string): { value: string; maxAge: number } {
  const body = JSON.stringify({ email, pv: passPrint(), exp: Date.now() + MAX_AGE_S * 1000 });
  const payload = b64url(body);
  return { value: `${payload}.${sign(payload)}`, maxAge: MAX_AGE_S };
}

/** Devuelve el email del admin si la cookie es válida y no ha expirado; si no, null. */
export function readAdminSession(cookieHeader: string | null | undefined): string | null {
  if (!SECRET || !cookieHeader) return null;
  const raw = cookieHeader
    .split(";")
    .map((c) => c.trim())
    .find((c) => c.startsWith(`${ADMIN_COOKIE}=`))
    ?.slice(ADMIN_COOKIE.length + 1);
  if (!raw) return null;

  const [payload, mac] = raw.split(".");
  if (!payload || !mac) return null;

  // Resúmenes SHA-256 (mismo largo siempre): sin errores ni pistas por el tamaño.
  const digest = (s: string) => crypto.createHash("sha256").update(s).digest();
  if (!crypto.timingSafeEqual(digest(mac), digest(sign(payload)))) return null;

  try {
    const { email, exp, pv } = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
    if (typeof exp !== "number" || exp < Date.now()) return null;
    if (pv !== passPrint()) return null;
    return typeof email === "string" ? email : null;
  } catch {
    return null;
  }
}

/** Guard para los proxies de admin. Devuelve una Response 401/403 si no hay sesión o si la
 *  petición viene de OTRO sitio (un enlace o formulario ajeno no puede actuar con la sesión del
 *  admin, ni siquiera con un GET). */
export function assertAdmin(req: Request): Response | null {
  const site = req.headers.get("sec-fetch-site");
  if (site && site !== "same-origin" && site !== "none") {
    return Response.json({ success: false, error: "No autorizado." }, { status: 403 });
  }
  return readAdminSession(req.headers.get("cookie"))
    ? null
    : Response.json({ success: false, error: "No autorizado." }, { status: 401 });
}
