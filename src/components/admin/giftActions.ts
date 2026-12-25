// Botones de los regalos automáticos (tienda de Fortnite) y lo que hay que preguntar antes: un regalo enviado no vuelve, así
// que si pudo haber llegado o está saliendo, el servidor lo dice y aquí se acepta o se deja como está.
import { giftAskOf, retryAuto, type AutoReply, type GiftAsk } from "@/lib/autoOrders";
import { ask } from "./panel/ask";
import { adminFetch, OFFLINE, UNSURE } from "./panel/api";

export const askGift = async (q: GiftAsk) => !!(await ask({ title: q.title, body: q.error, confirm: q.confirm, tone: "danger" }));

/** Vuelve a pedir un regalo, o lo pide con otro usuario. `all`: también los demás del pedido con ese mismo usuario equivocado. */
export async function sendGift(dbId: string, o: { row: number; uid?: string; server?: string; force?: boolean; all?: number[] }): Promise<AutoReply> {
  const accept: string[] = [];
  for (;;) {
    const r = await retryAuto(dbId, { ...o, ...(accept.length ? { accept } : {}) });
    if (!r.ask || accept.includes(r.ask.ask)) return r;
    if (!(await askGift(r.ask))) return { error: "No se envió otra vez." };
    accept.push(r.ask.ask);
  }
}

async function request(url: string, init?: RequestInit): Promise<{ ok: boolean; json: Record<string, unknown>; error: string }> {
  try {
    const res = await adminFetch(url, { ...init, timeoutMs: 50_000 });
    const json = (await res.json().catch(() => null)) ?? {};
    return { ok: res.ok && json.success === true, json, error: typeof json.error === "string" ? json.error : `No se pudo completar (error ${res.status}).` };
  } catch (err) {
    return { ok: false, json: {}, error: err instanceof DOMException && err.name === "AbortError" ? UNSURE : OFFLINE };
  }
}

/** Que ese regalo ya no salga solo (o, sin `row`, ninguno de los que faltan). */
export async function stopGifts(dbId: string, row?: number): Promise<AutoReply> {
  const r = await request(`/api/admin-gifts/orders/${dbId}/stop`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(row !== undefined ? { row } : {}) });
  return r.ok ? {} : { error: r.error };
}

/** Antes de entregar, cancelar o devolver el dinero: cómo está cada regalo AHORA en el panel de regalos. No cambia nada.
 *  `waiting`: cuántos todavía pueden salir · `asks`: todo lo que hay que aceptar para seguir · `error`: no se pudo saber. */
export async function lookGifts(dbId: string, to: "delivered" | "cancelled" | "refunded" | "rejected"): Promise<{ waiting: number; asks: GiftAsk[]; error?: string }> {
  const r = await request(`/api/admin-gifts/orders/${dbId}?to=${to}`);
  if (!r.ok) return { waiting: 0, asks: [], error: r.error };
  return { waiting: Number(r.json.waiting) || 0, asks: (Array.isArray(r.json.asks) ? r.json.asks : []).map((q) => giftAskOf({ ...q, code: "GIFT_ASK" })).filter((q) => q !== null) };
}
