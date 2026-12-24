// Lo que el panel pide y cambia en el servidor (siempre por /api/admin-…: la cookie del administrador autoriza).
import type { StatusOpts } from "../AdminChat";
import { cleanText } from "../orderFields";
import { confirmPaymentQuestion } from "../priceCheck";
import { autoConfirmNote, type AutoRow, type AutoTarget } from "@/lib/autoOrders";
import { ask } from "./ask";
import { formatDate, money1 } from "./format";
import { apiToUi, nextLabel, paymentName, STATUS, statusOf, STEP } from "./status";
import type { Order, OrderItem } from "./types";

interface ApiOrder {
  id?: string | number; orderId?: string | number; userEmail?: string;
  total?: number | string; currency?: string; paymentMethod?: string; status: string;
  formData?: Record<string, string>; createdAt: string; updatedAt?: string;
  items?: { id: string; itemId?: number; name: string; price: number; quantity: number; image?: string; details?: Record<string, string> | null }[];
  hasProof?: boolean; statusNote?: string | null; trackUrl?: string | null;
  chatUnread?: number; chatLastAt?: string | null;
  reviewStatus?: "pending" | "approved" | "hidden" | null; receivedAt?: string | null;
  chatState?: string | null; chatProblem?: boolean; refundAmount?: number | null; refundedAt?: string | null;
  clubChoice?: "code" | "access" | null; clubCodeSent?: boolean;
  auto?: AutoRow[]; autoReady?: number; autoTargets?: AutoTarget[]; autoOff?: boolean; deliveredAt?: string | null;
  proofSeenIn?: { id?: string | number; orderId?: string | number }[]; sameNumber?: boolean; guest?: boolean;
}
export interface ApiUser { email?: string; fullName?: string; username?: string; phone?: string; createdAt: string }

/** Pedidos del panel; null si el servidor falló (NO es lo mismo que "no hay pedidos"). `same`: nada cambió desde `last`. */
export async function fetchOrders(last: string | null): Promise<{ orders: Order[]; raw: string } | "same" | null> {
  try {
    const res = await fetch("/api/admin-orders", { cache: "no-store" });
    // Cookie de sesión ausente o caducada -> de vuelta al login.
    if (res.status === 401) {
      try { localStorage.removeItem("kidstore_admin_session"); } catch {}
      window.location.replace("/admin/login");
      return null;
    }
    const raw = await res.text();
    if (res.ok && raw === last) return "same"; // misma respuesta: no hace falta volver a dibujar todo
    const json = JSON.parse(raw);
    // Si el backend falla, el proxy responde 502 { success: false, orders: [] }: se descarta.
    if (!res.ok || !json || json.success === false) return null;
    const list = json.orders ?? json.data;
    if (!Array.isArray(list)) return null;

    // Defensa: deduplicar por número de pedido + email (por si quedan filas duplicadas antiguas). Se conserva la más reciente.
    const seen = new Map<string, ApiOrder>();
    for (const o of list as ApiOrder[]) {
      const key = `${o.userEmail ?? ""}::${o.orderId ?? o.id}`;
      const prev = seen.get(key);
      if (!prev || new Date(o.updatedAt || o.createdAt) >= new Date(prev.updatedAt || prev.createdAt)) seen.set(key, o);
    }
    const times = new Map<string, number>();
    for (const o of seen.values()) { const n = String(o.orderId ?? o.id); times.set(n, (times.get(n) ?? 0) + 1); }

    return { raw, orders: Array.from(seen.values()).map((o): Order => {
      const fd = o.formData || {}, id = String(o.orderId ?? o.id);
      return {
        dbId: String(o.id ?? o.orderId), id,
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
          return { itemId: i.itemId, slug: String(i.id ?? ""), name: i.name, img: i.image || "", price, quantity, total: `${price * quantity}`, details: i.details ?? null };
        }),
        hasProof: !!o.hasProof,
        statusNote: o.statusNote || undefined,
        trackUrl: o.trackUrl || undefined,
        chatUnread: o.chatUnread ?? 0, chatLastAt: o.chatLastAt ?? null,
        reviewStatus: o.reviewStatus ?? null, receivedAt: o.receivedAt ?? null,
        chatState: o.chatState ?? null, chatProblem: !!o.chatProblem,
        refundAmount: o.refundAmount ?? null, refundedAt: o.refundedAt ?? null,
        clubChoice: o.clubChoice ?? null, clubCodeSent: !!o.clubCodeSent,
        auto: Array.isArray(o.auto) ? o.auto : [], autoReady: o.autoReady ?? 0,
        autoTargets: Array.isArray(o.autoTargets) ? o.autoTargets : [], autoOff: !!o.autoOff,
        deliveredAt: o.deliveredAt ?? null,
        proofSeenIn: (o.proofSeenIn ?? []).map((p) => ({ id: String(p.id ?? ""), orderId: String(p.orderId ?? "") })).filter((p) => p.id),
        sameNumber: !!o.sameNumber || (times.get(id) ?? 0) > 1,
        guest: !!o.guest,
      };
    }) };
  } catch { return null; }
}

/** Usuarios registrados; null si el servidor falló (se conservan los de la última carga buena). */
export async function fetchUsers(): Promise<ApiUser[] | null> {
  try {
    const res = await fetch("/api/admin-users", { cache: "no-store" });
    const json = await res.json().catch(() => null);
    if (!res.ok || !json || json.success === false || !Array.isArray(json.users)) return null;
    return json.users as ApiUser[];
  } catch { return null; }
}

// ── Cambio de estado ──
/** Aviso interno "cambió el estado de un pedido": el panel lo refleja al instante, sin esperar a recargar. */
export const STATUS_EVENT = "ks:order-status";
export interface StatusChange { dbId: string; ui: string; note?: string; amount?: number }
/** Aviso interno "lo que se ve ya no es lo último": el panel vuelve a pedir los pedidos. */
export const RELOAD_EVENT = "ks:orders-reload";

/** Lo que hay que saber antes de confirmar un pago (qué no cuadra, qué se va a comprar solo) o null si nada llama la atención. */
export function confirmBody(o: Order): string | null {
  return confirmPaymentQuestion(o, money1(o.total, o.currency))?.replace(/^¿Confirmar el pago\?\s*/, "").replace(/(⚡|⚠|🖐)\uFE0F?\s*/gu, "") ?? null;
}

/** `from`: estado que veía la persona (clave del panel o del servidor). Si otra persona ya lo cambió, no se pisa. */
export type PushOpts = StatusOpts & { from?: string };

interface Extra { accept?: string[]; again?: boolean }

/** Cambia el estado de un pedido (con capturas de la entrega o del reembolso y el monto devuelto). `extra`: avisos que ya se
 *  aceptaron, uno por uno. Devuelve true o el error (para mostrarlo). */
export async function pushStatus(dbId: string, uiStatus: string, opts: PushOpts = {}, extra: Extra = {}): Promise<true | string> {
  const api = STATUS[uiStatus]?.api ?? uiStatus;
  const { note, images, amount, link, from } = opts;
  const { accept = [], again } = extra;
  try {
    const res = await fetch("/api/admin-orders/status", {
      method: "PATCH", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: Number(dbId), status: api, ...(from ? { from: STATUS[from]?.api ?? from } : {}), ...(note ? { note } : {}),
        ...(images?.length ? { images } : {}), ...(amount != null ? { amount } : {}), ...(link ? { link } : {}),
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
    if (json?.code === "STATE_CHANGED" || json?.code === "ORDER_CHANGED" || json?.code === "ALREADY_REFUNDED") {
      window.dispatchEvent(new Event(RELOAD_EVENT));
      if (json.code === "ALREADY_REFUNDED") return error || "Este pedido ya se reembolsó: no se puede rechazar ni cancelar.";
      const now = typeof json.current === "string" ? apiToUi(json.current) : null;
      if (now && now === uiStatus) return `Alguien del equipo se adelantó: el pedido ya está en «${statusOf(now).label}».`;
      return now && STATUS[now] ? `No se cambió: alguien del equipo lo acaba de pasar a «${STATUS[now].label}». Revísalo antes de seguir.`
        : error || "No se cambió: el pedido acaba de cambiar de estado. Revisa cómo quedó e inténtalo de nuevo.";
    }
    // Ya se le devolvió dinero una vez: un segundo reembolso se confirma aparte.
    if (json?.code === "REFUND_AGAIN" && !again) {
      const p = (json.previous ?? {}) as { amount?: number; currency?: string; at?: string };
      const before = `${p.amount != null ? money1(Number(p.amount), p.currency) : "el dinero"}${p.at ? ` el ${formatDate(p.at)}` : ""}`;
      const ok = await ask({ title: "A este cliente ya le devolviste dinero", tone: "danger", confirm: "Sí, es otro reembolso",
        body: `Ya figura que le devolviste ${before}.\n\nSigue solo si acabas de hacer OTRA transferencia${amount != null ? ` de ${money1(amount, p.currency)}` : ""}.` });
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
    return error || `No se pudo cambiar el estado (error ${res.status}).`;
  } catch {
    return "No se pudo conectar con el servidor. Inténtalo de nuevo.";
  }
}

/** Pregunta antes de un cambio de estado delicado (un toque no basta). null = la persona se arrepintió.
 *  Al cancelar se puede escribir un motivo (opcional) que el cliente ve en el correo y en el chat. */
export async function askStatusChange(o: Order, to: string): Promise<{ note?: string } | null> {
  if (to === "cancelado") {
    const r = await ask({ title: `¿Cancelar el pedido #${o.id}?`, body: "Al cliente le llega un aviso de que se canceló.", tone: "danger", confirm: "Cancelar el pedido",
      input: { label: "Motivo (opcional, el cliente lo verá)", max: 300 } });
    return r && { note: r.text || undefined };
  }
  if (to === "entregado") {
    return (await ask({ title: `¿Marcar el pedido #${o.id} como Entregado?`, body: "Al cliente le llega un aviso de que ya lo tiene.", tone: "success", confirm: nextLabel(to) })) && {};
  }
  // Confirmar el pago puede comprar algo (también al volver atrás desde Cancelado).
  const buys = to === "procesando" ? autoConfirmNote(o) : "";
  if ((STEP[to] ?? 0) < (STEP[o.status] ?? 0)) {
    const refunded = o.status === "reembolsado" && `Ya le devolviste ${money1(o.refundAmount ?? o.total, o.currency)}${o.refundedAt ? ` el ${formatDate(o.refundedAt)}` : ""}: sigue solo si te volvió a pagar.`;
    return (await ask({ title: `¿Regresar el pedido #${o.id} a «${statusOf(to).label}»?`, tone: "danger", confirm: "Sí, regresarlo",
      body: [refunded, `Ahora está en «${statusOf(o.status).label}». Los pedidos normalmente solo avanzan: hazlo solo para corregir un error.`, buys].filter(Boolean).join("\n\n") })) && {};
  }
  if (to === "procesando") {
    return (await ask({ title: `¿Confirmar el pago del pedido #${o.id}?`, tone: "success", confirm: nextLabel(to),
      body: confirmBody(o) ?? `Son ${money1(o.total, o.currency)} por ${paymentName(o.paymentMethod)}. Hazlo solo si ya viste el dinero en tu cuenta.` })) && {};
  }
  return {};
}
