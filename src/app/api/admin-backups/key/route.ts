import { NextResponse } from "next/server";
import { adminCredentials, assertAdmin, readDevice, safeEqual } from "@/lib/adminSession";
import { proxyToBackend, readJson } from "@/lib/backend";
import { alertOwner } from "@/lib/loginAlert";
import { clientIp, deviceName, ipKey, loginGuard } from "@/lib/loginGuard";

// Código de recuperación de los respaldos: abre todos los datos de la tienda, así que además de la sesión pide otra vez la
// contraseña. Los fallos cuentan junto con los de la entrada al panel: esta ruta no sirve para adivinarla con más intentos.
export const dynamic = "force-dynamic";

const FAIL_MS = 700; // igual que la entrada: todo fallo tarda lo mismo
const reply = (status: number, error: string, code?: string, headers?: HeadersInit) => NextResponse.json({ success: false, error, ...(code ? { code } : {}) }, { status, headers });

export async function POST(request: Request) {
  const unauth = assertAdmin(request);
  if (unauth) return unauth;
  const started = Date.now(), ip = clientIp(request.headers).slice(0, 64), known = readDevice(request.headers.get("cookie"));
  const key = known ? `equipo:${known.id}` : `ip:${ipKey(ip)}`, guard = loginGuard();
  // Se cuenta antes de esperar nada (si no, mil a la vez pasan todos) y se devuelve si no era un error.
  const turn = guard.take(key, !!known);
  if (turn.wait > 0) return reply(429, `Demasiados intentos fallidos. Espera ${Math.ceil(turn.wait / 60_000)} min e inténtalo de nuevo.`, "LOCKED", { "Retry-After": String(Math.ceil(turn.wait / 1000)) });

  const body = await readJson(request, 4 * 1024), given = typeof body?.password === "string" ? body.password : "", { password } = adminCredentials();
  if (!given || !password) {
    guard.giveBack(turn);
    return password ? reply(400, "Escribe tu contraseña del panel.") : reply(500, "El acceso no está configurado en el servidor.");
  }
  if (!safeEqual(given, password)) {
    console.warn(`[admin-backups] Contraseña equivocada al pedir el código de recuperación (IP ${ip}).`);
    if (guard.wait(key, !!known) > 0) alertOwner("blocked", ip, deviceName(request.headers.get("user-agent")), "inside");
    const left = guard.left(key);
    await new Promise((r) => setTimeout(r, Math.max(0, started + FAIL_MS - Date.now())));
    // 403 y no 401: el panel toma un 401 por una sesión vencida.
    return reply(403, `Esa no es la contraseña del panel.${left === 0 ? " Era el último intento: espera 15 min." : left <= 2 ? ` Te queda${left === 1 ? "" : "n"} ${left} intento${left === 1 ? "" : "s"}.` : ""}`, "BAD_PASSWORD");
  }
  guard.giveBack(turn);
  return proxyToBackend("/admin/backups/key", { admin: true });
}
