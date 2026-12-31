// Identidad y cantidad de una línea del carrito (sin React: también lo usan las reglas de «Comprar de nuevo»).
import type { CartItem } from "@/context/CartContext";
import { TIKTOK_MAX_COINS, tiktokCoins } from "@/lib/tiktok";

/** Identidad de una línea del carrito: el producto + los datos para los que se compró (UID, Epic ID,
 *  meses…). El mismo paquete para dos cuentas distintas son dos líneas (antes se juntaban y se perdía
 *  un dato). Los regalos de la tienda siguen siendo una línea por objeto. */
export function lineKey(item: Pick<CartItem, "slug" | "orderData" | "tabLabel">): string {
  if (item.tabLabel === "Tienda") return item.slug;
  const od = item.orderData ?? {};
  const sig = (["user", "gameName", "platform", "months", "uid", "server", "link"] as const)
    .map(k => String(od[k] ?? "").trim()).join("|");
  return sig.replace(/\|/g, "") ? `${item.slug}#${sig}` : item.slug;
}

/** La línea del carrito con esos mismos datos. Las guardadas antes de que un juego preguntara con qué se inicia sesión no lo
 *  dicen: si lo demás es igual, es la misma. */
export function sameLine<T extends Pick<CartItem, "slug" | "orderData" | "tabLabel">>(cart: T[], item: Pick<CartItem, "slug" | "orderData" | "tabLabel">): T | undefined {
  const key = lineKey(item), platform = item.orderData?.platform;
  return cart.find((i) => lineKey(i) === key)
    ?? (platform ? cart.find((i) => !i.orderData?.platform && lineKey({ ...i, orderData: { ...i.orderData, platform } }) === key) : undefined);
}
/** «Comprar ahora» corrige lo que ya está en el carrito: la línea de esa misma cuenta (aunque ahora diga que entra con otra
 *  cosa) y, si no hay, la primera de ese producto. Sin mirar antes la cuenta se pisaría la de otra persona. */
export function lineToFix<T extends Pick<CartItem, "slug" | "orderData" | "tabLabel">>(cart: T[], item: Pick<CartItem, "slug" | "orderData" | "tabLabel">): T | undefined {
  const bare = (i: Pick<CartItem, "slug" | "orderData" | "tabLabel">) => lineKey({ ...i, orderData: { ...i.orderData, platform: undefined } });
  return sameLine(cart, item) ?? cart.find((i) => bare(i) === bare(item)) ?? cart.find((i) => i.slug === item.slug);
}

// Los objetos de la tienda diaria de Fortnite (tabLabel "Tienda") se regalan de uno en uno:
// una sola unidad por objeto. Para volver a comprarlo hay que cerrar antes ese pedido.
// Pase Booyah y tarjetas de Free Fire: uno por cuenta (repetidos en la misma, el segundo se pierde). Para otra cuenta se
// agrega al carrito con su ID: es otra línea («Comprar ahora», en cambio, corrige el ID de la que ya está).
// Pases de Brawl Stars: también uno por cuenta, pero la línea no dice de qué cuenta es: para otra, otro pedido.
const ONE_PER_ACCOUNT = /^(ff-(pase-booyah|tarjeta-(semanal|mensual))|brawl-pass(-plus)?|brawl-cup-pro-pass)$/;
// Monedas de TikTok: hasta donde llega el tope por pedido (la suma de todas sus líneas la mira checkout/tiktokCart.ts).
export function maxQuantity(item: Pick<CartItem, "tabLabel" | "slug">): number {
  const coins = tiktokCoins(item.slug);
  if (coins) return Math.max(1, Math.floor(TIKTOK_MAX_COINS / coins));
  return item.tabLabel === "Tienda" || ONE_PER_ACCOUNT.test(item.slug) ? 1 : Infinity;
}
