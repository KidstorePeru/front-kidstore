// Lo que el panel pide y cambia en el servidor (siempre por /api/admin-…: la cookie del administrador autoriza).
import type { StatusOpts } from "../AdminChat";
import { CLOSE_TIKTOK, CLOSED_TIKTOK, tiktokStepOf } from "../chat/tiktok";
import { cleanText } from "../orderFields";
import { giftAskOf, type AutoRow, type AutoTarget } from "@/lib/autoOrders";
import { ask } from "./ask";
import { formatDate, money1 } from "./format";
import type { OrderRow, OrdersAnswer } from "./orderSync";
import { apiToUi, STATUS, statusOf } from "./status";
import type { Order, OrderItem, Refund } from "./types";

// ── Sesión ──
let place: string | null = null, leaving = false;
/** Dónde está la persona en el panel (con su chat abierto): si se cierra la sesión, al volver a entrar sigue ahí. */
export const rememberPlace = (url: string) => { place = url; };
export const loginUrl = () => {
  const next = place ?? window.location.pathname + window.location.search;
  return next === "/admin" ? "/admin/login" : `/admin/login?next=${encodeURIComponent(next)}`;
};
/** La sesión venció o se cerró en otro aparato: a entrar de nuevo. Los borradores del chat se conservan. */
export function lostSession() {
  if (leaving) return;
  leaving = true;
  window.location.replace(loginUrl());
}
export const UNSURE = "No hubo respuesta a tiempo: no sabemos si se guardó. Revisa cómo quedó el pedido y, si sigue igual, inténtalo de nuevo.";
export const OFFLINE = "No se pudo conectar con el servidor. Inténtalo de nuevo.";
/** El cambio pudo guardarse aunque aquí no llegara la respuesta: el aviso se quita solo si el pedido llega a ese estado. */
export const inDoubt = (error: string) => error === UNSURE || error === OFFLINE;

/** `fetch` del panel: si la sesión ya no vale, lleva a la entrada. Con la red colgada no espera para siempre: 65 s, algo más
 *  de lo que espera nuestro propio servidor (60 s como mucho), así que si hay red siempre contesta él antes. */
export async function adminFetch(url: string, { timeoutMs = 65_000, signal, ...init }: RequestInit & { timeoutMs?: number } = {}): Promise<Response> {
  const cut = new AbortController();
  setTimeout(() => cut.abort(), timeoutMs); // vale también mientras se lee la respuesta
  if (signal?.aborted) cut.abort(); else signal?.addEventListener("abort", () => cut.abort(), { once: true });
  const res = await fetch(url, { cache: "no-store", ...init, signal: cut.signal });
  if (res.status === 401) lostSession();
  return res;
}

interface ApiOrder extends OrderRow {
  userEmail?: string;
  total?: number | string; currency?: string; paymentMethod?: string; status: string;
  formData?: Record<string, string>; createdAt: string; updatedAt?: string;
  items?: { id: string; itemId?: number; name: string; price: number; quantity: number; image?: string; details?: Record<string, string> | null; done?: boolean }[];
  hasProof?: boolean; statusNote?: string | null; trackUrl?: string | null;
  chatUnread?: number; chatLastAt?: string | null;
  reviewStatus?: "pending" | "approved" | "hidden" | null; receivedAt?: string | null;
  chatState?: string | null; chatProblem?: boolean; refundAmount?: number | null; refundedAt?: string | null; refunds?: Refund[]; newProof?: boolean;
  clubChoice?: "code" | "access" | null; clubCodeSent?: boolean;
  auto?: AutoRow[]; autoReady?: number; autoTargets?: AutoTarget[]; autoOff?: boolean; giftOff?: boolean; deliveredAt?: string | null;
  proofSeenIn?: { id?: string | number; orderId?: string | number }[]; sameNumber?: boolean; guest?: boolean;
  tiktokStep?: string | null;
  tiktokInside?: boolean;
}
export interface ApiUser { email?: string; fullName?: string; username?: string; phone?: string; createdAt: string }

/** Pedidos del panel («days=60», «ids=1,2», «q=ana»… o todos); null si el servidor falló (NO es lo mismo que "no hay pedidos"). */
export async function fetchOrders(query = ""): Promise<OrdersAnswer | null> {
  try {
    const res = await adminFetch(`/api/admin-orders${query ? `?${query}` : ""}`);
    if (!res.ok) return null; // si el backend falla, el proxy responde 502 { success: false, orders: [] }: se descarta
    const json = await res.json();
    const rows = json?.orders ?? json?.data;
    if (!json || json.success === false || !Array.isArray(rows)) return null;
    return { rows, total: typeof json.total === "number" ? json.total : null };
  } catch { return null; }
}

/** Un pedido del servidor, como lo usa el panel. `twin`: otro de la misma respuesta lleva su mismo número. */
export function toOrder(row: OrderRow, twin = false): Order {
  const o = row as ApiOrder, fd = o.formData || {};
  return {
    dbId: String(o.id ?? o.orderId), id: String(o.orderId ?? o.id),
    email: (o.userEmail || "").toLowerCase(),
    customerName: cleanText(fd.name) || (o.userEmail || "").split("@")[0] || "Cliente",
    phone: cleanText(fd.phone) || undefined,
    status: apiToUi(o.status),
    createdAt: o.createdAt, updatedAt: o.updatedAt,
    paymentMethod: (o.paymentMethod || "").toLowerCase(),
    total: typeof o.total === "number" ? o.total : parseFloat(o.total ?? "") || 0,
    currency: (o.currency || "PEN").toUpperCase(),
    formData: fd,
    items: (o.items || []).map((i): OrderItem => {
      const price = Number(i.price) || 0, quantity = Number(i.quantity) || 0;
      return { itemId: i.itemId, slug: String(i.id ?? ""), name: i.name, img: i.image || "", price, quantity, total: `${price * quantity}`, details: i.details ?? null, ...(i.done === true ? { done: true } : {}) };
    }),
    hasProof: !!o.hasProof,
    statusNote: o.statusNote || undefined,
    trackUrl: o.trackUrl || undefined,
    chatUnread: o.chatUnread ?? 0, chatLastAt: o.chatLastAt ?? null,
    reviewStatus: o.reviewStatus ?? null, receivedAt: o.receivedAt ?? null,
    chatState: o.chatState ?? null, chatProblem: !!o.chatProblem,
    refundAmount: o.refundAmount ?? null, refundedAt: o.refundedAt ?? null,
    refunds: Array.isArray(o.refunds) && o.refunds.length ? o.refunds.map((f) => ({ amount: Number(f.amount) || 0, currency: String(f.currency || o.currency || "PEN").toUpperCase(), at: String(f.at) })) : undefined,
    clubChoice: o.clubChoice ?? null, clubCodeSent: !!o.clubCodeSent,
    auto: Array.isArray(o.auto) ? o.auto : [], autoReady: o.autoReady ?? 0,
    autoTargets: Array.isArray(o.autoTargets) ? o.autoTargets : [], autoOff: !!o.autoOff, giftOff: !!o.giftOff,
    deliveredAt: o.deliveredAt ?? null,
    proofSeenIn: (o.proofSeenIn ?? []).map((p) => ({ id: String(p.id ?? ""), orderId: String(p.orderId ?? "") })).filter((p) => p.id),
    sameNumber: !!o.sameNumber || twin,
    newProof: !!o.newProof,
    guest: !!o.guest,
    tiktokStep: tiktokStepOf(o.tiktokStep), tiktokInside: o.tiktokInside === true || undefined,
  };
}

/** Usuarios registrados; null si el servidor falló (se conservan los de la última carga buena). */
export async function fetchUsers(): Promise<ApiUser[] | null> {
  try {
    const res = await adminFetch("/api/admin-users");
    const json = await res.json().catch(() => null);
    if (!res.ok || !json || json.success === false || !Array.isArray(json.users)) return null;
    return json.users as ApiUser[];
  } catch { return null; }
}

// ── Cambio de estado ──
/** Aviso interno "cambió el estado de un pedido": el panel lo refleja al instante, sin esperar a recargar. */
export const STATUS_EVENT = "ks:order-status";
export interface StatusChange { dbId: string; ui: string; note?: string; amount?: number }
/** Aviso interno "lo que se ve ya no es lo último": el panel vuelve a pedir ese pedido (detail) o todos los que muestra. */
export const RELOAD_EVENT = "ks:orders-reload";

/** `from`: estado que veía la persona (clave del panel o del servidor). Si otra persona ya lo cambió, no se pisa.
 *  `quiet`: al cancelar, sin correo ni aviso al cliente. */
export type PushOpts = StatusOpts & { from?: string; quiet?: boolean };

interface Extra { accept?: string[]; again?: boolean }

/** Cambia el estado de un pedido (con capturas de la entrega o del reembolso y el monto devuelto). `extra`: avisos que ya se
 *  aceptaron, uno por uno. Devuelve true o el error (para mostrarlo). */
export async function pushStatus(dbId: string, uiStatus: string, opts: PushOpts = {}, extra: Extra = {}): Promise<true | string> {
  const api = STATUS[uiStatus]?.api ?? uiStatus;
  const { note, images, amount, link, from, quiet, tiktok } = opts;
  const { again } = extra, accept = extra.accept ?? opts.accept ?? [];
  try {
    const res = await adminFetch("/api/admin-orders/status", {
      method: "PATCH", headers: { "Content-Type": "application/json" }, ...(images?.length ? { timeoutMs: 120_000 } : {}),
      body: JSON.stringify({ id: Number(dbId), status: api, ...(from ? { from: STATUS[from]?.api ?? from } : {}), ...(note ? { note } : {}),
        ...(images?.length ? { images } : {}), ...(amount != null ? { amount } : {}), ...(link ? { link } : {}), ...(tiktok ? { tiktok } : {}), ...(quiet && api === "cancelled" ? { notify: false } : {}),
        ...(accept.length ? { accept } : {}), ...(again ? { again } : {}) }),
    });
    const json = await res.json().catch(() => ({}));
    if (res.ok && json?.success !== false) {
      window.dispatchEvent(new CustomEvent<StatusChange>(STATUS_EVENT, { detail: { dbId, ui: uiStatus, note, amount } }));
      return true;
    }
    if (res.status === 401) return "Tu sesión se cerró. Vuelve a entrar al panel y repite el cambio.";
    const error = typeof json?.error === "string" ? json.error : "";
    // Otra persona (u otro aparato) llegó antes: se actualiza la pantalla y no se toca nada.
    if (["STATE_CHANGED", "ORDER_CHANGED", "ALREADY_REFUNDED", "ALREADY_CANCELLED"].includes(json?.code)) {
      window.dispatchEvent(new CustomEvent<string>(RELOAD_EVENT, { detail: dbId }));
      if (json.code === "ALREADY_REFUNDED") return error || "Este pedido ya se reembolsó: no se puede rechazar ni cancelar.";
      if (json.code === "ALREADY_CANCELLED") return error || "Este pedido ya está cancelado: no hay un pago que rechazar.";
      const now = typeof json.current === "string" ? apiToUi(json.current) : null;
      if (now && now === uiStatus) return `Alguien del equipo se adelantó: el pedido ya está en «${statusOf(now).label}».`;
      return now && STATUS[now] ? `No se cambió: alguien del equipo lo acaba de pasar a «${STATUS[now].label}». Revísalo antes de seguir.`
        : error || "No se cambió: el pedido acaba de cambiar de estado. Revisa cómo quedó e inténtalo de nuevo.";
    }
    // Ya se le devolvió dinero una vez: un segundo reembolso se confirma aparte.
    if (json?.code === "REFUND_AGAIN" && !again) {
      // `amount`: la suma de todo lo devuelto; `total` (el del pedido) solo viene si con este se pasaría.
      const p = (json.previous ?? {}) as { amount?: number | null; currency?: string; at?: string }, total = typeof json.total === "number" ? json.total : null;
      const before = p.amount != null ? money1(p.amount, p.currency) : "el dinero";
      const ok = await ask({ title: "A este cliente ya le devolviste dinero", tone: "danger", confirm: "Sí, es otro reembolso",
        body: [`Ya figura que le devolviste ${before}.${p.at ? ` La última vez fue el ${formatDate(p.at)}.` : ""}`,
          total !== null && `Ojo: con este le habrías devuelto ${money1((p.amount ?? 0) + (amount ?? total), p.currency)}, más de lo que pagó (${money1(total, p.currency)}).`,
          `Sigue solo si acabas de hacer OTRA transferencia${amount != null ? ` de ${money1(amount, p.currency)}` : ""}.`].filter(Boolean).join("\n\n") });
      return ok ? pushStatus(dbId, uiStatus, opts, { accept, again: true }) : `No se cambió: ya le habías devuelto ${before}.`;
    }
    // Hay una recarga comprándose sola: el cliente podría recibirla dos veces (o después de cancelar). Se pregunta antes.
    if (json?.code === "AUTO_IN_PROGRESS" && !accept.includes("running")) {
      const ok = await ask({ title: "Hay una recarga en camino", body: `${error}\n\nLa compra no se puede detener. ¿Cambiar el estado igual?`, tone: "danger", confirm: "Cambiar igual" });
      return ok ? pushStatus(dbId, uiStatus, opts, { accept: [...accept, "running"], again }) : "No se cambió: hay una recarga automática en curso.";
    }
    // Falta comprar algo que aún se puede anular: marcarlo Entregado dejaría al cliente sin esa recarga.
    if (json?.code === "AUTO_QUEUED" && !accept.includes("queued")) {
      const ok = await ask({ title: "Falta una recarga de este pedido", body: `${error}\n\n¿Ya la hiciste a mano y quieres marcarlo Entregado?`, tone: "danger", confirm: "Sí, ya la hice" });
      return ok ? pushStatus(dbId, uiStatus, opts, { accept: [...accept, "queued"], again }) : "No se cambió: todavía falta una recarga automática.";
    }
    // Mientras tanto se entró a su cuenta de TikTok (aquí aún no se veía): primero se cierra.
    if (json?.code === "TIKTOK_CLOSE" && !tiktok?.session) {
      const ok = await ask({ title: "Ya se entró a su cuenta de TikTok", body: error || CLOSE_TIKTOK, tone: "danger", check: `${CLOSED_TIKTOK}.`, confirm: "Ya la cerré: cambiarlo" });
      return ok ? pushStatus(dbId, uiStatus, { ...opts, tiktok: { card: true, session: true } }, { accept, again }) : "No se cambió: primero cierra la sesión de su cuenta de TikTok.";
    }
    // Un regalo que ya llegó, puede haber llegado o todavía puede salir: el servidor explica qué pasa y se acepta aparte.
    const gift = giftAskOf(json);
    if (gift && !accept.includes(gift.ask)) {
      const ok = await ask({ title: gift.title, body: gift.error, tone: "danger", confirm: gift.confirm });
      if (ok) return pushStatus(dbId, uiStatus, opts, { accept: [...accept, gift.ask], again });
      window.dispatchEvent(new CustomEvent<string>(RELOAD_EVENT, { detail: dbId }));
      return "No se cambió el pedido: revisa primero su regalo.";
    }
    // Rechazar también la captura nueva de un pago ya rechazado va en un solo paso. Si el servidor no lo acepta así, el pedido
    // vuelve antes a «Pago por verificar»: sin eso, al cliente no le llegaría el motivo nuevo.
    if (uiStatus === "rechazado" && from === "rechazado" && !json?.code) {
      const back = await pushStatus(dbId, "verificar", { from });
      return back === true ? pushStatus(dbId, "rechazado", { note, from: "verificar" }) : back;
    }
    return error || `No se pudo cambiar el estado (error ${res.status}).`;
  } catch (err) {
    if (!(err instanceof DOMException && err.name === "AbortError")) return OFFLINE;
    window.dispatchEvent(new CustomEvent<string>(RELOAD_EVENT, { detail: dbId }));
    return UNSURE;
  }
}
