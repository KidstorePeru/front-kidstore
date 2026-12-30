// Lo que el chat del panel sabe de un pedido y de su conversación.
import type { ClubState } from "@/lib/club";
import type { ChatDeliveryState, ChatInfo, OrderRefund } from "@/lib/orderChat";
import type { AutoRow, AutoTarget } from "@/lib/autoOrders";
import type { TiktokLive, TiktokStep } from "./tiktok";

/** Lo que el chat necesita de un pedido del panel. */
export interface ChatOrder {
  dbId: string;
  id: string;
  customerName: string;
  email?: string;
  phone?: string;
  status: string;            // clave del panel: verificar | procesando | entregado | rechazado | cancelado | pendiente | reembolsado
  total: number;
  currency: string;
  paymentMethod: string;
  createdAt: string;
  updatedAt?: string;
  items: { itemId?: number; slug?: string; name: string; price?: number; quantity: number; img?: string; details?: Record<string, string> | null;
    /** En curso: el equipo ya entregó este producto y falta el resto. */
    done?: boolean }[];
  formData: Record<string, string>;
  hasProof: boolean;
  chatUnread: number;
  chatLastAt?: string | null;
  trackUrl?: string;
  chatState?: string | null; // 'open' = el cliente avisó de un problema o lo reabriste
  chatProblem?: boolean;     // avisó de un problema y sigue sin resolverse
  clubChoice?: "code" | "access" | null; // Club de Fortnite Global: cómo eligió activarlo
  clubCodeSent?: boolean;                 // ya le enviamos el código del Club
  auto?: AutoRow[];          // recargas automáticas de este pedido
  autoReady?: number;        // productos que se comprarán (o enviarán) solos al confirmar el pago
  autoTargets?: AutoTarget[]; // …y a qué ID iría cada uno
  autoOff?: boolean;         // el servidor no tiene la clave: nadie consulta lo que quedó en curso
  giftOff?: boolean;         // lo mismo, para los regalos de la tienda de Fortnite
  deliveredAt?: string | null; // última vez que se marcó Entregado (también si luego se reabrió)
  refundedAt?: string | null;
  refundAmount?: number | null; // el último
  refunds?: { amount: number }[]; // todos, solo si hubo más de uno
  newProof?: boolean;        // rechazado, y después mandó otra captura por el chat
  proofSeenIn?: { id: string; orderId: string }[]; // la misma captura ya se usó en estos pedidos
  sameNumber?: boolean;      // otro pedido lleva el mismo número visible
  guest?: boolean;           // hecho sin iniciar sesión con un correo que sí tiene cuenta
  tiktokStep?: TiktokStep | null; // monedas de TikTok ya pagadas: en qué paso va el QR
  tiktokInside?: boolean;         // y su cuenta sigue abierta en nuestra computadora
}

/** Opciones del cambio de estado: motivo, capturas (de la entrega o del reembolso, hasta 6), monto devuelto, el link de
 *  activación (prueba de Discord Nitro, al entregar) y `from`: el estado que se veía al pulsar el botón (si otra persona
 *  ya lo cambió, el servidor no lo pisa). */
export interface StatusOpts { note?: string; images?: { data: string }[]; amount?: number; link?: string; from?: string;
  /** Avisos del servidor ya aceptados en la propia ventana (un regalo que ya llegó, etc.). */
  accept?: string[];
  /** Monedas de TikTok. Al entregar, el servidor exige las tres: era su cuenta, sin tu tarjeta y con la sesión cerrada. Al cortar
   *  un pedido en el que ya se había entrado, las dos últimas. */
  tiktok?: { account?: boolean; card: boolean; session: boolean } }
export type SetStatus = (dbId: string, ui: string, opts?: StatusOpts) => Promise<true | string>;

/** Lo último que dijo el servidor de esta conversación. */
export interface LiveState {
  status: string;
  seenByCustomer: number;
  online: boolean;
  offline: boolean;
  /** Cómo se entrega (access / xbox / gift / uid…). */
  kind: string;
  note: string | null;
  refund: OrderRefund | null;
  club: ClubState | null;
  /** Monedas de TikTok con el pago confirmado: en qué paso va el QR (chat/tiktok.ts). */
  tiktok: TiktokLive | null;
  /** Con el pago rechazado, el cliente mandó otra captura: falta mirarla. */
  newProof: boolean;
  after: ChatDeliveryState;
  /** Recordatorio de la reseña: cuándo toca y cuándo salió (uno solo por pedido). */
  reviewAsk?: { at: string | null; sent: string | null };
  chat: ChatInfo;
}

/** Cuánto se le devolvió ya en total y en cuántas veces (null = nada, o no se sabe cuánto). */
export function refunded(o: Pick<ChatOrder, "refundedAt" | "refundAmount" | "refunds">): { amount: number; times: number } | null {
  if (o.refunds?.length) return { amount: Math.round(o.refunds.reduce((a, r) => a + (Number(r.amount) || 0), 0) * 100) / 100, times: o.refunds.length };
  return o.refundedAt && o.refundAmount != null ? { amount: o.refundAmount, times: 1 } : null;
}

export const ACTIVE = ["verificar", "procesando", "pendiente"];
export const UNPAID = ["verificar", "pendiente", "rechazado"];
export const REJECT_REASONS = [
  "El monto no coincide con el pedido",
  "No nos llegó el pago",
  "El comprobante no se ve bien",
  "Comprobante repetido o de otro pedido",
];
export const REFUND_REASONS = [
  "No pudimos completar la entrega",
  "El producto ya no está disponible",
  "Pagaste de más",
  "Pago duplicado",
  "Lo pediste por error",
];
/** El que más va a pasar con las monedas de TikTok: va primero en su ventana de reembolso. */
export const TIKTOK_REFUND = "TikTok no permitió la recarga";
