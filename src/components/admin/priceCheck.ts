// Revisión de precios de un pedido (dic 2026). Los pedidos se crean por una API pública: el precio de
// cada producto lo manda el navegador del cliente y podría venir alterado. Aquí se compara con el
// catálogo de hoy usando las mismas reglas del carrito (lib/cartRefresh.ts → currentOf).
// Ojo: un precio del catálogo puede haber cambiado de verdad desde el pedido (por eso el aviso dice
// "distinto al catálogo de hoy" y no "manipulado").
import type { CartItem } from "@/context/CartContext";
import { currentOf } from "@/lib/cartRefresh";

export interface PriceCheckItem { slug: string; name: string; price: number; quantity: number }
export interface OrderPriceCheck {
  /** Precio de hoy en el catálogo de cada producto si NO coincide con el del pedido (null = coincide o no se puede revisar). */
  catalog: (number | null)[];
  /** Cuántos productos tienen un precio distinto al catálogo. */
  flagged: number;
  /** Solo pedidos en soles: el total no es la suma de los productos. */
  totalMismatch: boolean;
}

const TOLERANCE = 0.05;

/** Regalos de la tienda diaria de Fortnite (id "v2:/…" de fortnite-api.com): su precio sale de la
 *  tienda del día, no del catálogo, así que no se revisan. */
const isShopGift = (slug: string) => /^v2:/i.test(slug) || slug.includes("/");

/** Precio unitario de hoy en el catálogo (en soles); null si ya no está o no se puede saber. */
export function catalogPrice(it: PriceCheckItem, at: number): number | null {
  if (!it.slug || isShopGift(it.slug)) return null;
  const base: CartItem = {
    slug: it.slug, name: it.name, img: "", price: it.price, priceOld: it.price,
    region: "", format: "", quantity: it.quantity, tabLabel: "",
  };
  // Club vía Xbox: el precio depende de los meses, que en el pedido solo van en el nombre
  // ("… · Vía Xbox · 3 Meses"). Se busca la opción cuyo nombre coincide; si ninguna, no se revisa.
  if (it.slug === "club-xbox") {
    for (let months = 1; months <= 24; months++) {
      for (const EN of [false, true]) {
        const cur = currentOf({ ...base, orderData: { months } }, EN, at);
        if (cur && cur.name === it.name) return cur.price;
      }
    }
    return null;
  }
  return currentOf(base, false, at)?.price ?? null;
}

/** Compara los precios de un pedido con el catálogo. `createdAt` = fecha del pedido (para los productos
 *  con fecha de fin: si se vendían ese día, se revisan con su precio de catálogo). */
export function checkOrderPrices(items: PriceCheckItem[], total: number, currency: string, createdAt: string): OrderPriceCheck {
  const parsed = Date.parse(createdAt);
  const at = Number.isNaN(parsed) ? Date.now() : parsed;
  const catalog = items.map((it) => {
    const p = catalogPrice(it, at);
    return p != null && Math.abs(p - it.price) > TOLERANCE ? p : null;
  });
  const sum = items.reduce((a, i) => a + (i.price || 0) * (i.quantity || 0), 0);
  // En dólares (PayPal / Binance) el total lleva conversión y comisiones: no se compara.
  const totalMismatch = (currency || "PEN").toUpperCase() === "PEN" && Math.abs((total || 0) - sum) > TOLERANCE;
  return { catalog, flagged: catalog.filter((p) => p != null).length, totalMismatch };
}
