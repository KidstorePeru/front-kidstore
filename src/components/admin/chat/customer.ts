// Ficha breve de un cliente con los pedidos que el panel ya tiene (sin notas ni datos nuevos).
import { cleanText, waPhone } from "../orderFields";
import { UNPAID, type ChatOrder } from "./types";

export interface CustomerCard {
  total: number;
  /** Pagados de verdad: confirmados o entregados. */
  paid: number;
  rejected: number;
  refunded: number;
  /** Los demás pedidos, del más nuevo al más viejo. */
  others: ChatOrder[];
  /** El mismo teléfono o el mismo dato del juego (ID, usuario…) en pedidos de OTRO correo. */
  shared: { order: ChatOrder; what: string }[];
}

const LINK_KEYS = ["uid", "gameName", "epicUser", "gameAccount", "user"];
/** Datos con los que se reconoce a la misma persona: teléfono y cuentas de juego. */
function marks(o: ChatOrder): Map<string, string> {
  const out = new Map<string, string>(), phone = waPhone(o.phone);
  if (phone) out.set(`tel:${phone}`, "mismo teléfono");
  for (const src of [o.formData ?? {}, ...o.items.map((i) => i.details ?? {})]) {
    for (const k of LINK_KEYS) {
      const v = cleanText(src[k]).toLowerCase().replace(/[\s@]/g, "");
      if (v.length >= 4) out.set(`id:${v}`, "misma cuenta de juego");
    }
  }
  return out;
}

export function customerCard(order: ChatOrder, orders: ChatOrder[]): CustomerCard {
  const email = (order.email ?? "").toLowerCase();
  const mine = orders.filter((o) => o.dbId === order.dbId || (!!email && (o.email ?? "").toLowerCase() === email));
  const seen = new Set(mine.map((o) => o.dbId)), my = marks(order);
  const shared = my.size ? orders.flatMap((o) => {
    if (seen.has(o.dbId)) return [];
    const what = [...marks(o).keys()].find((k) => my.has(k));
    return what ? [{ order: o, what: my.get(what)! }] : [];
  }) : [];
  const newest = (a: ChatOrder, b: ChatOrder) => Date.parse(b.createdAt) - Date.parse(a.createdAt);
  return {
    total: mine.length,
    paid: mine.filter((o) => o.status === "procesando" || o.status === "entregado").length,
    rejected: mine.filter((o) => o.status === "rechazado").length,
    refunded: mine.filter((o) => o.status === "reembolsado").length,
    others: mine.filter((o) => o.dbId !== order.dbId).sort(newest),
    shared: shared.sort((a, b) => newest(a.order, b.order)).slice(0, 3),
  };
}

/** Un rechazo anterior importa antes de confirmar: se dice en los avisos. */
export const rejectedBefore = (c: CustomerCard, status: string) => (UNPAID.includes(status) ? c.others.filter((o) => o.status === "rechazado").length : 0);
