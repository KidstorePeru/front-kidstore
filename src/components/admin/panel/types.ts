// Lo que el panel sabe de cada pedido y cliente (GET /admin/orders y GET /admin/users).
import type { AutoRow, AutoTarget } from "@/lib/autoOrders";
import type { TiktokStep } from "../chat/tiktok";

export interface OrderItem {
  itemId?: number;       // línea del pedido en el backend (la usan las recargas automáticas)
  slug: string; name: string; img: string;
  price: number; quantity: number; total: string;
  details?: Record<string, string> | null; // datos de cuenta de ese producto (UID, usuario, servidor…)
  done?: boolean;        // pedido en curso: el equipo ya entregó este producto («Ya lo entregué») y falta el resto
}

export interface Refund { amount: number; currency: string; at: string }

export interface Order {
  dbId: string;          // PK interna del backend — clave para cambiar estado (el número visible puede repetirse)
  id: string;            // número de pedido visible al cliente (order_id)
  email: string;
  customerName: string;
  phone?: string;
  status: string;        // verificar | pendiente | procesando | entregado | rechazado | cancelado | reembolsado
  createdAt: string;
  updatedAt?: string;
  paymentMethod: string;
  total: number;
  currency: string;
  formData: Record<string, string>;
  items: OrderItem[];
  hasProof: boolean;     // el cliente subió la captura de su pago
  statusNote?: string;   // motivo del rechazo (lo ve el cliente)
  trackUrl?: string;     // página "Mi pedido" del cliente
  chatUnread: number;    // mensajes del cliente sin leer en el chat del pedido
  chatLastAt?: string | null;
  reviewStatus?: "pending" | "approved" | "hidden" | "private" | null; // reseña del cliente (si dejó una)
  receivedAt?: string | null; // el cliente confirmó que recibió el pedido
  chatState?: string | null;  // 'open' = avisó de un problema o reabriste el chat
  chatProblem: boolean;       // avisó de un problema y sigue sin resolverse
  refundAmount?: number | null; // reembolsado: cuánto se devolvió la última vez
  refundedAt?: string | null;
  refunds?: Refund[];         // todas las devoluciones, solo si hubo más de una
  clubChoice?: "code" | "access" | null; // Club de Fortnite Global: cómo eligió activarlo
  clubCodeSent?: boolean;                 // ya le enviamos el código del Club
  auto: AutoRow[];                        // recargas automáticas de este pedido
  autoReady: number;                      // productos que se comprarán solos al confirmar el pago
  autoTargets: AutoTarget[];              // …y a qué ID iría cada uno
  autoOff: boolean;                       // el servidor no tiene la clave: nadie consulta lo que quedó en curso
  giftOff?: boolean;                      // lo mismo, para los regalos de la tienda de Fortnite
  deliveredAt?: string | null;            // última vez que se marcó Entregado (también si luego se reabrió)
  proofSeenIn: { id: string; orderId: string }[]; // la misma captura ya se usó en estos pedidos
  sameNumber: boolean;                    // otro pedido lleva el mismo número visible
  newProof: boolean;                      // rechazado, y después el cliente mandó otra captura por el chat
  guest: boolean;                         // hecho sin iniciar sesión con un correo que sí tiene cuenta
  tiktokStep: TiktokStep | null;          // monedas de TikTok ya pagadas: en qué paso va el QR
  tiktokInside?: boolean;                 // y su cuenta sigue abierta en nuestra computadora
}

export interface Cliente {
  email: string;
  name: string;
  phone?: string;
  createdAt: string;
  registered: boolean;
}

/** Pedidos antiguos: "all" ya están todos · "loading" están llegando · "part" faltan (se piden con un botón) · "error" no llegaron. */
export interface History {
  state: "all" | "part" | "loading" | "error";
  missing: number;                              // cuántos faltan
  loadAll: () => Promise<boolean>;
  search: (text: string) => Promise<boolean>;   // busca en todo el historial del servidor; lo que encuentra se suma a la lista
}

export interface ComplaintsSummary { open: number; soon: number; overdue: number; supplierComplete: boolean }

/** Filtros de «Pedidos»: viven fuera de la pestaña para que sigan igual al ir a un chat y volver. */
export interface OrdersView { status: string; range: "todos" | "hoy" | "7d" | "30d"; search: string; openId: string | null; limit: number }
export const ORDERS_VIEW: OrdersView = { status: "todos", range: "todos", search: "", openId: null, limit: 50 };
export interface ClientsView { filter: "todos" | "registrados" | "invitados"; search: string; openId: string | null; limit: number }
export const CLIENTS_VIEW: ClientsView = { filter: "todos", search: "", openId: null, limit: 50 };

/** Ir a otra pestaña, con los filtros de Pedidos ya puestos si hace falta. */
export type GoTo = (tab: string, orders?: Partial<OrdersView>) => void;
/** Cambia solo lo que se le pasa de una vista. */
export type SetView<T> = (change: Partial<T> | ((v: T) => Partial<T>)) => void;
