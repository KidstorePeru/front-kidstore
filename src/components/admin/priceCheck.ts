// Revisión de precios de un pedido (dic 2026). Los pedidos se crean por una API pública: el precio de
// cada producto lo manda el navegador del cliente y podría venir alterado. Aquí se compara con el
// catálogo de hoy usando las mismas reglas del carrito (lib/cartRefresh.ts → currentOf).
// Ojo: un precio del catálogo puede haber cambiado de verdad desde el pedido (por eso el aviso dice
// "distinto al catálogo de hoy" y no "manipulado").
import type { CartItem } from "@/context/CartContext";
import { currentOf } from "@/lib/cartRefresh";
import { autoConfirmNote, type AutoTarget } from "@/lib/autoOrders";

export interface PriceCheckItem { slug: string; name: string; price: number; quantity: number }
export interface OrderPriceCheck {
  /** Precio de hoy en el catálogo de cada producto si NO coincide con el del pedido (null = coincide o no se puede revisar). */
  catalog: (number | null)[];
  /** Cuántos productos tienen un precio distinto al catálogo. */
  flagged: number;
  /** El total no es la suma de los productos (en dólares: es bastante menor que lo que cobra la web por ese método). */
  totalMismatch: boolean;
}

const TOLERANCE = 0.05;
/** Quien abre la ventana de pago conserva ese precio aunque la oferta termine mientras paga: se acepta también el
 *  precio de media hora antes del pedido. */
const PAYING_MS = 30 * 60_000;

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

/** Robux comprados con solo el usuario que el equipo pasó a «Vía Cuenta»: conservan el precio que el cliente pagó. */
function movedPrice(it: PriceCheckItem, at: number): number | null {
  const n = it.slug.match(/^cuenta-(\d+)-robux$/)?.[1];
  return n ? catalogPrice({ ...it, slug: `usuario-${n}-robux` }, at) : null;
}

/** Compara los precios de un pedido con el catálogo. `createdAt` = fecha del pedido (para los productos
 *  con fecha de fin: si se vendían ese día, se revisan con su precio de catálogo). `paid` = pago ya confirmado: solo
 *  entonces pudo pasar a «Vía Cuenta» (antes, ese precio más bajo sí sería raro). */
export function checkOrderPrices(items: PriceCheckItem[], total: number, currency: string, createdAt: string, method = "", paid = false): OrderPriceCheck {
  const parsed = Date.parse(createdAt);
  const at = Number.isNaN(parsed) ? Date.now() : parsed;
  const catalog = items.map((it) => {
    const p = catalogPrice(it, at);
    const ok = (q: number | null) => q != null && Math.abs(q - it.price) <= TOLERANCE;
    if (p == null || ok(p) || ok(catalogPrice(it, at - PAYING_MS))) return null;
    const moved = paid ? movedPrice(it, at) : null;
    return ok(moved) ? null : p;
  });
  const sum = items.reduce((a, i) => a + (i.price || 0) * (i.quantity || 0), 0);
  const totalMismatch = (currency || "PEN").toUpperCase() === "PEN"
    ? Math.abs((total || 0) - sum) > TOLERANCE
    : (total || 0) < usdTotal(sum, method) * 0.9; // el tipo de cambio se mueve: solo se avisa si falta más del 10 %
  return { catalog, flagged: catalog.filter((p) => p != null).length, totalMismatch };
}

/** Lo que cobra la web en dólares por esa suma en soles (mismas cuentas que calcBreakdown en CheckoutPageClient). */
function usdTotal(sum: number, method: string): number {
  const usd = sum * 0.269;
  return method.toLowerCase() === "paypal" ? usd * (1 + 0.26 * 0.269) * 1.054 + 0.30 : usd;
}

interface PayableOrder {
  items: { itemId?: number; slug?: string; name: string; price?: number; quantity: number }[];
  total: number; currency: string; createdAt: string; paymentMethod: string; autoReady?: number; autoTargets?: AutoTarget[];
  deliveredAt?: string | null; refundedAt?: string | null;
}

/** Lo que no cuadra en los precios de un pedido, en una frase (null = todo bien). */
export function priceWarning(o: PayableOrder): string | null {
  const items = o.items.map((i) => ({ slug: i.slug ?? "", name: i.name, price: i.price ?? 0, quantity: i.quantity }));
  const c = checkOrderPrices(items, o.total, o.currency, o.createdAt, o.paymentMethod);
  const parts = c.catalog.flatMap((p, i) => (p == null ? [] : [`«${items[i].name}» va a S/ ${items[i].price.toFixed(2)} y hoy cuesta S/ ${p.toFixed(2)}`]));
  if (c.totalMismatch) parts.push(o.currency === "USD" ? "el total en dólares es menor que el que cobra la web" : "el total no es la suma de los productos");
  return parts.length ? `${parts.join("; ")}.` : null;
}

/** Pregunta antes de confirmar un pago con un solo toque: solo si algo no cuadra o si se va a comprar una recarga
 *  (no se puede deshacer). null = no hace falta preguntar. */
export function confirmPaymentQuestion(o: PayableOrder, money: string): string | null {
  const warn = priceWarning(o), auto = autoConfirmNote(o);
  if (!warn && !auto) return null;
  return [
    `¿Confirmar el pago? Hazlo solo si ya viste ${money} en tu cuenta.`,
    warn && `⚠ Revisa el precio: ${warn}`,
    auto,
  ].filter(Boolean).join("\n\n");
}
