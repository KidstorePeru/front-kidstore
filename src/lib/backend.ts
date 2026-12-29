import { NextResponse } from "next/server";

// Llamadas del servidor de Next (route handlers) al backend de Railway. El navegador no habla
// con estas rutas del backend directamente: así las claves de administrador nunca salen del
// servidor.
const BACKEND_URL = process.env.NEXT_PUBLIC_API_URL ?? "";
const API_KEY = process.env.NEXT_PUBLIC_API_KEY ?? "";
// Debe coincidir con ADMIN_SESSION_TOKEN del backend. Sin ella las rutas de admin se deniegan
// (nunca hay una clave por defecto).
const ADMIN_TOKEN = process.env.ADMIN_SESSION_TOKEN ?? "";

interface ProxyOptions {
  method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  body?: unknown;
  /** Añade x-admin-key (solo tras validar la sesión de admin con assertAdmin). */
  admin?: boolean;
  /** Respuesta JSON que se devuelve si el backend falla (además de success: false). */
  fallback?: Record<string, unknown>;
  /** Estado HTTP de esa respuesta de reserva (por defecto, el del backend o 502). */
  fallbackStatus?: number;
  headers?: Record<string, string>;
  timeoutMs?: number;
  /** Lo que contesta no se escribe en los registros, ni siquiera si falla (el código de TikTok de un cliente). */
  secret?: boolean;
}

/** Reenvía la petición al backend y devuelve su JSON (o `fallback` si falla). */
export async function proxyToBackend(path: string, opts: ProxyOptions = {}): Promise<NextResponse> {
  const { method = "GET", body, admin = false, fallback = {}, fallbackStatus, headers = {}, timeoutMs = 15_000, secret = false } = opts;
  const tag = `[proxy ${method} ${path}]`;
  const fail = (status: number, error?: string, code?: string, extra: Record<string, unknown> = {}) =>
    NextResponse.json({ success: false, ...fallback, ...extra, ...(error ? { error } : {}), ...(code ? { code } : {}) }, { status: fallbackStatus ?? status, headers });

  if (!BACKEND_URL) {
    console.error(tag, "NEXT_PUBLIC_API_URL no está configurada");
    return fail(500, "Backend no configurado.");
  }
  if (admin && !ADMIN_TOKEN) {
    console.error(tag, "ADMIN_SESSION_TOKEN no está configurada");
    return fail(500, "Panel de administración no configurado en el servidor.");
  }

  try {
    const res = await fetch(`${BACKEND_URL}${path}`, {
      method,
      headers: {
        "x-api-key": API_KEY,
        ...(admin ? { "x-admin-key": ADMIN_TOKEN } : {}),
        ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal: AbortSignal.timeout(timeoutMs),
      cache: "no-store",
    });
    const text = await res.text();
    let data: unknown = null;
    try {
      data = text ? JSON.parse(text) : {};
    } catch {
      console.error(tag, "respuesta no JSON del backend:", res.status, secret ? "" : text.slice(0, 300));
      return fail(502);
    }
    if (!res.ok) {
      console.error(tag, "error del backend:", res.status, secret ? "" : text.slice(0, 300));
      // `current` / `previous` / `total`: qué cambió mientras tanto (dos personas en el panel, reembolso repetido o de más).
      // `ask` / `title` / `confirm`: algo que hay que aceptar antes de seguir (un regalo que puede salir igual).
      // `tiktok` / `other`: en qué paso va el QR de TikTok, o qué pedido lo tiene ahora (nunca traen el enlace).
      const { error, code, current, previous, total, tiktok, other, ...rest } = (data ?? {}) as Record<string, unknown>;
      const asks = Object.fromEntries(["ask", "title", "confirm"].filter((k) => typeof rest[k] === "string").map((k) => [k, rest[k]]));
      return fail(res.status, typeof error === "string" ? error : undefined, typeof code === "string" ? code : undefined,
        { ...(current !== undefined ? { current } : {}), ...(previous !== undefined ? { previous } : {}), ...(typeof total === "number" ? { total } : {}),
          ...(tiktok && typeof tiktok === "object" ? { tiktok } : {}), ...(typeof other === "number" || typeof other === "string" ? { other } : {}), ...asks });
    }
    return NextResponse.json(data, { headers });
  } catch (err) {
    console.error(tag, "sin respuesta del backend:", err instanceof Error ? err.message : err);
    return fail(502, "No se pudo conectar con el servidor.");
  }
}

/** Id de una fila (pedido, reseña, reclamo): entero que cabe en la base. Uno mayor hacía fallar la consulta (error 500). */
export const isId = (v: unknown) => (typeof v === "string" || typeof v === "number") && /^\d{1,10}$/.test(String(v)) && Number(v) >= 1 && Number(v) <= 2_147_483_647;

/** Parámetros de la dirección que se reenvían al back: solo los de `rules`, y solo si tienen la forma esperada. Devuelve
 *  «?a=1&b=2» (o «» sin ninguno); null si alguno viene mal: mejor un error que una lista distinta de la que se pidió. */
export function forwardQuery(request: Request, rules: Record<string, RegExp>): string | null {
  const given = new URL(request.url).searchParams, out = new URLSearchParams();
  for (const [key, rule] of Object.entries(rules)) {
    const value = given.get(key)?.trim();
    if (!value) continue;
    if (!rule.test(value)) return null;
    out.set(key, value);
  }
  return out.size ? `?${out}` : "";
}

/** Tope de los envíos con capturas (hasta 6 fotos): el back corta en 25 MB y da su propio mensaje. */
export const IMAGES_BODY = 26 * 1024 * 1024;

/** Lee el cuerpo JSON (un objeto) de la petición; null si no es válido o pasa del tope. Se lee por partes: el tamaño que
 *  dice la cabecera puede faltar o mentir, y no hay que llenar la memoria del servidor para enterarse. */
export async function readJson(request: Request, maxBytes = 256 * 1024): Promise<Record<string, unknown> | null> {
  if (Number(request.headers.get("content-length") ?? 0) > maxBytes || !request.body) return null;
  const reader = request.body.getReader();
  const parts: Uint8Array[] = [];
  let size = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > maxBytes) { reader.cancel().catch(() => {}); return null; }
      parts.push(value);
    }
    const data: unknown = JSON.parse(Buffer.concat(parts).toString("utf8"));
    return data && typeof data === "object" && !Array.isArray(data) ? (data as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

/** Imagen privada del backend (comprobante, foto del chat, captura de una reseña) para el panel, tal cual. Solo fotos de
 *  verdad: un SVG abierto en una pestaña podría ejecutar código dentro de la web. Llamar siempre después de assertAdmin. */
export async function proxyImage(path: string, failText = "No se pudo cargar la imagen."): Promise<Response> {
  if (!BACKEND_URL || !ADMIN_TOKEN) return NextResponse.json({ success: false, error: "Backend no configurado." }, { status: 500 });
  try {
    const res = await fetch(`${BACKEND_URL}${path}`, {
      headers: { "x-api-key": API_KEY, "x-admin-key": ADMIN_TOKEN },
      signal: AbortSignal.timeout(20_000),
      cache: "no-store",
    });
    const type = (res.headers.get("content-type") ?? "").split(";")[0].trim().toLowerCase();
    if (!res.ok || !/^image\/(png|jpe?g|webp|gif|avif|heic|heif|bmp)$/.test(type)) {
      const json = type === "application/json" ? await res.json().catch(() => ({})) : (res.body?.cancel().catch(() => {}), {});
      const error = typeof json.error === "string" ? json.error : failText;
      return NextResponse.json({ success: false, error }, { status: res.ok ? 502 : res.status });
    }
    return new Response(await res.arrayBuffer(), {
      headers: { "Content-Type": type, "Content-Disposition": "inline", "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" },
    });
  } catch {
    return NextResponse.json({ success: false, error: "No se pudo conectar con el servidor." }, { status: 502 });
  }
}

/** Archivo del backend para descargar. Va pasando por partes, sin juntarlo aquí en memoria. null si no llegó un archivo (así
 *  nunca se descarga un mensaje de error con nombre de archivo). Llamar siempre después de assertAdmin. */
export async function proxyDownload(path: string): Promise<Response | null> {
  if (!BACKEND_URL || !ADMIN_TOKEN) return null;
  // El tope es hasta que empieza a llegar: con internet lento, la descarga puede tardar lo que haga falta.
  const late = new AbortController(), timer = setTimeout(() => late.abort(), 30_000);
  try {
    const res = await fetch(`${BACKEND_URL}${path}`, { headers: { "x-api-key": API_KEY, "x-admin-key": ADMIN_TOKEN }, signal: late.signal, cache: "no-store" });
    const name = /^attachment; filename="([\w.-]{1,80})"$/.exec(res.headers.get("content-disposition") ?? "")?.[1];
    if (!res.ok || !res.body || !name || res.headers.get("content-type") !== "application/octet-stream") {
      console.error(`[proxy GET ${path}]`, "no llegó un archivo:", res.status);
      res.body?.cancel().catch(() => {});
      return null;
    }
    return new Response(res.body, {
      headers: { "Content-Type": "application/octet-stream", "Content-Disposition": `attachment; filename="${name}"`, "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" },
    });
  } catch (err) {
    console.error(`[proxy GET ${path}]`, "sin respuesta del backend:", err instanceof Error ? err.message : err);
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export const badRequest = () =>
  NextResponse.json({ success: false, error: "Solicitud no válida." }, { status: 400 });
