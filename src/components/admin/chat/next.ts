// Qué chat atender después: el primero de la lista de «Inicio» (panel/waiting.ts).
import { waitingList } from "../panel/waiting";
import type { Order } from "../panel/types";
import type { ChatOrder } from "./types";

export interface NextChat { order: ChatOrder; why: string; since: number }

const WHY = {
  problema: "avisó de un problema", verificar: "pago por verificar", recarga: "una recarga no salió sola", tarda: "su recarga está tardando",
  codigo: "espera su código del Club", entregar: "pagado, falta entregar", mensaje: "te escribió",
} as const;

/** Los regalos que todavía cumplen sus 48 h de Epic no cuentan. */
export function nextPending(orders: ChatOrder[], now: number, except?: string | null): NextChat | null {
  const w = waitingList(orders as Order[], now).find((x) => x.order.hasProof && x.order.dbId !== except && !x.gift);
  return w ? { order: w.order, why: WHY[w.reason], since: w.since } : null;
}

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
