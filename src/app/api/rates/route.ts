import { NextResponse } from "next/server";
import { usdRate } from "@/lib/usdRate";

export const dynamic = "force-dynamic";

// Con él se calcula lo que paga quien usa PayPal o Binance. `live` = false avisa de que es el de reserva: ese no se guarda en
// ningún lado, para que el navegador vuelva a preguntar.
export async function GET() {
  const { usd, live, fresh } = await usdRate();
  const cache = !live ? "no-store" : fresh ? "public, max-age=3600, stale-while-revalidate=86400" : "public, max-age=60";
  return NextResponse.json({ USD: usd, live }, { headers: { "Cache-Control": cache } });
}
