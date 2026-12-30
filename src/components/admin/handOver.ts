// «Ya lo entregué»: lo que el equipo entrega a mano en un pedido que además lleva algo que sale solo (back: lib/handDelivery.js).
import { adminFetch, OFFLINE, RELOAD_EVENT, STATUS_EVENT, UNSURE, type StatusChange } from "./panel/api";
import type { StatusOpts } from "./chat/types";

export type HandOpts = Pick<StatusOpts, "images" | "link" | "tiktok">;
/** `delivered`: con eso el pedido quedó Entregado · `left`: lo que todavía falta. */
export interface HandReply { delivered?: boolean; left?: string[]; error?: string }

async function send(dbId: string, body: object, photos = false): Promise<HandReply> {
  const reload = () => window.dispatchEvent(new CustomEvent<string>(RELOAD_EVENT, { detail: dbId }));
  try {
    const res = await adminFetch(`/api/admin-orders/${encodeURIComponent(dbId)}/done`, {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), ...(photos ? { timeoutMs: 120_000 } : {}),
    });
    const json = await res.json().catch(() => null);
    if (res.ok && json?.success) {
      if (json.delivered === true) window.dispatchEvent(new CustomEvent<StatusChange>(STATUS_EVENT, { detail: { dbId, ui: "entregado" } }));
      reload();
      return { delivered: json.delivered === true, left: Array.isArray(json.left) ? json.left.map(String) : [] };
    }
    if (res.status === 401) return { error: "Tu sesión se cerró. Vuelve a entrar al panel y repite el cambio." };
    if (res.status === 409) reload(); // cambió mientras tanto: que se vea cómo quedó
    return { error: typeof json?.error === "string" ? json.error : `No se pudo guardar (error ${res.status}).` };
  } catch (err) {
    if (!(err instanceof DOMException && err.name === "AbortError")) return { error: OFFLINE };
    reload();
    return { error: UNSURE };
  }
}
/** Marca esos productos (order_items.id) como ya entregados. Repetirlo no lo hace dos veces. */
export const handOver = (dbId: string, items: number[], o: HandOpts = {}) =>
  send(dbId, { items, ...(o.images?.length ? { images: o.images } : {}), ...(o.link ? { link: o.link } : {}), ...(o.tiktok ? { tiktok: o.tiktok } : {}) }, !!o.images?.length);
/** Se marcó por error: vuelve a quedar por entregar. */
export const undoHandOver = (dbId: string, items: number[]) => send(dbId, { items, undo: true });

// Desde la pestaña Pedidos: abre el chat con la ventana de la entrega ya puesta (ahí se añaden las capturas).
let wanted: string | null = null;
export const wantHandOver = (dbId: string) => { wanted = dbId; };
export const handOverWanted = (dbId: string) => wanted === dbId;
export const handOverSeen = () => { wanted = null; };
