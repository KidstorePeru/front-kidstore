// Lo que el chat manda, con un tope de tiempo: con la red colgada (ni responde ni falla) el navegador puede esperar varios
// minutos y el botón se quedaba en «Enviando…». Pasado el tope NO se sabe si el servidor lo guardó, y así se dice.
import { RELOAD_EVENT } from "../panel/api";

export { inDoubt, OFFLINE, UNSURE } from "../panel/api";

export const SHORT_MS = 25_000;
/** Con fotos, por una señal lenta. */
export const PHOTOS_MS = 120_000;
/** Lectura del chat: el servidor responde en 25 s como mucho y el proxy corta a los 40. */
export const READ_MS = 45_000;

/** `fetch` y su JSON. `late`: no respondió a tiempo · status 0: sin conexión. */
export async function call(url: string, init: RequestInit = {}, ms = SHORT_MS): Promise<{ status: number; ok: boolean; json: Record<string, unknown>; late: boolean }> {
  const cut = new AbortController();
  let late = false;
  const timer = setTimeout(() => { late = true; cut.abort(); }, ms);
  try {
    const res = await fetch(url, { ...init, signal: cut.signal });
    const json = await res.json().catch(() => null);
    if (late) return { status: 0, ok: false, json: {}, late };
    return { status: res.status, ok: res.ok, json: json && typeof json === "object" ? json : {}, late };
  } catch {
    return { status: 0, ok: false, json: {}, late };
  } finally {
    clearTimeout(timer);
  }
}

/** Espera un cambio que hace otra parte del panel; null = no respondió a tiempo. El reloj se para mientras hay una pregunta
 *  en pantalla («¿Cambiar igual?»): ahí quien tarda es la persona. */
export function inTime<T>(work: Promise<T>, ms = SHORT_MS): Promise<T | null> {
  const windows = () => document.querySelectorAll("dialog[open]").length, base = windows();
  let left = ms, at = Date.now();
  return new Promise((ok, no) => {
    const tick = setInterval(() => {
      const now = Date.now();
      if (windows() <= base) left -= now - at;
      at = now;
      if (left <= 0) { clearInterval(tick); ok(null); }
    }, 500);
    work.then(ok, no).finally(() => clearInterval(tick));
  });
}

/** Se vuelve a pedir ese pedido, para ver si el cambio llegó a guardarse. */
export const recheck = (dbId: string) => { window.dispatchEvent(new CustomEvent<string>(RELOAD_EVENT, { detail: dbId })); };
