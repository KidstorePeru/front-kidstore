import { NextResponse } from "next/server";
import { USD_FALLBACK, validUsdRate } from "@/lib/rates";

// Tipo de cambio soles → dólares. Lo pide el servidor (una vez cada 6 h para toda la web), no cada visitante, y solo se
// acepta un valor razonable: con él se calcula lo que paga quien usa PayPal o Binance.
export async function GET() {
  let usd = USD_FALLBACK;
  try {
    const res = await fetch("https://open.er-api.com/v6/latest/PEN", { next: { revalidate: 21_600 }, signal: AbortSignal.timeout(6_000) });
    usd = validUsdRate((await res.json())?.rates?.USD) ?? USD_FALLBACK;
  } catch { /* sin conexión con ese servicio: vale el de reserva */ }
  return NextResponse.json({ USD: usd }, { headers: { "Cache-Control": "public, max-age=3600, stale-while-revalidate=86400" } });
}
