// Reglas de un carrito con Monedas de TikTok, las mismas que revisa el servidor al crear el pedido (códigos TIKTOK_*): van
// solas, para un solo usuario y hasta TIKTOK_MAX_COINS sumando todo. Se avisa antes de que el cliente ponga su dinero.
import type { CartItem } from "@/context/CartContext";
import { TIKTOK_MAX_COINS, tiktokCoins, tiktokUser } from "@/lib/tiktok";

type Line = Pick<CartItem, "slug" | "quantity" | "orderData">;
type Issue = "alone" | "user" | "max";

/** También decide las formas de pago: estas monedas se pagan solo en soles. */
export const hasTiktok = (items: readonly Pick<CartItem, "slug">[]) => items.some((i) => tiktokCoins(i.slug) > 0);

export function tiktokIssue(items: readonly Line[]): Issue | null {
  if (!hasTiktok(items)) return null;
  if (items.some((i) => !tiktokCoins(i.slug))) return "alone";
  // Sin usuario no cuenta como otro: a esa línea le falta el dato y se dice aparte (itemDetails: missingData).
  if (new Set(items.map((i) => tiktokUser(i.orderData?.gameName)).filter(Boolean)).size > 1) return "user";
  return items.reduce((n, i) => n + tiktokCoins(i.slug) * i.quantity, 0) > TIKTOK_MAX_COINS ? "max" : null;
}

const MAX = [TIKTOK_MAX_COINS.toLocaleString("de-DE"), TIKTOK_MAX_COINS.toLocaleString("en-US")] as const;
export const MAX_NOTE: readonly [string, string] = [`Máximo ${MAX[0]} Monedas por pedido.`, `Maximum ${MAX[1]} Coins per order.`];

/** `add`: al agregarlas desde su página; `short`: junto al producto en el carrito; `full`: junto al botón de pagar. */
export const TIKTOK_TEXT: Record<Issue, Record<"add" | "short" | "full", readonly [string, string]>> = {
  alone: {
    add: ["Las Monedas de TikTok van en un pedido aparte. Termina primero la compra que tienes en el carrito, o vacíalo, y agrégalas después.",
          "TikTok Coins need their own order. Finish the purchase in your cart first, or empty it, and add them afterwards."],
    short: ["Va en un pedido aparte: no se puede pagar junto con otros productos", "It needs its own order: it can't be paid together with other products"],
    full: ["Las Monedas de TikTok van en un pedido aparte. Quítalas, o quita los demás productos, y haz otro pedido con el resto.",
           "TikTok Coins need their own order. Remove them, or remove the other products, and place another order for the rest."],
  },
  user: {
    add: ["Ya tienes en el carrito Monedas para otro usuario. Un pedido es para uno solo: haz otro pedido para esta cuenta.",
          "You already have Coins for another username in your cart. An order is for a single one: place another order for this account."],
    short: ["Un pedido, un solo usuario de TikTok: quita las del otro", "One order, one TikTok username: remove the other one"],
    full: ["Un pedido de Monedas de TikTok es para un solo usuario. Quita las del otro y haz otro pedido para esa cuenta.",
           "A TikTok Coins order is for a single username. Remove the other one and place another order for that account."],
  },
  max: {
    add: [`${MAX_NOTE[0]} Cuenta también las que ya tienes en el carrito.`, `${MAX_NOTE[1]} The ones already in your cart count too.`],
    short: [`${MAX_NOTE[0]} Baja la cantidad o quita una`, `${MAX_NOTE[1]} Lower the quantity or remove one`],
    full: [`El máximo es ${MAX[0]} Monedas de TikTok por pedido. Baja la cantidad o quita una para continuar.`,
           `The maximum is ${MAX[1]} TikTok Coins per order. Lower the quantity or remove one to continue.`],
  },
};
