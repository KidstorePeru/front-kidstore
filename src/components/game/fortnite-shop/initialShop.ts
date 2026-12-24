// Solo en el servidor: la tienda de hoy para el HTML de /games/fortnite. Usa la misma ruta que el navegador
// (/api/fortnite-shop), así que valen sus reglas: copia de hoy, reintentos y nunca la de ayer sin avisar.
import { GET } from "@/app/api/fortnite-shop/route";
import { SHOP_LANGS } from "./i18n";
import { buildShop } from "./model";
import { slimShop, type SlimShop } from "./slim";

const WAIT_MS = 2000; // si el proveedor tarda más, la página sale igual y la tienda la pide el navegador
const MEMO_MS = 60_000;
let memo: { shop: SlimShop; at: number } | null = null;

export async function initialShop(): Promise<SlimShop | null> {
  const now = Date.now();
  if (memo && now - memo.at < MEMO_MS && Date.parse(memo.shop.date) >= new Date(now).setUTCHours(0, 0, 0, 0)) return memo.shop;
  try {
    const t = SHOP_LANGS.es;
    const res = await GET(new Request(`http://localhost/api/fortnite-shop?language=${t.apiLang}`, { signal: AbortSignal.timeout(WAIT_MS) }));
    if (!res.ok) return null;
    const { data, _stale } = await res.json();
    const shop = slimShop(buildShop(data.entries, t, { date: data.date }), data.date, Boolean(_stale));
    if (!shop.sections.length) return null;
    if (!shop.stale) memo = { shop, at: now };
    return shop;
  } catch {
    return null;
  }
}
