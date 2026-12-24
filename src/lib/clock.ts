// Hora de verdad. Hay celulares con el reloj cambiado (se adelanta para ganar recompensas en algunos juegos): con él, el
// chat decía «Atendiendo ahora» de madrugada y ponía los mensajes de hoy en «Ayer».
let skew = 0;
const listeners = new Set<() => void>();
const TOLERANCE = 2 * 60_000;

/** Como Date.now(), corregido con la hora del servidor si ya se consultó (syncClock). */
export const realNow = () => Date.now() + skew;

/** Avisa cuando la corrección cambia. */
export const onClockChange = (cb: () => void) => { listeners.add(cb); return () => { listeners.delete(cb); }; };

/** Aplica la hora que dice el servidor (cabecera «Date»). Una diferencia pequeña no cuenta. */
export function setServerTime(date: string | null) {
  const off = Date.parse(date ?? "") - Date.now();
  const next = Number.isFinite(off) && Math.abs(off) > TOLERANCE ? off : 0;
  if (Math.abs(next - skew) < 1000) return;
  skew = next;
  listeners.forEach((cb) => cb());
}

/** Pregunta la hora a nuestra propia web (ningún otro sitio se entera). Sin conexión se queda la del aparato. */
export async function syncClock(): Promise<void> {
  try {
    const res = await fetch("/mi-pedido/app.webmanifest", { method: "HEAD", cache: "no-store" });
    if (res.ok) setServerTime(res.headers.get("date"));
  } catch { /* sin conexión */ }
}
