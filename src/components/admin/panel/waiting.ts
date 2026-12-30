// Quién espera algo de nosotros y desde cuándo (Inicio, menú y avisos del panel).
import { autoIsGift, autoStage, isStuck, needsHands, noSlotInTime, noTimeLeft, ownerTurn, undone } from "@/lib/autoOrders";
import { deliveryKind } from "@/lib/paymentProof";
import { BREAKS, HOURS, isOpenAt } from "@/lib/serviceHours";
import { TIKTOK_CODE_KEEP_SECONDS } from "@/lib/tiktok";
import { tiktokTurn } from "../chat/tiktok";
import type { Order } from "./types";

/** "Esperando pago" (WhatsApp) con más de 48 h: casi siempre quedó abandonado. Sigue en Pedidos, pero ya no es una tarea. */
const STALE_PENDING_MS = 48 * 3_600_000;
export const isStalePending = (o: { status: string; createdAt: string }, now: number) =>
  o.status === "pendiente" && now - Date.parse(o.createdAt) > STALE_PENDING_MS;

/** Pagados de verdad (para lo gastado por cliente y los más vendidos). */
export const isPaid = (o: { status: string }) => o.status === "procesando" || o.status === "entregado";

// ── Semáforo de espera ──
const DAY = 86_400_000, HOUR = 3_600_000, LIMA = 5 * HOUR;
/** Minutos transcurridos SOLO en horario de atención: lo que llegó de madrugada no amanece en rojo. */
export function openMinutes(from: number, to: number): number {
  const first = Math.floor((from - LIMA) / DAY), last = Math.floor((to - LIMA) / DAY);
  if (last - first > 14) return Infinity;
  let ms = 0;
  for (let d = first; d <= last; d++) {
    const start = d * DAY + LIMA, [open, close] = HOURS[(((d + 4) % 7) + 7) % 7]; // el día 0 (1 ene 1970) fue jueves
    const a = Math.max(from, start + open * HOUR), b = Math.min(to, start + close * HOUR);
    ms += Math.max(0, b - a) - BREAKS.reduce((sum, r) => sum + Math.max(0, Math.min(b, r.to) - Math.max(a, r.from)), 0); // sin los días de descanso
  }
  return ms / 60_000;
}
export type WaitLevel = "calm" | "amber" | "red";
/** Ámbar a los 15 minutos y rojo a los 30, solo mientras estamos atendiendo. */
export function waitLevel(since: number, now: number): WaitLevel {
  if (!isOpenAt(now)) return "calm";
  const m = openMinutes(since, now);
  return m >= 30 ? "red" : m >= 15 ? "amber" : "calm";
}

export type Reason = "problema" | "qr" | "aprobo" | "clave" | "tarde" | "verificar" | "recarga" | "tarda" | "codigo" | "entregar" | "mensaje";
export interface Waiting { order: Order; reason: Reason; reasons: Reason[]; since: number; level: WaitLevel; gift: boolean }

/** Los regalos de Fortnite exigen 48 h de amistad con el bot: mientras tanto no es una demora nuestra. */
const GIFT_MS = 48 * HOUR;
const onlyGifts = (o: Order) => deliveryKind(undone(o.items).map((i) => i.slug)) === "gift";

/** Está ahora mismo delante de su pantalla. */
const live = (r: Reason) => r === "qr" || r === "aprobo" || r === "clave";
/** El código que ya escribió va antes que todo lo demás mientras vive: se borra a los 5 minutos y lo espera la ventana de TikTok. Una vez
 *  borrado ya no corre prisa: solo falta pedirle otro. */
const rush = (w: Waiting, now: number) => (w.reason !== "clave" ? Number(live(w.reason)) : now - w.since < TIKTOK_CODE_KEEP_SECONDS * 1000 ? 2 : 0);

/** Pedidos que esperan algo del equipo: problemas, pagos por verificar, pagados por entregar y mensajes sin leer. Primero los
 *  problemas (recién llegados quedaban fuera de los primeros seis); luego, quien espera un QR de TikTok delante de su pantalla
 *  (su «Estoy listo» vale 15 minutos); después, el que lleva más tiempo; los regalos que todavía cumplen sus 48 h, al final. */
export function waitingList(orders: Order[], now: number): Waiting[] {
  const out: Waiting[] = [];
  for (const o of orders) {
    const reasons: Reason[] = [];
    const created = Date.parse(o.createdAt) || now, chat = Date.parse(o.chatLastAt ?? "") || created;
    if (o.hasProof && o.chatProblem) reasons.push("problema");
    if (o.status === "verificar" || o.newProof) reasons.push("verificar"); // también quien mandó otra captura tras el rechazo
    const stage = autoStage(o, now);
    if (stage === "stuck") reasons.push("recarga");
    else if (stage === "slow") reasons.push("tarda");
    // TikTok: mientras le toque al cliente (tocar «Estoy listo», aprobar el QR) no es una tarea nuestra; si pasa un día así, sí.
    else if (o.status === "procesando" && o.tiktokStep) { const turn = tiktokTurn(o.tiktokStep) ?? (now - Math.max(created, chat) > DAY ? "entregar" : null); if (turn) reasons.push(turn); }
    else if (needsHands(o, now)) reasons.push(o.clubChoice === "code" && !o.clubCodeSent ? "codigo" : "entregar");
    if (o.hasProof && o.chatUnread > 0) reasons.push("mensaje");
    if (!reasons.length) continue;
    const work = o.status === "verificar" || o.status === "procesando";
    // Un regalo automático pudo esperar dos días su amistad: lo que cuenta es desde cuándo nos toca a nosotros.
    const failed = stage === "stuck" && autoIsGift(o, now)
      ? Math.min(...o.auto.flatMap((r) => (isStuck(r) ? [Date.parse(r.at) || created] : noSlotInTime(r) ? [Date.parse(r.gift!.slotTold ?? "") || now] : noTimeLeft(r, now) ? [Date.parse(r.gift!.leaves!) - GIFT_MS] : ownerTurn(r) ? [Date.parse(r.gift!.ownerAt ?? "") || created] : []))) : 0;
    const since = live(reasons[0]) ? chat : reasons[0] === "recarga" && Number.isFinite(failed) ? Math.max(created, failed) : work ? created : chat;
    const gift = reasons.every((r) => r === "entregar") && now - created < GIFT_MS && onlyGifts(o);
    out.push({ order: o, reason: reasons[0], reasons, since, level: gift ? "calm" : waitLevel(since, now), gift });
  }
  return out.sort((a, b) => Number(b.reason === "problema") - Number(a.reason === "problema") || rush(b, now) - rush(a, now) || Number(a.gift) - Number(b.gift) || a.since - b.since);
}

/** Lo que falta por hacer (el número de Inicio y de la pestaña del navegador). */
export function countTodo(orders: Order[], waiting: Waiting[], now: number): number {
  return waiting.length + orders.filter((o) => o.reviewStatus === "pending" || (o.status === "pendiente" && !isStalePending(o, now))).length;
}
