// Qué lleva el pedido y para quién es: lo primero que se lee antes de entregar.
import { accessState } from "@/components/orders/access";
import { undone } from "@/lib/autoOrders";
import type { ChatMessage } from "@/lib/orderChat";
import { deliveryFields, differentAccounts, itemDetailsLine } from "../orderFields";
import type { ChatOrder } from "./types";

export interface Line { name: string; quantity: number }
/** Productos que van a la misma cuenta. `to` vacío: el cliente da sus datos por el chat. */
export interface Delivery { lines: Line[]; to: string }

/** `names`: el nombre de cada producto según el catálogo, en el orden del pedido. */
export function deliveriesOf(o: Pick<ChatOrder, "items" | "formData">, names: string[]): Delivery[] {
  const lines = o.items.map((i, n): Line => ({ name: names[n] ?? i.name, quantity: i.quantity }));
  if (!differentAccounts(o.items)) return [{ lines, to: deliveryFields(o).map((f) => `${f.label}: ${f.value}`).join(" · ") }];
  const out = new Map<string, Line[]>();
  o.items.forEach((i, n) => { const to = itemDetailsLine(i); out.set(to, [...(out.get(to) ?? []), lines[n]]); });
  return [...out].map(([to, list]) => ({ lines: list, to }));
}

/** Ya mandó la cuenta de Fortnite y todavía se puede abrir (si el pedido pide además la de otro juego, esa no cuenta). */
export function fortniteAccess(o: Pick<ChatOrder, "items">, messages: ChatMessage[]): boolean {
  const as = (list: ChatOrder["items"]) => list.map((i) => ({ id: i.slug ?? "", name: i.name, details: i.details }));
  const { accounts, open } = accessState(as(undone(o.items)), messages, as(o.items));
  return messages.some((m) => m.kind === "access" && m.accessAvailable) && accounts.some((a) => a.game === "fortnite") && !open.some((a) => a.game === "fortnite");
}
