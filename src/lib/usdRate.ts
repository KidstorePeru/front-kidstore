// Tipo de cambio soles → dólares en el servidor de la web. Se pregunta fuera cada 6 h (no por cada visitante) y el último
// valor bueno queda en memoria: si ese servicio falla, se sigue cobrando con él y no con el de reserva.
import { USD_FALLBACK, validUsdRate } from "./rates";

const SOURCE = "https://open.er-api.com/v6/latest/PEN";
const FRESH_MS = 6 * 60 * 60_000;
const RETRY_MS = 60_000;

interface Saved { rate: number | null; at: number; failedAt: number; asking: Promise<void> | null }
// En globalThis: cada ruta puede cargar su propia copia de este archivo.
const store = globalThis as typeof globalThis & { ksUsdRate?: Saved };

async function ask(saved: Saved, now: number) {
  try {
    const res = await fetch(SOURCE, { cache: "no-store", signal: AbortSignal.timeout(6_000) });
    const rate = res.ok ? validUsdRate((await res.json())?.rates?.USD) : null;
    if (rate) Object.assign(saved, { rate, at: now, failedAt: 0 }); else saved.failedAt = now;
  } catch { saved.failedAt = now; }
}

/** `live` = false: nunca hubo un valor de verdad y va el de reserva. `fresh`: tiene menos de 6 h. */
export async function usdRate(now = Date.now()): Promise<{ usd: number; live: boolean; fresh: boolean }> {
  const saved = (store.ksUsdRate ??= { rate: null, at: 0, failedAt: 0, asking: null });
  const isFresh = () => saved.rate != null && now - saved.at < FRESH_MS;
  if (!isFresh() && now - saved.failedAt >= RETRY_MS) {
    saved.asking ??= ask(saved, now).finally(() => { saved.asking = null; });
  }
  // Con un valor anterior nadie espera: se usa ese y el nuevo queda para la siguiente visita.
  if (saved.rate == null && saved.asking) await saved.asking;
  return { usd: saved.rate ?? USD_FALLBACK, live: saved.rate != null, fresh: isFresh() };
}
