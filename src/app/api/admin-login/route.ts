import { NextResponse } from "next/server";
import crypto from "node:crypto";
import { ADMIN_COOKIE, createAdminSession } from "@/lib/adminSession";

export const dynamic = "force-dynamic";

// Credenciales solo del servidor. Se aceptan las variables nuevas y, de forma
// transitoria, las antiguas NEXT_PUBLIC_* para no romper el acceso mientras se
// renombran en Railway. Conviene quitar el fallback NEXT_PUBLIC_* una vez hecho.
const ADMIN_EMAIL = (
  process.env.ADMIN_EMAIL ||
  process.env.NEXT_PUBLIC_ADMIN_EMAIL ||
  ""
).trim().toLowerCase();
const ADMIN_PASSWORD =
  process.env.ADMIN_PASSWORD || process.env.NEXT_PUBLIC_ADMIN_PASS || "";

if (!process.env.ADMIN_PASSWORD && process.env.NEXT_PUBLIC_ADMIN_PASS) {
  console.warn("[admin-login] Se está usando NEXT_PUBLIC_ADMIN_PASS: crea ADMIN_EMAIL / ADMIN_PASSWORD en Railway y borra las NEXT_PUBLIC_ADMIN_*.");
}

// Resúmenes SHA-256 (mismo largo): no revela el largo de la contraseña.
function safeEqual(a: string, b: string): boolean {
  const digest = (s: string) => crypto.createHash("sha256").update(s).digest();
  return crypto.timingSafeEqual(digest(a), digest(b));
}

// Freno a la fuerza bruta (en memoria; Railway corre una sola instancia): 5 fallos por IP en
// 15 min bloquean esa IP 15 min, y 30 fallos en total en 15 min frenan a todos (ataque desde
// muchas IP). Cada fallo además tarda un poco en responder.
const WINDOW_MS = 15 * 60 * 1000;
const MAX_PER_IP = 5;
const MAX_GLOBAL = 30;
const fails = new Map<string, { count: number; resetAt: number }>();
let globalFails = { count: 0, resetAt: 0 };

function clientIp(req: Request): string {
  // Railway añade la IP real al final de X-Forwarded-For (lo anterior lo puede escribir cualquiera).
  const xff = (req.headers.get("x-forwarded-for") || "").split(",").map((s) => s.trim()).filter(Boolean);
  return xff[xff.length - 1] || req.headers.get("x-real-ip") || "local";
}
function blocked(ip: string): number {
  const now = Date.now();
  const f = fails.get(ip);
  if (f && f.resetAt > now && f.count >= MAX_PER_IP) return f.resetAt - now;
  if (globalFails.resetAt > now && globalFails.count >= MAX_GLOBAL) return globalFails.resetAt - now;
  return 0;
}
function noteFail(ip: string) {
  const now = Date.now();
  const f = fails.get(ip);
  if (!f || f.resetAt <= now) fails.set(ip, { count: 1, resetAt: now + WINDOW_MS });
  else f.count += 1;
  if (globalFails.resetAt <= now) globalFails = { count: 0, resetAt: now + WINDOW_MS };
  globalFails.count += 1;
  if (fails.size > 5000) for (const [k, v] of fails) if (v.resetAt <= now) fails.delete(k);
}

export async function POST(request: Request) {
  const ip = clientIp(request);
  const wait = blocked(ip);
  if (wait > 0) {
    return NextResponse.json(
      { success: false, error: `Demasiados intentos fallidos. Espera ${Math.ceil(wait / 60000)} min e inténtalo de nuevo.` },
      { status: 429, headers: { "Retry-After": String(Math.ceil(wait / 1000)) } },
    );
  }
  let email = "";
  let password = "";
  try {
    const body = await request.json();
    email = String(body?.email ?? "").trim().toLowerCase();
    password = String(body?.password ?? "");
  } catch {
    return NextResponse.json({ success: false, error: "Solicitud inválida." }, { status: 400 });
  }

  if (!email || !password) {
    return NextResponse.json({ success: false, error: "Correo y contraseña son requeridos." }, { status: 400 });
  }

  if (!ADMIN_EMAIL || !ADMIN_PASSWORD) {
    console.error("[admin-login] ADMIN_EMAIL / ADMIN_PASSWORD no configurados.");
    return NextResponse.json({ success: false, error: "Login no configurado en el servidor." }, { status: 500 });
  }

  const ok = safeEqual(email, ADMIN_EMAIL) && safeEqual(password, ADMIN_PASSWORD);
  if (!ok) {
    noteFail(ip);
    console.warn(`[admin-login] Intento fallido de acceso al panel (IP ${ip}).`);
    await new Promise((r) => setTimeout(r, 600));
    return NextResponse.json({ success: false, error: "Credenciales incorrectas." }, { status: 401 });
  }
  fails.delete(ip);

  const { value, maxAge } = createAdminSession(ADMIN_EMAIL);
  const res = NextResponse.json({
    success: true,
    admin: { email: ADMIN_EMAIL, name: "Administrador", role: "owner" },
  });
  res.cookies.set(ADMIN_COOKIE, value, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge,
  });
  return res;
}
