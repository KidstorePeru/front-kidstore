// Qué chat atender después: los que esperan, en el orden de «Inicio» (panel/waiting.ts) y sin repetir ninguno hasta verlos todos.
import { autoIsGift, autoStage } from "@/lib/autoOrders";
import { waitingList } from "../panel/waiting";
import type { Order } from "../panel/types";
import type { ChatOrder } from "./types";

export interface NextChat { order: ChatOrder; why: string; since: number }

const WHY = {
  problema: "avisó de un problema", qr: "está listo para el QR", aprobo: "dice que aprobó el QR", clave: "ya mandó el código de TikTok", tarde: "se le pasó el tiempo del QR", verificar: "pago por verificar", recarga: "una recarga no salió sola", tarda: "su recarga está tardando",
  codigo: "espera su código del Club", entregar: "pagado, falta entregar", mensaje: "te escribió",
} as const;
const GIFT_WHY: Partial<Record<keyof typeof WHY, string>> = { recarga: "un regalo no salió solo", tarda: "su regalo está tardando" };

const chatAt = (o: ChatOrder) => Date.parse(o.chatLastAt ?? "") || 0;
const stateOf = (o: ChatOrder, now: number) => `${o.status} ${autoStage(o, now) ?? ""} ${o.tiktokStep ?? ""}`;

/** Una vuelta por los pendientes. Siempre se propone el primero sin ver: muchos no se pueden resolver todavía (falta el
 *  acceso, el pago aún no llega) y, si volviera al más viejo, no se pasaría nunca de ellos. */
export function createRound() {
  const seen = new Map<string, { state: string; at: number }>(); // cómo estaba cada pedido la última vez que se vio
  let last: string | null = null;
  // Los regalos que todavía cumplen sus 48 h de Epic no cuentan.
  const pending = (orders: ChatOrder[], now: number) => waitingList(orders as Order[], now).filter((w) => w.order.hasProof && !w.gift);
  /** Se abrió en esta vuelta y sigue igual: ni cambió de estado ni el cliente escribió después. */
  const done = (o: ChatOrder, now: number) => {
    const was = seen.get(o.dbId);
    return !!was && was.state === stateOf(o, now) && !(o.chatUnread > 0 && chatAt(o) > was.at);
  };
  return {
    /** Este chat está en pantalla. Se llama también con cada cambio: cuenta cómo quedó al salir de él. */
    visit(o: ChatOrder, orders: ChatOrder[], now: number) {
      if (last !== o.dbId) {
        last = o.dbId;
        if (pending(orders, now).every((w) => done(w.order, now))) seen.clear(); // ya se vieron todos: empieza otra vuelta
      }
      seen.set(o.dbId, { state: stateOf(o, now), at: chatAt(o) });
    },
    next(orders: ChatOrder[], now: number, except?: string | null): NextChat | null {
      const list = pending(orders, now).filter((w) => w.order.dbId !== except), w = list.find((x) => !done(x.order, now)) ?? list[0];
      return w ? { order: w.order, why: (autoIsGift(w.order) && GIFT_WHY[w.reason]) || WHY[w.reason], since: w.since } : null;
    },
  };
}
// Vive mientras el panel esté abierto: ir a otra pestaña y volver no empieza de nuevo.
const round = createRound();
export const visitChat = round.visit;
export const nextPending = round.next;

/** «espera desde hace 28 min» · «acaba de llegar» */
export const waiting = (since: number, now: number) => (now - since < 60_000 ? "acaba de llegar" : `espera desde hace ${waited(since, now)}`);

/** «ahora» · «8 min» · «3 h» · «2 días» */
export function waited(from: number, now: number): string {
  const min = Math.floor((now - from) / 60_000);
  if (min < 1) return "ahora";
  if (min < 60) return `${min} min`;
  const h = Math.floor(min / 60);
  if (h < 24) return `${h} h`;
  const d = Math.floor(h / 24);
  return d === 1 ? "1 día" : `${d} días`;
}
