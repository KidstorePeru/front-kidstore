const API_URL = process.env.NEXT_PUBLIC_API_URL!;

// Token de sesión del usuario (lo entrega el backend al iniciar sesión o registrarse). Las rutas
// privadas del backend (perfil, contraseña, historial de pedidos) lo exigen.
export const TOKEN_KEY = "kidstore_token";

// Si el navegador no deja guardar (almacenamiento bloqueado o lleno), la sesión dura lo que la página abierta.
let unsaved: string | null = null;

export function getToken(): string | null {
  if (typeof window === "undefined") return null;
  if (unsaved) return unsaved;
  try {
    return localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setToken(token: string | null) {
  unsaved = null;
  try {
    if (token) localStorage.setItem(TOKEN_KEY, token);
    else localStorage.removeItem(TOKEN_KEY);
  } catch {
    unsaved = token;
  }
}

const pageIsEN = () => typeof document !== "undefined" && document.documentElement.lang === "en";
const offline = () => pageIsEN()
  ? "No connection. Check your internet and try again."
  : "Sin conexión. Revisa tu internet e inténtalo de nuevo.";
const serverDown = (status: number) => pageIsEN()
  ? `The server didn't respond (error ${status}). Try again in a moment.`
  : `El servidor no respondió (error ${status}). Inténtalo de nuevo en un momento.`;

const tooSlow = () => pageIsEN()
  ? "This is taking too long. Check your connection and try again."
  : "Está tardando demasiado. Revisa tu conexión e inténtalo de nuevo.";

/** Llamada al backend, sin cabeceras de más: con «Content-Type: application/json» o una propia, el navegador hace antes otra
 *  consulta pidiendo permiso, y en el celular es una ida y vuelta más por cada lectura. La clave x-api-key tampoco va: solo
 *  la pide /site-config, que lo lee el servidor de la web (lib/backend.ts), y así no sale en el código del navegador.
 *  Nunca espera para siempre: 20 s, o `timeoutMs` (el chat espera mensajes hasta 25 s: usa 35 s;
 *  enviar un pedido con su captura por una señal lenta: 90 s). `timedOut` distingue ese corte de uno pedido por la página. */
export async function api<T = unknown>(
  path: string,
  { timeoutMs = 20_000, signal, ...options }: RequestInit & { timeoutMs?: number } = {},
): Promise<{ data: T | null; error: string | null; status: number; code?: string; timedOut?: boolean }> {
  const token = getToken();
  const cut = new AbortController();
  let timedOut = false;
  const timer = setTimeout(() => { timedOut = true; cut.abort(); }, timeoutMs);
  const stop = () => cut.abort();
  if (signal?.aborted) cut.abort(); else signal?.addEventListener("abort", stop, { once: true });
  try {
    const res = await fetch(`${API_URL}${path}`, {
      ...options,
      signal: cut.signal,
      headers: {
        ...(/^(GET|HEAD)$/i.test(options.method ?? "GET") ? {} : { "Content-Type": "application/json" }),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...options.headers,
      },
    });

    const json = await res.json().catch(() => ({}));

    if (!res.ok) {
      return { data: null, error: json.error ?? json.message ?? serverDown(res.status), status: res.status, code: json.code };
    }

    return { data: json as T, error: null, status: res.status };
  } catch {
    // Sin conexión ("Failed to fetch", "Load failed"…): mensaje claro en el idioma de la página.
    return { data: null, error: timedOut ? tooSlow() : offline(), status: 0, timedOut };
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener("abort", stop);
  }
}
