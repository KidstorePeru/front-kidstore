/** Soles → dólares si no se puede consultar el tipo de cambio. */
export const USD_FALLBACK = 0.269;

/** Un tipo de cambio creíble (entre S/ 2.60 y S/ 5.00 por dólar) o null. */
export const validUsdRate = (v: unknown): number | null =>
  typeof v === "number" && Number.isFinite(v) && v >= 0.2 && v <= 0.385 ? v : null;
