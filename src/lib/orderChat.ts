import { realNow } from "./clock";
import { amountText } from "./money";
import { isOpenAt } from "./serviceHours";
// Chat del pedido (dic 2026): tipos y textos compartidos entre la página "Mi pedido" y el panel.
// Los mensajes nuevos llegan con "long polling": la consulta espera en el servidor hasta 25 s
// y responde en cuanto alguien escribe o cambia el estado del pedido.

export interface ChatMessage {
  id: number;
  /** Lo puso quien lo envió (newClientId): así se reconoce el mensaje que ya estaba en pantalla. */
  clientId?: string;
  from: "customer" | "admin" | "system";
  kind: "text" | "image" | "status" | "access";
  text?: string;
  status?: string;
  note?: string;
  /** Primera imagen del chat: la captura del pago que subió el cliente. */
  proof?: boolean;
  /** Otra captura del pago, enviada después de un rechazo. */
  newProof?: boolean;
  hasImage?: boolean;
  /** Solo en mensajes "access": el acceso cifrado sigue guardado (aún no se borró). */
  accessAvailable?: boolean;
  /** Solo en mensajes "access": para qué producto es, si el pedido pide más de una cuenta (los de antes no lo dicen). */
  item?: string;
  /** Mensaje automático de KidStore (received, confirmed, access, delivered, rejected). */
  auto?: string;
  /** Lleva *negrita* y _cursiva_ (lib/chatFormat.ts). Los de antes no: se muestran tal cual. */
  fmt?: boolean;
  /** Captura de la entrega que subió el equipo al marcar el pedido como entregado. */
  delivery?: boolean;
  /** Captura del reembolso (al devolver el dinero). */
  refund?: boolean;
  /** Aviso "Reembolsado": cuánto se devolvió. */
  amount?: number;
  currency?: string;
  /** Aviso "dejó una reseña": estrellas que puso el cliente. */
  rating?: number;
  /** Código del Club de Fortnite (KS-…) que le enviamos para canjearlo en kidstoreperu.net. */
  clubCode?: string;
  /** Prueba de Discord Nitro: link de activación (el cliente lo ve como tarjeta con botón y pasos). */
  activationLink?: string;
  at: string;
}

/** Reseña que dejó el cliente (una por pedido). Si aceptó publicarla sale sola; "pending" = retenida para revisar. */
export type ReviewStatus = "pending" | "approved" | "hidden" | "private";
export interface OrderReview {
  rating: number;
  comment: string;
  consent: boolean;
  status: ReviewStatus;
  withImage: boolean;
}

/** Después de entregar: confirmación de recepción, reseña y captura de la entrega (id del mensaje). */
export interface ChatDeliveryState {
  received: boolean;
  review: OrderReview | null;
  deliveryShot: number | null;
  /** Con qué nombre saldría su reseña en la web («Ana P.»). */
  reviewName?: string;
  /** Dijo que no quiere dejar reseña de este pedido: no se le vuelve a pedir. */
  noReview?: boolean;
}

export const REVIEW_MAX_COMMENT = 500;

/**
 * Estado del chat. Tras la entrega se cierra solo: al confirmar que lo recibió o a las 48 h.
 * Si el cliente avisa de un problema (o lo reabres en el panel) sigue abierto.
 */
export interface ChatInfo {
  /** null = abierto; si no, por qué se cerró. */
  closed: null | "cancelled" | "admin" | "received" | "timeout";
  state: "auto" | "open" | "closed";
  /** Avisó de un problema tras la entrega y aún no confirma que lo recibió. */
  problem: boolean;
}

export const CHAT_OPEN: ChatInfo = { closed: null, state: "auto", problem: false };

/** Reembolso hecho: cuánto y cuándo (la captura está en el chat). */
export interface OrderRefund {
  amount: number;
  currency: string;
  at: string | null;
}

export interface ChatOrderState {
  status: string;
  statusNote: string | null;
  refund?: OrderRefund | null;
  updatedAt: string;
}

/** "S/ 45.00" o "$12.50". */
export const refundMoney = (r: { amount: number; currency?: string }) =>
  `${r.currency === "USD" ? "$" : "S/"} ${amountText(Number(r.amount))}`;

/** Añade mensajes nuevos sin duplicar (por id) y en orden. */
export function mergeMessages(prev: ChatMessage[], next: ChatMessage[]): ChatMessage[] {
  if (next.length === 0) return prev;
  const seen = new Set(prev.map((m) => m.id));
  const added = next.filter((m) => !seen.has(m.id));
  if (added.length === 0) return prev;
  const all = [...prev, ...added].sort((a, b) => a.id - b.id);
  // Si llega el aviso de pedido terminado, el servidor ya borró el acceso: se refleja al instante
  // (los mensajes anteriores no se vuelven a pedir, así que se marca aquí). Solo los accesos enviados
  // ANTES de ese aviso: tras un pago rechazado y luego confirmado, el acceso nuevo sigue disponible.
  const endedAt = Math.max(0, ...added.filter((m) => m.kind === "status" && m.status && CHAT_FINAL_STATUSES.includes(m.status)).map((m) => m.id));
  return endedAt ? all.map((m) => (m.kind === "access" && m.accessAvailable && m.id < endedAt ? { ...m, accessAvailable: false } : m)) : all;
}

export const CHAT_FINAL_STATUSES = ["delivered", "rejected", "cancelled", "refunded"];

export const lastId = (list: ChatMessage[]) => (list.length ? list[list.length - 1].id : 0);

/** Aviso de cambio de estado dentro del chat (el icono: components/orders/ChatStatusIcon.tsx). */
export function statusLine(status: string | undefined, EN: boolean, rating?: number): { icon: string; text: string; tone: "info" | "ok" | "bad" } {
  switch (status) {
    case "problem":        return { icon: "⚠️", text: EN ? "Customer reported a problem" : "El cliente reportó un problema", tone: "bad" };
    case "chat_open":      return { icon: "💬", text: EN ? "Chat reopened" : "Chat reabierto", tone: "info" };
    case "chat_closed":    return { icon: "🔒", text: EN ? "Chat closed" : "Chat cerrado", tone: "info" };
    case "received":       return { icon: "📦", text: EN ? "Customer confirmed they received it" : "El cliente confirmó que lo recibió", tone: "ok" };
    case "reviewed":       return { icon: "⭐", text: EN ? `Review left${rating ? ` · ${rating}/5` : ""}` : `Reseña enviada${rating ? ` · ${rating}/5` : ""}`, tone: "ok" };
    case "payment_review": return { icon: "🧾", text: EN ? "Payment proof received — verifying payment" : "Comprobante recibido · verificando el pago", tone: "info" };
    case "processing":     return { icon: "✅", text: EN ? "Payment confirmed" : "Pago confirmado", tone: "ok" };
    case "delivered":      return { icon: "🎉", text: EN ? "Order delivered" : "Pedido entregado", tone: "ok" };
    case "rejected":       return { icon: "❌", text: EN ? "Payment not confirmed" : "Pago no confirmado", tone: "bad" };
    case "cancelled":      return { icon: "⛔", text: EN ? "Order cancelled" : "Pedido cancelado", tone: "bad" };
    case "refunded":       return { icon: "💸", text: EN ? "Refund sent" : "Reembolso enviado", tone: "info" };
    case "pending":        return { icon: "🕓", text: EN ? "Awaiting payment" : "Esperando pago", tone: "info" };
    case "club_code":      return { icon: "🎟️", text: EN ? "Chose to activate the Crew with a code" : "Eligió activar el Club con un código", tone: "info" };
    case "club_access":    return { icon: "🔐", text: EN ? "Chose that we activate the Crew with their account" : "Eligió que activemos el Club con su cuenta", tone: "info" };
    default:               return { icon: "•", text: status ?? "", tone: "info" };
  }
}

export const chatTime = (iso: string, EN = false) =>
  new Date(iso).toLocaleTimeString(EN ? "en-US" : "es-PE", { hour: "numeric", minute: "2-digit" });

const DAYS = { es: ["dom.", "lun.", "mar.", "mié.", "jue.", "vie.", "sáb."], en: ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] };
const MONTHS = { es: ["ene.", "feb.", "mar.", "abr.", "may.", "jun.", "jul.", "ago.", "sep.", "oct.", "nov.", "dic."],
  en: ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"] };
// Día del aparato, como la hora de cada mensaje (chatTime): a quien compra desde otro país, el día de Lima le partía la
// charla a media mañana y ponía «Ayer» en lo de hace una hora.
const localDay = (ms: number) => Math.floor((ms - new Date(ms).getTimezoneOffset() * 60_000) / 86_400_000);

/** Separador de día del chat: «Hoy», «Ayer», «lun. 21 dic.». */
export function chatDay(iso: string, EN = false, now = realNow()): string {
  const day = localDay(Date.parse(iso)), ago = localDay(now) - day;
  if (ago === 0) return EN ? "Today" : "Hoy";
  if (ago === 1) return EN ? "Yesterday" : "Ayer";
  const d = new Date(day * 86_400_000), k = EN ? "en" : "es";
  const date = EN ? `${DAYS.en[d.getUTCDay()]}, ${MONTHS.en[d.getUTCMonth()]} ${d.getUTCDate()}` : `${DAYS.es[d.getUTCDay()]} ${d.getUTCDate()} ${MONTHS.es[d.getUTCMonth()]}`;
  return ago > 300 ? `${date}${k === "en" ? "," : ""} ${d.getUTCFullYear()}` : date;
}

/** ¿Estos dos mensajes caen en días distintos? */
export const isNewDay = (prev: string | undefined, iso: string) => !prev || localDay(Date.parse(prev)) !== localDay(Date.parse(iso));

/** Identificador de un mensaje al enviarlo: si se corta la señal y se reintenta, el servidor no lo guarda dos veces. */
export const newClientId = () => {
  const b = crypto.getRandomValues(new Uint8Array(12));
  return Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("");
};

export const CHAT_MAX_TEXT = 1000;

/** ¿No queda nada que se vea? (texto pegado hecho solo de caracteres invisibles: el servidor lo rechaza). Igual en el back: lib/cleanText.js. */
export const isBlank = (text: string) =>
  !text.replace(/[\u00AD\u034F\u061C\u115F\u1160\u17B4\u17B5\u180B-\u180E\u200B-\u200F\u2028-\u202F\u205F-\u206F\u3164\uFE00-\uFE0F\uFEFF\uFFA0\u{E0000}-\u{E007F}]/gu, "").trim();

/** ¿Estamos atendiendo? Horario en lib/serviceHours.ts (Lun–Vie 9–23 h, Sáb–Dom 14–23 h, hora de Perú). */
export function isSupportOpen(date = new Date()) {
  return isOpenAt(date.getTime());
}
