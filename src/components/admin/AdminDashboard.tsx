"use client";

import { useState, useEffect, useCallback, useMemo, useRef } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import {
  LayoutDashboard, ShoppingBag, Users, LogOut, Shield,
  Clock, Check, X, Search, ChevronDown, RefreshCw, Package,
  Menu, AlertCircle, Eye, EyeOff, CheckCircle, XCircle,
  RotateCcw, Copy, CheckCheck, ExternalLink,
  Phone, Mail, Calendar, Hash, MessageCircle, Sparkles,
  ShieldCheck, Receipt, Star, BookOpen, ToggleRight, ArrowRight, Truck, PartyPopper, Undo2, Ticket, MessageCircleWarning, Zap, BookMarked,
} from "lucide-react";
import { useAdminAuth } from "@/context/AdminAuthContext";
import { TabChats, REJECT_REASONS, type StatusOpts } from "./AdminChat";
import { deliveryFields, differentAccounts, itemDetailsLine, orderInfoText, productKind, waPhone } from "./orderFields";
import { ProductThumb } from "./ProductThumb";
import { RegionTags } from "./RegionTag";
import { useVisibility } from "@/context/VisibilityContext";
import { gameKey, tabKey, productKey, isVisible as isVisibleBase } from "@/config/visibility";
import { CATALOG } from "@/config/catalog";
import { games } from "@/data";
import TabTemporada from "@/components/admin/TabTemporada";
import TabEntregas from "@/components/admin/TabEntregas";
import AutoBox from "@/components/admin/AutoBox";
import { AUTO_FIXED_EVENT, AUTO_TAG, autoConfirmNote, autoStage, needsHands, type AutoFixed, type AutoRow, type AutoTarget } from "@/lib/autoOrders";
import TabResenas from "@/components/admin/TabResenas";
import TabReclamos, { type ComplaintDrafts } from "@/components/admin/TabReclamos";
import AdminGuide from "@/components/admin/AdminGuide";
import { useAdminPush, AdminPushButton, AdminPushBanner, AdminPushHelp } from "@/components/admin/AdminPush";
import { onPushOpen } from "@/lib/push";
import { PROOF_FLOW_KEYS, flowOn, regionsText } from "@/lib/paymentProof";
import { checkOrderPrices, confirmPaymentQuestion } from "@/components/admin/priceCheck";
import Link from "next/link";

// ══════════════════════════════════════════════════════════════
// Types
// ══════════════════════════════════════════════════════════════
interface OrderItem {
  itemId?: number;       // línea del pedido en el backend (la usan las recargas automáticas)
  slug: string; name: string; img: string;
  price: number; quantity: number; total: string;
  details?: Record<string, string> | null; // datos de cuenta de ese producto (UID, usuario, servidor…)
}
interface Order {
  dbId: string;          // PK interna del backend — clave para cambiar estado
  id: string;            // número de pedido visible al cliente (order_id)
  email: string;
  customerName: string;
  phone?: string;
  status: string;        // verificar | pendiente | procesando | entregado | rechazado | cancelado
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
  refundAmount?: number | null; // reembolsado: cuánto se devolvió
  refundedAt?: string | null;
  clubChoice?: "code" | "access" | null; // Club de Fortnite Global: cómo eligió activarlo
  clubCodeSent?: boolean;                 // ya le enviamos el código del Club
  auto: AutoRow[];                        // recargas automáticas de este pedido
  autoReady: number;                      // productos que se comprarán solos al confirmar el pago
  autoTargets: AutoTarget[];              // …y a qué ID iría cada uno
  autoOff: boolean;                       // el servidor no tiene la clave: nadie consulta lo que quedó en curso
  deliveredAt?: string | null;            // última vez que se marcó Entregado (también si luego se reabrió)
}
interface Cliente {
  email: string;
  name: string;
  phone?: string;
  createdAt: string;
  registered: boolean;
}

// ══════════════════════════════════════════════════════════════
// Helpers
// ══════════════════════════════════════════════════════════════
function currencySymbol(c?: string): string {
  const s = (c || "PEN").toUpperCase();
  if (s === "PEN") return "S/";
  if (s === "EUR") return "€";
  if (s === "USD") return "$";
  return s;
}

function formatDate(iso: string): string {
  try {
    const d = new Date(iso);
    const dd = String(d.getDate()).padStart(2, "0");
    const mm = String(d.getMonth() + 1).padStart(2, "0");
    const yy = String(d.getFullYear()).slice(-2);
    const hh = String(d.getHours()).padStart(2, "0");
    const mi = String(d.getMinutes()).padStart(2, "0");
    return `${dd}/${mm}/${yy}, ${hh}:${mi}`;
  } catch { return iso; }
}

function relativeTime(iso: string): string {
  const t = new Date(iso).getTime();
  if (isNaN(t)) return "";
  const s = Math.floor((Date.now() - t) / 1000);
  if (s < 45) return "ahora mismo";
  if (s < 3600) return `hace ${Math.floor(s / 60)} min`;
  if (s < 86400) return `hace ${Math.floor(s / 3600)} h`;
  if (s < 604800) return `hace ${Math.floor(s / 86400)} d`;
  return formatDate(iso).split(",")[0];
}

/** Día (AAAA-MM-DD) en hora de Lima: "hoy" y el gráfico no dependen de la zona del navegador ni de UTC. */
function limaDay(d: string | number | Date): string {
  const t = new Date(d);
  return isNaN(t.getTime()) ? "" : t.toLocaleDateString("en-CA", { timeZone: "America/Lima" });
}

/** Dinero agrupado por moneda: los pedidos vienen en PEN y USD (EUR solo en pedidos antiguos) y no se
 *  pueden sumar entre sí. */
type Money = Record<string, number>;
function sumMoney(orders: Order[]): Money {
  return orders.reduce((acc, o) => {
    const c = (o.currency || "PEN").toUpperCase();
    acc[c] = (acc[c] || 0) + (o.total || 0);
    return acc;
  }, {} as Money);
}
function fmtMoney(m: Money): string {
  const parts = Object.entries(m)
    .filter(([, v]) => Math.abs(v) > 0.005)
    .sort((a, b) => b[1] - a[1])
    .map(([c, v]) => `${currencySymbol(c)} ${v.toFixed(2)}`);
  return parts.length ? parts.join("  ·  ") : "S/ 0.00";
}
function money1(amount: number, currency?: string): string {
  return `${currencySymbol(currency)} ${(amount || 0).toFixed(2)}`;
}

function waLink(phone: string | undefined, message: string): string | null {
  const p = waPhone(phone);
  return p ? `https://wa.me/${p}?text=${encodeURIComponent(message)}` : null;
}

// ── Status ─────────────────────────────────────────────────────
// Backend: payment_review | pending | processing | delivered | rejected | cancelled | refunded.
// "verificar" = el cliente subió la captura del pago y falta revisarla; "rechazado" = pago no
// válido (con motivo que ve el cliente).
const STATUS: Record<string, { label: string; help: string; color: string; bg: string; border: string; icon: React.ReactNode; api: string }> = {
  verificar:  { label: "Pago por verificar",    help: "El cliente subió la captura de su pago: revísala y confirma o rechaza.", color: "#C084FC", bg: "rgba(192,132,252,0.12)", border: "rgba(192,132,252,0.32)", icon: <Receipt size={12} />, api: "payment_review" },
  pendiente:  { label: "Esperando pago",        help: "Pedido por WhatsApp: el cliente aún no envía su comprobante.", color: "#F59E0B", bg: "rgba(245,158,11,0.10)", border: "rgba(245,158,11,0.28)", icon: <Clock size={12} />,       api: "pending" },
  procesando: { label: "Pagado · por entregar", help: "El pago está confirmado: haz la entrega y márcalo Entregado.", color: "#60A5FA", bg: "rgba(96,165,250,0.10)", border: "rgba(96,165,250,0.28)", icon: <RotateCcw size={12} />,   api: "processing" },
  entregado:  { label: "Entregado",             help: "Ya se entregó. El cliente puede confirmar y dejar su reseña.", color: "#22C55E", bg: "rgba(34,197,94,0.10)",  border: "rgba(34,197,94,0.28)",  icon: <CheckCircle size={12} />, api: "delivered" },
  cancelado:  { label: "Cancelado",             help: "Pedido anulado.", color: "#EF4444", bg: "rgba(239,68,68,0.10)",  border: "rgba(239,68,68,0.28)",  icon: <XCircle size={12} />,     api: "cancelled" },
  rechazado:  { label: "Pago rechazado",        help: "El pago no era válido; el cliente ve el motivo.", color: "#F87171", bg: "rgba(248,113,113,0.10)", border: "rgba(248,113,113,0.30)", icon: <XCircle size={12} />,    api: "rejected" },
  reembolsado: { label: "Reembolsado",          help: "Le devolviste el dinero; la captura del reembolso está en el chat.", color: "#F9A8D4", bg: "rgba(244,114,182,0.10)", border: "rgba(244,114,182,0.30)", icon: <Undo2 size={12} />, api: "refunded" },
};
const STATUS_ORDER = ["verificar", "pendiente", "procesando", "entregado", "reembolsado", "rechazado", "cancelado"];
/** Estados que esperan una acción tuya (resumen, contador del menú). */
const NEEDS_ACTION = ["verificar", "pendiente"];
/** "Esperando pago" (WhatsApp) con más de 48 h: casi siempre quedó abandonado. Sigue en la lista de
 *  Pedidos, pero ya no cuenta como tarea pendiente. */
const STALE_PENDING_MS = 48 * 3600_000;
const isStalePending = (o: { status: string; createdAt: string }, now: number) =>
  o.status === "pendiente" && now - new Date(o.createdAt).getTime() > STALE_PENDING_MS;
const needsAction = (o: { status: string; createdAt: string }, now: number) =>
  NEEDS_ACTION.includes(o.status) && !isStalePending(o, now);
/** Pagados de verdad (para lo gastado por cliente y los más vendidos). */
const isPaid = (o: { status: string }) => o.status === "procesando" || o.status === "entregado";
/** Orden de los pasos: ir a un número menor es "volver atrás" (se pide confirmación). */
const STEP: Record<string, number> = { pendiente: 0, verificar: 0, rechazado: 0, procesando: 1, entregado: 2, cancelado: 3, reembolsado: 3 };
/** Siguiente paso lógico del flujo (para el botón rápido). */
const NEXT_STATUS: Record<string, string | null> = {
  verificar: "procesando", pendiente: "procesando", procesando: "entregado", entregado: null, cancelado: null, rechazado: null, reembolsado: null,
};
/** Texto del botón rápido (confirmar un comprobante se llama "Confirmar pago"). */
const nextLabel = (_from: string, to: string) =>
  to === "procesando" ? "Confirmar pago" : to === "entregado" ? "Marcar entregado" : STATUS[to].label;
function apiToUi(s: string): string {
  return s === "pending" ? "pendiente" : s === "processing" ? "procesando"
    : s === "delivered" ? "entregado" : s === "cancelled" ? "cancelado"
    : s === "payment_review" ? "verificar" : s === "rejected" ? "rechazado" : s === "refunded" ? "reembolsado" : s;
}

const PAYMENT: Record<string, { label: string; color: string; bg: string }> = {
  yape:          { label: "Yape",          color: "#8B5CF6", bg: "rgba(139,92,246,0.12)" },
  plin:          { label: "Plin",          color: "#22D3EE", bg: "rgba(34,211,238,0.12)" },
  transferencia: { label: "Transferencia", color: "#60A5FA", bg: "rgba(96,165,250,0.12)" },
  paypal:        { label: "PayPal",        color: "#3B82F6", bg: "rgba(59,130,246,0.14)" },
  binance:       { label: "Binance",       color: "#F0B90B", bg: "rgba(240,185,11,0.12)" },
  bizum:         { label: "Bizum",         color: "#22D3EE", bg: "rgba(34,211,238,0.12)" }, // ya no se ofrece: solo pedidos antiguos
};
function paymentInfo(m: string) { return PAYMENT[m] ?? { label: m || "—", color: "#AA91FF", bg: "rgba(170,145,255,0.12)" }; }

// ── Shared styles ──────────────────────────────────────────────
const card = { background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.06)", borderRadius: 16 };
const cardInner = { background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.05)", borderRadius: 12 };

// Menú agrupado; cada sección dice para qué sirve (para cualquier administrador nuevo).
const NAV_GROUPS: { title: string; items: { id: string; icon: React.ReactNode; label: string; desc: string }[] }[] = [
  { title: "Día a día", items: [
    { id: "dashboard",   icon: <LayoutDashboard size={17} />, label: "Inicio",            desc: "Lo que hay que hacer ahora" },
    { id: "chats",       icon: <MessageCircle size={17} />,   label: "Chats",             desc: "Habla con el cliente, confirma y entrega" },
    { id: "pedidos",     icon: <ShoppingBag size={17} />,     label: "Pedidos",           desc: "Todos los pedidos y su estado" },
    { id: "resenas",     icon: <Star size={17} />,            label: "Reseñas",           desc: "Se publican solas; revisa las retenidas" },
    { id: "reclamos",    icon: <BookMarked size={17} />,      label: "Reclamos",          desc: "Libro de Reclamaciones: 15 días hábiles para responder" },
  ] },
  { title: "Tienda", items: [
    { id: "clientes",    icon: <Users size={17} />,           label: "Clientes",          desc: "Quién compró y quién tiene cuenta" },
    { id: "auto",        icon: <Zap size={17} />,             label: "Entregas automáticas", desc: "Recargas que se compran y entregan solas" },
    { id: "flujo",       icon: <ToggleRight size={17} />,     label: "Cobro con captura", desc: "Qué juegos piden captura y usan chat" },
    { id: "visibilidad", icon: <EyeOff size={17} />,          label: "Qué se muestra",    desc: "Ocultar juegos, pestañas o productos" },
    { id: "temporada",   icon: <Sparkles size={17} />,        label: "Temporada",         desc: "Decoración de fechas especiales" },
  ] },
  { title: "Ayuda", items: [
    { id: "guia",        icon: <BookOpen size={17} />,        label: "Guía rápida",       desc: "Cómo atender un pedido, paso a paso" },
  ] },
];
const NAV = NAV_GROUPS.flatMap((g) => g.items);

// ══════════════════════════════════════════════════════════════
// API
// ══════════════════════════════════════════════════════════════
// Formato de GET /admin/orders y GET /admin/users del backend.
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
}
interface ApiUser { email?: string; fullName?: string; username?: string; phone?: string; createdAt: string }

/** Pedidos del panel; null si el servidor falló (NO es lo mismo que "no hay pedidos"). */
async function fetchOrders(): Promise<Order[] | null> {
  try {
    const res = await fetch(`/api/admin-orders`, { cache: "no-store" });
    // Cookie de sesión ausente o caducada -> de vuelta al login.
    if (res.status === 401 && typeof window !== "undefined") {
      try { localStorage.removeItem("kidstore_admin_session"); } catch {}
      window.location.replace("/admin/login");
      return null;
    }
    const json = await res.json().catch(() => null);
    // Si el backend falla, el proxy responde 502 { success: false, orders: [] }: se descarta.
    if (!res.ok || !json || json.success === false) return null;
    const raw = json.orders ?? json.data;
    if (!Array.isArray(raw)) return null;

    // Defensa: deduplicar por número de pedido + email (por si quedan filas
    // duplicadas antiguas). Se conserva la más reciente.
    const seen = new Map<string, ApiOrder>();
    for (const o of raw as ApiOrder[]) {
      const key = `${o.userEmail ?? ""}::${o.orderId ?? o.id}`;
      const prev = seen.get(key);
      if (!prev || new Date(o.updatedAt || o.createdAt) >= new Date(prev.updatedAt || prev.createdAt)) {
        seen.set(key, o);
      }
    }

    return Array.from(seen.values()).map((o): Order => {
      const fd = o.formData || {};
      return {
        dbId: String(o.id ?? o.orderId),
        id: String(o.orderId ?? o.id),
        email: (o.userEmail || "").toLowerCase(),
        customerName: fd.name || (o.userEmail || "").split("@")[0] || "Cliente",
        phone: fd.phone || undefined,
        status: apiToUi(o.status),
        createdAt: o.createdAt,
        updatedAt: o.updatedAt,
        paymentMethod: o.paymentMethod || "",
        total: typeof o.total === "number" ? o.total : parseFloat(o.total ?? "") || 0,
        currency: (o.currency || "PEN").toUpperCase(),
        formData: fd,
        items: (o.items || []).map((i): OrderItem => {
          const price = Number(i.price) || 0, quantity = Number(i.quantity) || 0;
          return {
            itemId: i.itemId, slug: String(i.id ?? ""), name: i.name, img: i.image || "",
            price, quantity, total: `${price * quantity}`, details: i.details ?? null,
          };
        }),
        hasProof: !!o.hasProof,
        statusNote: o.statusNote || undefined,
        trackUrl: o.trackUrl || undefined,
        chatUnread: o.chatUnread ?? 0,
        chatLastAt: o.chatLastAt ?? null,
        reviewStatus: o.reviewStatus ?? null,
        receivedAt: o.receivedAt ?? null,
        chatState: o.chatState ?? null,
        chatProblem: !!o.chatProblem,
        refundAmount: o.refundAmount ?? null,
        refundedAt: o.refundedAt ?? null,
        clubChoice: o.clubChoice ?? null,
        clubCodeSent: !!o.clubCodeSent,
        auto: Array.isArray(o.auto) ? o.auto : [],
        autoReady: o.autoReady ?? 0,
        autoTargets: Array.isArray(o.autoTargets) ? o.autoTargets : [],
        autoOff: !!o.autoOff,
        deliveredAt: o.deliveredAt ?? null,
      };
    });
  } catch { return null; }
}

/** Usuarios registrados; null si el servidor falló (se conservan los de la última carga buena). */
async function fetchUsers(): Promise<ApiUser[] | null> {
  try {
    const res = await fetch(`/api/admin-users`, { cache: "no-store" });
    const json = await res.json().catch(() => null);
    if (!res.ok || !json || json.success === false || !Array.isArray(json.users)) return null;
    return json.users as ApiUser[];
  } catch { return null; }
}

/** Clientes = registrados + quienes compraron como invitados. */
function buildClientes(registered: ApiUser[], orders: Order[]): Cliente[] {
  const map = new Map<string, Cliente>();
  for (const u of registered) {
    const email = (u.email || "").toLowerCase();
    if (!email) continue;
    map.set(email, {
      email, name: u.fullName || u.username || email.split("@")[0],
      phone: u.phone || undefined, createdAt: u.createdAt, registered: true,
    });
  }
  for (const o of orders) {
    if (!o.email) continue;
    const ex = map.get(o.email);
    if (!ex) {
      map.set(o.email, {
        email: o.email, name: o.customerName, phone: o.phone,
        createdAt: o.createdAt, registered: false,
      });
    } else {
      if (!ex.phone && o.phone) ex.phone = o.phone;
      // Invitado: su fecha es la del PRIMER pedido (los pedidos llegan del más nuevo al más antiguo).
      if (!ex.registered && new Date(o.createdAt).getTime() < new Date(ex.createdAt).getTime()) ex.createdAt = o.createdAt;
    }
  }
  return Array.from(map.values());
}

/** Aviso interno "cambió el estado de un pedido": el panel lo refleja al instante, sin esperar a recargar. */
const STATUS_EVENT = "ks:order-status";
interface StatusChange { dbId: string; ui: string; note?: string; amount?: number }

/** Cambia el estado de un pedido (con capturas de la entrega o del reembolso y el monto devuelto).
 *  `accept`: avisos de las recargas automáticas que ya se aceptaron, uno por uno. Devuelve true o el error (para mostrarlo). */
async function pushStatus(dbId: string, uiStatus: string, opts: StatusOpts = {}, accept: string[] = []): Promise<true | string> {
  const api = STATUS[uiStatus]?.api ?? uiStatus;
  const { note, images, amount, link } = opts;
  try {
    const res = await fetch(`/api/admin-orders/status`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: Number(dbId), status: api, ...(note ? { note } : {}),
        ...(images?.length ? { images } : {}), ...(amount != null ? { amount } : {}), ...(link ? { link } : {}), ...(accept.length ? { accept } : {}) }),
    });
    const json = await res.json().catch(() => ({}));
    if (res.ok && json?.success !== false) {
      window.dispatchEvent(new CustomEvent<StatusChange>(STATUS_EVENT, { detail: { dbId, ui: uiStatus, note, amount } }));
      return true;
    }
    // Hay una recarga comprándose sola: el cliente podría recibirla dos veces (o después de cancelar). Se pregunta antes.
    if (json?.code === "AUTO_IN_PROGRESS" && !accept.includes("running")) {
      return window.confirm(`⚡ ${json.error}\n\nLa compra no se puede detener. ¿Cambiar el estado igual?`)
        ? pushStatus(dbId, uiStatus, opts, [...accept, "running"]) : "No se cambió: hay una recarga automática en curso.";
    }
    // Falta comprar algo que aún se puede anular: marcarlo Entregado dejaría al cliente sin esa recarga.
    if (json?.code === "AUTO_QUEUED" && !accept.includes("queued")) {
      return window.confirm(`⚡ ${json.error}\n\n¿Ya la hiciste a mano y quieres marcarlo Entregado?`)
        ? pushStatus(dbId, uiStatus, opts, [...accept, "queued"]) : "No se cambió: todavía falta una recarga automática.";
    }
    return typeof json?.error === "string" && json.error ? json.error : `No se pudo cambiar el estado (error ${res.status}).`;
  } catch {
    return "No se pudo conectar con el servidor. Inténtalo de nuevo.";
  }
}

/** Pregunta antes de un cambio de estado delicado (un toque no basta). null = el admin se arrepintió.
 *  Al cancelar se puede escribir un motivo (opcional) que el cliente ve en el correo y en el chat. */
function askStatusChange(o: Order, to: string): { note?: string } | null {
  if (to === "cancelado") {
    const r = window.prompt(`¿Cancelar el pedido #${o.id}? Al cliente le llega un aviso de que se canceló.\n\nMotivo (opcional, el cliente lo verá):`, "");
    if (r === null) return null;
    return { note: r.trim().slice(0, 300) || undefined };
  }
  if (to === "entregado") {
    return window.confirm(`¿Marcar el pedido #${o.id} como Entregado?\n\nAl cliente le llega un aviso de que ya lo tiene.`) ? {} : null;
  }
  // Confirmar el pago puede comprar algo (también al volver atrás desde Cancelado).
  const buys = to === "procesando" ? autoConfirmNote(o) : "";
  if ((STEP[to] ?? 0) < (STEP[o.status] ?? 0)) {
    return window.confirm(`¿Regresar el pedido #${o.id} de «${STATUS[o.status]?.label ?? o.status}» a «${STATUS[to]?.label ?? to}»?\n\nLos pedidos normalmente solo avanzan: hazlo solo para corregir un error.${buys ? `\n\n${buys}` : ""}`) ? {} : null;
  }
  if (to === "procesando") {
    return window.confirm(`¿Confirmar el pago del pedido #${o.id} (${money1(o.total, o.currency)} por ${paymentInfo(o.paymentMethod).label})?\n\nHazlo solo si ya viste el dinero en tu cuenta.${buys ? `\n\n${buys}` : ""}`) ? {} : null;
  }
  return {};
}

// ══════════════════════════════════════════════════════════════
// Small shared UI
// ══════════════════════════════════════════════════════════════
function CopyBtn({ text, label }: { text: string; label?: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      onClick={(e) => { e.stopPropagation(); navigator.clipboard.writeText(text).catch(() => {}); setCopied(true); setTimeout(() => setCopied(false), 1800); }}
      className="flex items-center gap-1 text-[10px] px-2 py-1 rounded-lg transition-all hover:opacity-70 flex-shrink-0"
      style={{ background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.08)", color: "rgba(255,255,255,0.7)" }}>
      {copied ? <CheckCheck size={10} /> : <Copy size={10} />}
      {copied ? "Copiado" : (label ?? "Copiar")}
    </button>
  );
}

function StatusPill({ status }: { status: string }) {
  const s = STATUS[status] ?? STATUS.pendiente;
  return (
    <span title={s.help} className="inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-full whitespace-nowrap"
      style={{ color: s.color, background: s.bg, border: `1px solid ${s.border}` }}>
      {s.icon} {s.label}
    </span>
  );
}

function WhatsAppButton({ order, compact }: { order: Order; compact?: boolean }) {
  const msg = [
    `¡Hola ${order.customerName}! 👋 Te escribo de KidStore por tu pedido #${order.id}:`,
    "",
    ...order.items.map(i => `• ${i.name}${i.quantity > 1 ? ` x${i.quantity}` : ""}`),
    "",
    `Total: ${money1(order.total, order.currency)} — ${paymentInfo(order.paymentMethod).label}`,
    "",
    order.status === "pendiente"
      ? "¿Me confirmas el comprobante de pago para procesarlo? 🎮"
      : order.status === "verificar"
      ? "Recibimos tu comprobante y lo estamos verificando. En unos minutos te confirmo. 🙌"
      : order.status === "procesando" && order.hasProof
      ? "¡Tu pago está confirmado! ✅ Para la entrega necesito entrar a tu cuenta: ¿me pasas el correo o usuario? Si te llega un código de verificación, envíamelo por aquí. 🎮"
      : order.status === "entregado"
      ? "¡Listo, tu pedido fue entregado! ✅ Gracias por comprar en KidStore. 💜"
      : order.status === "rechazado"
      ? `No pudimos confirmar tu pago${order.statusNote ? ` (${order.statusNote})` : ""}. ¿Me ayudas a revisarlo? 🙏`
      : "Seguimos con la entrega. Cualquier duda me dices. 🎮",
  ].join("\n");
  const link = waLink(order.phone, msg);
  if (!link) return (
    <span className="text-[10px] px-2 py-1.5 rounded-lg" style={{ color: "rgba(255,255,255,0.5)", background: "rgba(255,255,255,0.03)" }}>
      Sin teléfono
    </span>
  );
  return (
    <a href={link} target="_blank" rel="noopener noreferrer" onClick={(e) => e.stopPropagation()}
      className="flex items-center gap-1.5 rounded-lg font-bold transition-all hover:scale-[1.03]"
      style={{
        background: "linear-gradient(135deg,#22C55E,#16A34A)", color: "#fff",
        fontSize: compact ? 11 : 12, padding: compact ? "6px 10px" : "8px 12px",
      }}>
      <MessageCircle size={compact ? 12 : 13} /> WhatsApp
    </a>
  );
}

// Todo el pedido en texto (el mismo resumen que "Copiar todo" en el chat).
const orderSummaryText = (o: Order) => orderInfoText(o, STATUS[o.status]?.label ?? o.status);

/** Aviso del sistema. En Android `new Notification` lanza un error: ahí lo muestra /sw.js. */
function systemNotify(title: string, options: NotificationOptions) {
  if (!("Notification" in window) || Notification.permission !== "granted") return;
  try { new Notification(title, options); }
  catch { navigator.serviceWorker?.getRegistration("/").then((r) => r?.showNotification(title, options)).catch(() => {}); }
}

type AudioRef = { current: AudioContext | null };
function getAudio(ref: AudioRef) {
  if (!ref.current) {
    const Ctx = window.AudioContext || (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    try { if (Ctx) ref.current = new Ctx(); } catch {}
  }
  return ref.current;
}
/** Dos pitidos cortos: pedido, mensaje o problema nuevo. */
function playChime(ref: AudioRef) {
  // Recién iniciada la sesión basta con haber pulsado «Entrar»: no hace falta tocar nada más en el panel.
  if (!ref.current && navigator.userActivation?.hasBeenActive === false) return;
  const ctx = getAudio(ref);
  if (!ctx) return;
  try {
    ctx.resume();
    const beep = (freq: number, at: number) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain); gain.connect(ctx.destination);
      osc.type = "sine";
      osc.frequency.value = freq;
      const t0 = ctx.currentTime + at;
      gain.gain.setValueAtTime(0.0001, t0);
      gain.gain.exponentialRampToValueAtTime(0.35, t0 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.42);
      osc.start(t0); osc.stop(t0 + 0.42);
    };
    beep(880, 0); beep(1174, 0.16);
  } catch {}
}

/** Lo que falta por hacer (el número del Inicio y de la pestaña del navegador). */
interface ComplaintsSummary { open: number; soon: number; overdue: number; supplierComplete: boolean }

function countTodo(orders: Order[], now: number) {
  return orders.filter(o => needsAction(o, now)).length
    + orders.filter(o => needsHands(o, now)).length // lo que se está recargando solo y va a tiempo no es una tarea
    + orders.filter(o => o.reviewStatus === "pending").length
    + orders.filter(o => o.hasProof && (o.chatUnread > 0 || o.chatProblem)).length;
}

// ══════════════════════════════════════════════════════════════
// ROOT
// ══════════════════════════════════════════════════════════════
export default function AdminDashboard() {
  const router = useRouter();
  const { admin, loading, logoutAdmin } = useAdminAuth();
  const [tab, setTabState] = useState("dashboard");
  // Filtro con el que se abre "Pedidos" desde una tarea del inicio (p. ej. "Pagado · por entregar").
  const [ordersFilter, setOrdersFilter] = useState("todos");
  const setTab = (t: string, filter?: string) => { setOrdersFilter(filter ?? "todos"); setTabState(t); };
  const [sidebar, setSidebar] = useState(false);
  const [orders, setOrders] = useState<Order[]>([]);
  const [clientes, setClientes] = useState<Cliente[]>([]);
  const [lastSync, setLastSync] = useState<Date | null>(null);
  // Libro de Reclamaciones: cuántas hojas faltan responder (null = aún no se sabe).
  const [complaints, setComplaints] = useState<ComplaintsSummary | null>(null);
  const [complaintDrafts, setComplaintDrafts] = useState<ComplaintDrafts>({ openId: null, replies: {} });
  const loadComplaints = useCallback(async () => {
    const res = await fetch("/api/admin-complaints?summary=1", { cache: "no-store" }).catch(() => null);
    const json = res?.ok ? await res.json().catch(() => null) : null;
    if (json?.success) setComplaints(json);
  }, []);
  useEffect(() => {
    if (!admin) return;
    let alive = true;
    const run = () => { if (alive) void loadComplaints(); };
    run();
    const iv = setInterval(run, 60_000);
    return () => { alive = false; clearInterval(iv); };
  }, [admin, loadComplaints]);
  // Última carga fallida (servidor caído): se conservan los datos anteriores y se muestra un aviso.
  const [syncError, setSyncError] = useState(false);
  // Hora de referencia para "hoy", los pedidos viejos, etc. (se actualiza con cada intento de carga).
  const [now, setNow] = useState(() => Date.now());
  // Chat abierto desde otra pestaña ("Revisar comprobante", avisos, "Abrir chat"). `seq` cambia en cada
  // apertura: así un aviso abre su chat aunque la pestaña Chats ya esté montada o sea el mismo chat.
  const [chatFocus, setChatFocus] = useState<{ id: string; seq: number } | null>(null);
  // Mensaje nuevo o problema reportado (problems = cuántos clientes; 0 = es un mensaje).
  const [chatToast, setChatToast] = useState<{ order: Order; problems: number } | null>(null);
  useEffect(() => {
    if (!chatToast) return;
    const t = setTimeout(() => setChatToast(null), chatToast.problems ? 60_000 : 20_000);
    return () => clearTimeout(t);
  }, [chatToast]);
  const closeChatToast = useCallback((dbId: string) => setChatToast((t) => (t?.order.dbId === dbId ? null : t)), []); // ya lo estás viendo
  const openChat = (dbId: string) => {
    setChatFocus((f) => ({ id: dbId, seq: (f?.seq ?? 0) + 1 }));
    setTabState("chats"); setSidebar(false);
    closeChatToast(dbId);
  };

  // Avisos push: /admin?chat=<id> abre ese chat; /admin?tab=<pestaña> abre la pestaña.
  useEffect(() => {
    const go = (url: string) => {
      const q = new URL(url, window.location.origin).searchParams;
      const chat = q.get("chat");
      const t = q.get("tab");
      if (chat && /^\d{1,12}$/.test(chat)) {
        setChatFocus((f) => ({ id: chat, seq: (f?.seq ?? 0) + 1 }));
        setTabState("chats"); setSidebar(false);
        closeChatToast(chat);
      }
      else if (t && NAV.some((n) => n.id === t)) { setOrdersFilter("todos"); setTabState(t); setSidebar(false); }
    };
    if (window.location.search) {
      go(window.location.href);
      window.history.replaceState(null, "", "/admin");
    }
    return onPushOpen(go);
  }, [closeChatToast]);

  useEffect(() => { if (!loading && !admin) router.push("/admin/login"); }, [admin, loading, router]);

  // Carga de pedidos y clientes. Si el servidor falla se CONSERVA lo último bueno (una lista vacía
  // haría creer que todo está al día, cerraría el chat abierto y luego avisaría "Nuevo pedido" de todos).
  const usersRef = useRef<ApiUser[]>([]);
  const reqSeq = useRef(0);      // nº de la última carga pedida
  const appliedSeq = useRef(0);  // nº de la última carga aplicada (una respuesta más vieja se descarta)
  const refresh = useCallback(async () => {
    const my = ++reqSeq.current;
    const ords = await fetchOrders();
    const users = ords ? await fetchUsers() : null;
    if (my < appliedSeq.current) return;
    appliedSeq.current = my;
    setNow(Date.now());
    if (!ords) { setSyncError(true); return; }
    if (users) usersRef.current = users;
    setOrders(ords);
    setClientes(buildClientes(usersRef.current, ords));
    setLastSync(new Date());
    setSyncError(false);
  }, []);

  // Recargar sin amontonar peticiones: si algo cambia mientras se carga, se vuelve a cargar al terminar
  // (así nunca se queda con datos de antes del cambio).
  const loadingRef = useRef(false);
  const againRef = useRef(false);
  const lastLoadAt = useRef(0);
  const reload = useCallback(async () => {
    if (loadingRef.current) { againRef.current = true; return; }
    loadingRef.current = true;
    try {
      do { againRef.current = false; await refresh(); lastLoadAt.current = Date.now(); } while (againRef.current);
    } finally { loadingRef.current = false; }
  }, [refresh]);

  // Novedades al instante: el servidor responde en cuanto cambia cualquier pedido (nuevo pedido, estado,
  // mensaje del cliente, reseña…), también si el cambio lo hizo otro administrador u otro dispositivo.
  const eventsOkAt = useRef(0);
  useEffect(() => {
    let alive = true;
    let ctrl: AbortController | null = null;
    (async () => {
      let since = 0;
      let fails = 0;
      while (alive) {
        ctrl = new AbortController();
        let data: { success?: boolean; changed?: boolean; at?: number } | null = null;
        try {
          const res = await fetch(`/api/admin-orders/events${since ? `?since=${since}&wait=1` : ""}`, { cache: "no-store", signal: ctrl.signal });
          if (res.ok) data = await res.json().catch(() => null);
        } catch { /* sin conexión o cortado a propósito */ }
        if (!alive) return;
        if (data?.success && typeof data.at === "number") {
          fails = 0;
          eventsOkAt.current = Date.now();
          if (since && data.changed) reload();
          since = data.at;
        } else {
          fails += 1;
          eventsOkAt.current = 0;
          await new Promise((r) => setTimeout(r, Math.min(30_000, 2000 * fails)));
        }
      }
    })();
    // Al volver a la pestaña o recuperar la conexión: recarga y retoma la espera de inmediato.
    const wake = () => { if (document.visibilityState === "visible") { ctrl?.abort(); reload(); } };
    document.addEventListener("visibilitychange", wake);
    window.addEventListener("online", wake);
    return () => {
      alive = false; ctrl?.abort();
      document.removeEventListener("visibilitychange", wake);
      window.removeEventListener("online", wake);
    };
  }, [reload]);

  // Primera carga y, por si los avisos al instante fallan, refresco cada 10 s (cada 30 s si funcionan).
  useEffect(() => {
    reload();
    const iv = setInterval(() => {
      const live = Date.now() - eventsOkAt.current < 45_000;
      if (live && Date.now() - lastLoadAt.current < 30_000) return;
      reload();
    }, 10_000);
    return () => clearInterval(iv);
  }, [reload]);

  // Cambio de estado hecho desde este panel: se ve al instante (sin esperar a la recarga, que va detrás).
  useEffect(() => {
    const onStatus = (e: Event) => {
      const d = (e as CustomEvent<StatusChange>).detail;
      if (!d?.dbId) return;
      const at = new Date().toISOString();
      // Una recarga que ya estaba en camino traería el estado anterior: se descarta.
      appliedSeq.current = reqSeq.current + 1;
      setOrders((os) => os.map((o) => o.dbId !== d.dbId ? o : {
        ...o, status: d.ui, updatedAt: at,
        ...(d.ui !== o.status ? { chatState: null, chatProblem: false } : {}),
        ...(["rechazado", "cancelado", "reembolsado"].includes(d.ui) ? { statusNote: d.note || undefined } : {}),
        ...(d.ui === "reembolsado" ? { refundAmount: d.amount ?? o.total, refundedAt: at } : {}),
      }));
      reload();
    };
    // Lo mismo con un ID recién corregido: si se confirma enseguida, la pregunta ya muestra el bueno.
    const onFixed = (e: Event) => {
      const d = (e as CustomEvent<AutoFixed>).detail;
      if (!d?.dbId) return;
      appliedSeq.current = reqSeq.current + 1;
      setOrders((os) => os.map((o) => o.dbId !== d.dbId ? o
        : { ...o, autoTargets: o.autoTargets.map((t) => (d.items.includes(t.item) ? { ...t, uid: d.uid, server: d.server, raw: d.uid, noServer: t.noServer && !d.server } : t)) }));
      reload();
    };
    window.addEventListener(STATUS_EVENT, onStatus);
    window.addEventListener(AUTO_FIXED_EVENT, onFixed);
    return () => { window.removeEventListener(STATUS_EVENT, onStatus); window.removeEventListener(AUTO_FIXED_EVENT, onFixed); };
  }, [reload]);

  // ── Notificaciones ───────────────────────────────────────────
  const audioRef = useRef<AudioContext | null>(null);
  const knownIds = useRef<Set<string>>(new Set());
  const newestKnown = useRef(0); // fecha del pedido más reciente que ya conocíamos
  const firstLoad = useRef(true);
  const [toast, setToast] = useState<Order | null>(null);
  // Temporizador del aviso: uno nuevo reemplaza al anterior (si no, el viejo cerraría el nuevo).
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => { if (toastTimer.current) clearTimeout(toastTimer.current); }, []);
  const knownChats = useRef<Map<string, { unread: number; problem: boolean }> | null>(null);
  const push = useAdminPush();
  // Con los avisos push activos en este dispositivo, el aviso del sistema lo muestra /sw.js (sin duplicar).
  const pushOn = useRef(false);
  useEffect(() => { pushOn.current = push.state === "on"; }, [push.state]);

  useEffect(() => {
    // Desbloquear el audio con la primera interacción (política de autoplay).
    const unlock = () => { getAudio(audioRef)?.resume().catch(() => {}); };
    window.addEventListener("pointerdown", unlock);
    window.addEventListener("keydown", unlock);
    return () => { window.removeEventListener("pointerdown", unlock); window.removeEventListener("keydown", unlock); };
  }, []);

  useEffect(() => {
    if (!lastSync) return; // aún sin la primera respuesta buena
    const ts = (o: Order) => new Date(o.createdAt).getTime() || 0;
    const remember = () => {
      orders.forEach(o => knownIds.current.add(o.dbId));
      newestKnown.current = orders.reduce((m, o) => Math.max(m, ts(o)), newestKnown.current);
    };
    if (firstLoad.current) {
      remember();
      firstLoad.current = false;
      return;
    }
    // Nuevo = no lo conocíamos Y es más reciente que lo último conocido (margen de 5 min para pedidos
    // que entran casi a la vez). Así una carga rara o tras un corte no avisa de pedidos viejos.
    const fresh = orders.filter(o => !knownIds.current.has(o.dbId) && ts(o) > newestKnown.current - 5 * 60_000);
    remember();
    if (fresh.length === 0) return;

    const latest = [...fresh].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())[0];
    playChime(audioRef);
    if (!pushOn.current) {
      systemNotify(`🛒 Nuevo pedido #${latest.id}`, {
        body: [`${latest.customerName} — ${money1(latest.total, latest.currency)}`, regionsText(latest.items), latest.items.map(i => i.name).join(", ")].filter(Boolean).join(" · "),
        icon: "/brand/kidstore-isotipo.png",
      });
    }
    setToast(latest);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 25000);
  }, [orders, lastSync]);

  // Mensajes nuevos de clientes en el chat (sonido + aviso). Un pedido recién llegado ya avisa arriba.
  // Un problema reportado avisa aunque ya no haya nada sin leer: con ese chat a la vista se marca leído al
  // instante.
  useEffect(() => {
    if (!lastSync) return;
    const prev = knownChats.current;
    knownChats.current = new Map(orders.map(o => [o.dbId, { unread: o.chatUnread, problem: o.chatProblem }]));
    if (!prev) return;
    const problems = orders.filter(o => o.chatProblem && prev.get(o.dbId)?.problem === false);
    const o = problems[0] ?? orders.find(o => o.chatUnread > (prev.get(o.dbId)?.unread ?? Infinity));
    if (!o) return;
    playChime(audioRef);
    // Un problema a la vista no lo tapa un mensaje normal; si llega otro problema, se suman.
    setChatToast((t) => t?.problems
      ? (problems.length ? { order: t.order, problems: t.problems + problems.length } : t)
      : { order: o, problems: problems.length });
    if (!pushOn.current) {
      if (problems.length) problems.forEach(p => systemNotify(`⚠️ Problema con el pedido #${p.id}`, { body: p.customerName, icon: "/brand/kidstore-isotipo.png" }));
      else systemNotify(`💬 Mensaje nuevo · pedido #${o.id}`, { body: o.customerName, icon: "/brand/kidstore-isotipo.png" });
    }
  }, [orders, lastSync]);

  // Pestaña del navegador: "(3) Panel — KidStore" mientras haya cosas por hacer.
  useEffect(() => {
    const n = countTodo(orders, now) + (complaints?.open ?? 0);
    document.title = n > 0 ? `(${n}) Panel — KidStore` : "Panel — KidStore";
  }, [orders, now, complaints]);

  if (loading || !admin) return (
    <div data-theme="dark" className="min-h-screen flex items-center justify-center" style={{ background: "var(--bg)" }}>
      <span className="w-8 h-8 border-2 border-t-transparent rounded-full animate-spin"
        style={{ borderColor: "var(--primary)", borderTopColor: "transparent" }} />
    </div>
  );

  const pending = orders.filter(o => needsAction(o, now)).length;
  // Mensajes sin leer; un problema sin resolver cuenta aunque ya hayas leído el chat.
  const unreadChats = orders.reduce((n, o) => n + (o.hasProof ? Math.max(o.chatUnread, o.chatProblem ? 1 : 0) : 0), 0);
  const pendingReviews = orders.filter(o => o.reviewStatus === "pending").length;
  const todo = countTodo(orders, now) + (complaints?.open ?? 0);
  // Desde el chat: puede llevar capturas de la entrega o del reembolso y devuelve el error del servidor.
  // La lista se actualiza al instante (aviso STATUS_EVENT) y se recarga detrás, sin hacer esperar.
  const setStatusFromChat = (dbId: string, ui: string, opts?: StatusOpts) => pushStatus(dbId, ui, opts);
  const syncAgo = lastSync ? relativeTime(lastSync.toISOString()) : "";

  return (
    <div data-theme="dark" className="h-screen supports-[height:100dvh]:h-dvh flex overflow-hidden" style={{ background: "var(--bg)", color: "var(--text)" }}>

      {/* Toast */}
      {toast && (
        // En el celular ocupa el ancho (con márgenes) en vez de salirse de la pantalla.
        <div className="fixed top-3 left-3 right-3 sm:left-auto sm:top-4 sm:right-4 z-[100]" style={{ animation: "fadeSlideIn 0.3s ease" }}>
          <div className="flex items-center gap-3 px-4 sm:px-5 py-3.5 sm:py-4 rounded-2xl shadow-2xl sm:min-w-[320px]"
            style={{ background: "var(--brand-panel)", border: "1px solid rgba(255,255,255,0.15)" }}>
            <div className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0" style={{ background: "rgba(255,255,255,0.15)" }}>
              <ShoppingBag size={18} className="text-white" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-xs font-bold text-white/70">🔔 Nuevo pedido #{toast.id}{toast.status === "verificar" ? " · pago por verificar" : ""}</p>
              <p className="flex gap-2 text-sm font-bold text-white">
                <span className="truncate">{toast.customerName}</span>
                <span className="flex-shrink-0">{money1(toast.total, toast.currency)}</span>
              </p>
              <div className="flex items-center gap-1.5 text-xs text-white/70">
                {regionsText(toast.items) && (
                  <span className="flex gap-1 rounded-md flex-shrink-0" style={{ background: "rgba(10,8,24,0.72)" }}><RegionTags items={toast.items} /></span>
                )}
                <span className="truncate">{toast.items.map(i => i.name).join(", ")}</span>
              </div>
            </div>
            <button onClick={() => { setToast(null); if (toast.hasProof) openChat(toast.dbId); else setTab("pedidos"); }}
              className="text-[10px] px-3 py-1.5 rounded-lg font-bold text-white flex-shrink-0" style={{ background: "rgba(255,255,255,0.2)" }}>
              Ver
            </button>
            <button onClick={() => setToast(null)} className="text-white/40 hover:text-white/80 flex-shrink-0"><X size={14} /></button>
          </div>
        </div>
      )}

      {chatToast && (
        <div className="fixed left-3 right-3 sm:left-auto sm:right-4 z-[100]" style={{ top: toast ? 124 : 16, animation: "fadeSlideIn 0.3s ease" }}>
          <div className="flex items-center gap-3 px-4 sm:px-5 py-3.5 sm:py-4 rounded-2xl shadow-2xl sm:min-w-[300px]"
            style={{ background: chatToast.problems ? "#7F1D1D" : "#14532D", border: "1px solid rgba(255,255,255,0.15)" }}>
            {chatToast.problems ? <MessageCircleWarning size={18} className="text-white flex-shrink-0" /> : <MessageCircle size={18} className="text-white flex-shrink-0" />}
            <div className="flex-1 min-w-0">
              <p className="text-xs font-bold text-white/80">
                {chatToast.problems > 1 ? `⚠️ ${chatToast.problems} clientes reportaron un problema`
                  : `${chatToast.problems ? "⚠️ Reportó un problema" : "💬 Mensaje nuevo"} · pedido #${chatToast.order.id}`}
              </p>
              <p className="text-sm font-bold text-white truncate">{chatToast.order.customerName}{chatToast.problems > 1 ? ` y ${chatToast.problems - 1} más` : ""}</p>
            </div>
            <button onClick={() => { setChatToast(null); openChat(chatToast.order.dbId); }}
              className="text-[10px] px-3 py-1.5 rounded-lg font-bold text-white flex-shrink-0" style={{ background: "rgba(255,255,255,0.2)" }}>
              Abrir
            </button>
            <button onClick={() => setChatToast(null)} className="text-white/40 hover:text-white/80 flex-shrink-0"><X size={14} /></button>
          </div>
        </div>
      )}

      {/* Sidebar */}
      <aside className={`fixed inset-y-0 left-0 z-50 w-64 flex flex-col transition-transform duration-300 lg:translate-x-0 lg:static lg:z-auto ${sidebar ? "translate-x-0" : "-translate-x-full"}`}
        style={{ background: "var(--surface)", borderRight: "1px solid rgba(255,255,255,0.06)" }}>
        <div className="flex items-center gap-3 px-5 py-4" style={{ borderBottom: "1px solid rgba(255,255,255,0.05)" }}>
          <Image src="/brand/kidstore-imagotipo.png" alt="KidStore" width={161} height={42}
            className="object-contain" />
        </div>

        <div className="mx-3 mt-4 mb-2 px-3 py-3 rounded-2xl" style={{ background: "rgba(124,104,214,0.06)", border: "1px solid rgba(124,104,214,0.14)" }}>
          <div className="flex items-center gap-2.5 mb-1.5">
            <div className="w-8 h-8 rounded-xl flex items-center justify-center text-xs font-black text-[var(--on-primary)] flex-shrink-0"
              style={{ background: "var(--primary)" }}>
              {admin.name[0]}
            </div>
            <div className="min-w-0">
              <p className="text-[13px] font-bold text-white truncate">{admin.name}</p>
              <p className="text-[10px] truncate" style={{ color: "rgba(255,255,255,0.6)" }}>{admin.email}</p>
            </div>
          </div>
          <div className="flex items-center gap-1.5 ml-[42px]">
            <Shield size={9} style={{ color: "var(--primary)" }} />
            <span className="text-[10px] font-bold uppercase tracking-[0.12em]" style={{ color: "var(--primary)" }}>
              {admin.role === "owner" ? "Propietario" : "Colaborador"}
            </span>
          </div>
        </div>

        <nav className="flex-1 px-3 mt-2 pb-3 overflow-y-auto" aria-label="Secciones del panel">
          {NAV_GROUPS.map(group => (
            <div key={group.title} className="mt-3 first:mt-1">
              <p className="px-3 mb-1 text-[11px] font-bold uppercase tracking-[0.14em]" style={{ color: "rgba(255,255,255,0.7)" }}>{group.title}</p>
              <div className="space-y-0.5">
                {group.items.map(item => {
                  const active = tab === item.id;
                  const badge = item.id === "dashboard" ? todo
                    : item.id === "pedidos" ? pending
                    : item.id === "chats" ? unreadChats
                    : item.id === "resenas" ? pendingReviews
                    : item.id === "reclamos" ? complaints?.open ?? 0 : 0;
                  return (
                    <button key={item.id} onClick={() => { setTab(item.id); setSidebar(false); }}
                      aria-current={active ? "page" : undefined}
                      className="w-full flex items-start gap-3 px-3 py-2 rounded-xl text-left transition-all hover:bg-white/[0.04]"
                      style={{ background: active ? "rgba(124,104,214,0.16)" : undefined, boxShadow: active ? "inset 3px 0 0 var(--primary)" : undefined }}>
                      <span className="mt-0.5" style={{ color: active ? "var(--primary)" : "rgba(255,255,255,0.55)" }}>{item.icon}</span>
                      <span className="flex-1 min-w-0">
                        <span className="block text-[14px] font-semibold" style={{ color: active ? "#fff" : "rgba(255,255,255,0.82)" }}>{item.label}</span>
                        <span className="block text-[11px] leading-snug" style={{ color: "rgba(255,255,255,0.5)" }}>{item.desc}</span>
                      </span>
                      {badge > 0 && (
                        <span className="mt-0.5 text-[11px] font-black min-w-5 h-5 px-1.5 flex items-center justify-center rounded-full"
                          style={item.id === "chats" ? { background: "#22C55E", color: "#06210f" } : { background: "#F59E0B", color: "#1f1300" }}>{badge}</span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        <div className="p-3" style={{ borderTop: "1px solid rgba(255,255,255,0.05)" }}>
          <button onClick={() => { logoutAdmin(); router.push("/admin/login"); }}
            className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-[13px] font-semibold transition-all hover:opacity-70"
            style={{ color: "#EF4444", background: "rgba(239,68,68,0.06)", border: "1px solid rgba(239,68,68,0.12)" }}>
            <LogOut size={14} /> Cerrar sesión
          </button>
        </div>
      </aside>

      {sidebar && <div className="fixed inset-0 z-40 lg:hidden" style={{ background: "rgba(0,0,0,0.65)" }} onClick={() => setSidebar(false)} />}

      {/* Main */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        <header className="flex items-center justify-between px-4 lg:px-6 h-16 flex-shrink-0"
          style={{ background: "var(--surface)", borderBottom: "1px solid rgba(255,255,255,0.05)" }}>
          <div className="flex items-center gap-3 min-w-0">
            <button className="lg:hidden" onClick={() => setSidebar(true)} aria-label="Abrir menú" style={{ color: "rgba(255,255,255,0.5)" }}><Menu size={20} /></button>
            <div className="min-w-0">
              <p className="text-[16px] font-bold text-white truncate">{NAV.find(n => n.id === tab)?.label}</p>
              <p className="text-[12px] truncate" style={{ color: "rgba(255,255,255,0.55)" }}>
                {NAV.find(n => n.id === tab)?.desc}
                {lastSync && <span className="hidden md:inline"> · actualizado {relativeTime(lastSync.toISOString())}</span>}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <AdminPushButton push={push} />
            <button onClick={reload}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[12px] font-medium transition-all hover:opacity-70"
              style={{ background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.07)", color: "rgba(255,255,255,0.7)" }}>
              <RefreshCw size={12} /> Actualizar
            </button>
            <Link href="/" target="_blank"
              className="hidden sm:flex items-center gap-1.5 text-[12px] font-medium px-3 py-1.5 rounded-xl transition-all hover:opacity-70"
              style={{ background: "rgba(206,116,58,0.08)", border: "1px solid rgba(206,116,58,0.2)", color: "var(--primary)" }}>
              <ExternalLink size={12} /> Ver tienda
            </Link>
          </div>
        </header>

        <main className="flex-1 overflow-auto p-4 lg:p-6" style={{ background: "var(--bg)" }}>
          {syncError && (
            <div role="status" className="mb-4 flex items-center gap-2 rounded-xl px-4 py-2.5 text-[13px] font-semibold"
              style={{ background: "rgba(239,68,68,0.10)", border: "1px solid rgba(239,68,68,0.3)", color: "#FCA5A5" }}>
              <AlertCircle size={15} className="flex-shrink-0" />
              <span>
                Sin conexión con el servidor · {lastSync ? `datos de ${syncAgo === "ahora mismo" ? "hace un momento" : syncAgo}` : "aún sin datos"}.
                <span className="font-normal" style={{ color: "rgba(255,255,255,0.6)" }}> Reintentando solo…</span>
              </span>
            </div>
          )}
          {tab === "dashboard"   && <AdminPushBanner push={push} />}
          {tab === "dashboard"   && <TabDashboard name={admin.name} orders={orders} clientes={clientes} now={now} synced={!!lastSync} complaints={complaints} onChangeTab={setTab} onOpenChat={openChat} />}
          {tab === "pedidos"     && <TabPedidos key={ordersFilter} initialStatus={ordersFilter} orders={orders} onOpenChat={openChat} />}
          {tab === "chats"       && <TabChats orders={orders} now={now} focusId={chatFocus?.id ?? null} focusSeq={chatFocus?.seq ?? 0} onSetStatus={setStatusFromChat} onSelect={closeChatToast} />}
          {tab === "resenas"     && <TabResenas onOpenChat={openChat} onChanged={reload} />}
          {tab === "reclamos"    && <TabReclamos drafts={complaintDrafts} setDrafts={setComplaintDrafts} onOpenChat={openChat} onChanged={loadComplaints}
            findOrder={(ref, email) => orders.find(o => o.hasProof && o.id === ref && o.email.toLowerCase() === email.toLowerCase())?.dbId ?? null} />}
          {tab === "clientes"    && <TabClientes clientes={clientes} orders={orders} />}
          {tab === "visibilidad" && <TabVisibilidad />}
          {tab === "temporada"   && <TabTemporada />}
          {tab === "flujo"       && <TabFlujo />}
          {tab === "auto"        && <TabEntregas onOpenChat={openChat} />}
          {tab === "guia"        && <AdminGuide />}
        </main>
      </div>
      <AdminPushHelp push={push} />
    </div>
  );
}

// ══════════════════════════════════════════════════════════════
// RESUMEN
// ══════════════════════════════════════════════════════════════
function TabDashboard({ name, orders, clientes, now, synced, complaints, onChangeTab, onOpenChat }: {
  name: string; orders: Order[]; clientes: Cliente[]; now: number; synced: boolean; complaints: ComplaintsSummary | null;
  onChangeTab: (t: string, filter?: string) => void; onOpenChat: (dbId: string) => void;
}) {
  // Primero los comprobantes por verificar (el cliente ya pagó), luego los pendientes.
  const pending = orders.filter(o => needsAction(o, now))
    .sort((a, b) => NEEDS_ACTION.indexOf(a.status) - NEEDS_ACTION.indexOf(b.status));
  const processing = orders.filter(o => o.status === "procesando");
  const delivered = orders.filter(o => o.status === "entregado");

  // Días en hora de Lima (no en UTC: a las 7 p. m. de Lima ya sería "mañana").
  const perDay = new Map<string, number>();
  for (const o of orders) { const k = limaDay(o.createdAt); perDay.set(k, (perDay.get(k) ?? 0) + 1); }
  const ordersToday = perDay.get(limaDay(now)) ?? 0;

  // Ingresos entregados (por moneda — no se suman entre sí)
  const revenue = sumMoney(delivered);

  // Últimos 14 días — nº de pedidos por día (agnóstico de moneda). Lima no cambia de hora: 24 h = 1 día.
  const days: { key: string; label: string; count: number }[] = [];
  for (let i = 13; i >= 0; i--) {
    const key = limaDay(now - i * 86400000);
    days.push({ key, label: String(Number(key.slice(8))), count: perDay.get(key) ?? 0 });
  }
  const maxDay = Math.max(...days.map(d => d.count), 1);

  // Top productos por unidades (solo pedidos pagados: sin cancelados, rechazados ni sin pagar)
  const prodMap = new Map<string, { name: string; units: number }>();
  for (const o of orders.filter(isPaid)) for (const it of o.items) {
    const e = prodMap.get(it.name) || { name: it.name, units: 0 };
    e.units += it.quantity;
    prodMap.set(it.name, e);
  }
  const topProducts = [...prodMap.values()].sort((a, b) => b.units - a.units).slice(0, 6);

  const KPIS = [
    { label: "Pedidos hoy", value: String(ordersToday), color: "#AA91FF", icon: <ShoppingBag size={17} />, hint: `${orders.length} en total`, go: "pedidos" },
    { label: "Entregados",  value: String(delivered.length),  color: "#22C55E", icon: <CheckCircle size={17} />, hint: "Completados con éxito" },
    { label: "Ingresos",    value: fmtMoney(revenue),          color: "#22C55E", icon: <Receipt size={17} />,     hint: "De pedidos entregados (cada moneda aparte)" },
    { label: "Clientes",    value: String(clientes.length),    color: "var(--primary)", icon: <Users size={17} />, hint: `${clientes.filter(c => c.registered).length} con cuenta · ${clientes.filter(c => !c.registered).length} invitados`, go: "clientes" },
  ];

  const oldest = (list: Order[]) => [...list].sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime())[0];
  const toVerify = orders.filter(o => o.status === "verificar");
  const byWait = (a: Order, b: Order) => new Date(a.chatLastAt || a.createdAt).getTime() - new Date(b.chatLastAt || b.createdAt).getTime();
  // Un problema sigue aquí hasta que se cierra el chat o el cliente confirma que lo recibió, aunque ya lo hayas leído.
  const problems = orders.filter(o => o.hasProof && o.chatProblem).sort(byWait);
  const unread = orders.filter(o => o.hasProof && o.chatUnread > 0 && !o.chatProblem).sort(byWait);
  const waiting = orders.filter(o => o.status === "pendiente" && !isStalePending(o, now));
  const reviews = orders.filter(o => o.reviewStatus === "pending");
  // Club de Fortnite Global: eligieron activarlo con un código y aún no se lo enviamos.
  const clubCodes = orders.filter(o => o.status === "procesando" && o.clubChoice === "code" && !o.clubCodeSent);
  // Recargas automáticas: las que no salieron las termina el equipo; las que tardan, se vigilan; las que van a tiempo no
  // son una tarea. Un pedido pagado siempre está en una de estas listas, salvo que TODO se esté recargando solo.
  const autoHelp = processing.filter(o => autoStage(o, now) === "stuck");
  const autoLate = processing.filter(o => autoStage(o, now) === "slow");
  const toDeliver = processing.filter(o => needsHands(o, now) && !autoHelp.includes(o) && !autoLate.includes(o));
  // Los pedidos por WhatsApp (sin captura) no tienen chat: se ven en Pedidos.
  const openOrder = (o: Order) => (o.hasProof ? onOpenChat(o.dbId) : onChangeTab("pedidos", "procesando"));
  const lawTask = { n: complaints?.open ?? 0, color: complaints?.soon ? "#F87171" : "#93C5FD", icon: <BookMarked size={20} />, title: "Reclamos por responder",
    help: complaints?.overdue ? "Hay hojas con el plazo vencido: respóndelas ya." : complaints?.soon ? "Alguna vence en 3 días hábiles o menos: respóndela hoy." : "Libro de Reclamaciones: la ley te da 15 días hábiles para responder.",
    cta: "Ver reclamos", go: () => onChangeTab("reclamos") };
  const TASKS = [
    ...(complaints?.soon ? [lawTask] : []), // por vencer: va primero
    { n: problems.length, color: "#F87171", icon: <MessageCircleWarning size={20} />, title: "Clientes con un problema",
      help: "Resuélvelo por el chat. Se quita cuando el cliente confirme o pulses «Resuelto: cerrar chat».", cta: "Atender", go: () => onOpenChat(problems[0].dbId) },
    { n: toVerify.length, color: STATUS.verificar.color, icon: <Receipt size={20} />, title: "Pagos por verificar",
      help: "Revisa la captura y confirma o rechaza el pago.", cta: "Revisar el más antiguo", go: () => onOpenChat(oldest(toVerify).dbId) },
    { n: autoHelp.length, color: "#FBBF24", icon: <Zap size={20} />, title: "Recargas que no salieron solas",
      help: "Ábrelo: ahí dice por qué. Reinténtala, corrige el ID o hazla a mano.", cta: "Ver la más antigua", go: () => openOrder(oldest(autoHelp)) },
    { n: autoLate.length, color: "#FDBA74", icon: <Zap size={20} />, title: "Recargas que están tardando",
      help: "Llevan más de 10 minutos. No las hagas a mano todavía: podrían llegar dos veces.", cta: "Ver la más antigua", go: () => openOrder(oldest(autoLate)) },
    { n: clubCodes.length, color: "#34D399", icon: <Ticket size={20} />, title: "Códigos del Club por enviar",
      help: "Eligieron activar el Club con un código: pégalo en su chat con «Código del Club».", cta: "Enviar el más antiguo", go: () => onOpenChat(oldest(clubCodes).dbId) },
    { n: unread.length, color: "#22C55E", icon: <MessageCircle size={20} />, title: "Chats con mensajes nuevos",
      help: "El cliente te escribió y espera respuesta.", cta: "Responder", go: () => onOpenChat(unread[0].dbId) },
    { n: toDeliver.length, color: STATUS.procesando.color, icon: <Truck size={20} />, title: "Pagados, por entregar",
      help: "Ya pagaron: haz la entrega y márcalos Entregado.", cta: "Ver cuáles", go: () => onChangeTab("pedidos", "procesando") },
    { n: waiting.length, color: STATUS.pendiente.color, icon: <Clock size={20} />, title: "Esperando pago (WhatsApp)",
      help: "Pedidos sin captura de las últimas 48 h: escríbeles por WhatsApp.", cta: "Ver cuáles", go: () => onChangeTab("pedidos", "pendiente") },
    { n: reviews.length, color: "#FBBF24", icon: <Star size={20} />, title: "Reseñas por revisar",
      help: "Retenidas por posibles insultos o datos personales: publícalas u ocúltalas.", cta: "Ir a reseñas", go: () => onChangeTab("resenas") },
    ...(complaints?.soon ? [] : [lawTask]),
    { n: complaints && !complaints.supplierComplete ? 1 : 0, color: "#FBBF24", icon: <BookMarked size={20} />, title: "Libro de Reclamaciones sin tus datos",
      help: "Pon tu razón social, RUC y dirección: la ley pide que salgan en cada hoja.", cta: "Completarlos", go: () => onChangeTab("reclamos") },
  ];
  const open = TASKS.filter(t => t.n > 0);
  const hour = Number(new Date().toLocaleString("en-US", { timeZone: "America/Lima", hour: "numeric", hour12: false }));
  const hello = hour < 12 ? "Buenos días" : hour < 19 ? "Buenas tardes" : "Buenas noches";

  return (
    <div className="space-y-5">
      {/* Lo que hay que hacer ahora */}
      <section className="rounded-2xl p-5" style={{ ...card, background: "linear-gradient(135deg, rgba(124,104,214,0.14), rgba(255,255,255,0.03))" }}>
        <h2 className="text-xl font-black text-white">{hello}, {name.split(" ")[0]} 👋</h2>
        <p className="text-[14px] mt-0.5" style={{ color: "rgba(255,255,255,0.7)" }}>
          {!synced ? "Cargando los pedidos…" : open.length === 0 ? "No hay nada pendiente. Te avisaremos con un sonido cuando llegue algo." : "Esto es lo que hay que hacer ahora, en orden de prioridad:"}
        </p>
        {!synced ? null : open.length === 0 ? (
          <div className="mt-4 flex items-center gap-3 rounded-xl px-4 py-3" style={{ background: "rgba(34,197,94,0.10)", border: "1px solid rgba(34,197,94,0.3)" }}>
            <PartyPopper size={22} style={{ color: "#4ADE80" }} />
            <p className="text-[14px] font-semibold" style={{ color: "#BBF7D0" }}>Todo al día ✅</p>
          </div>
        ) : (
          <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {open.map(t => (
              <button key={t.title} onClick={t.go}
                className="group text-left rounded-xl p-4 flex gap-3 transition-all hover:-translate-y-0.5"
                style={{ background: "rgba(0,0,0,0.25)", border: `1px solid ${t.color}55` }}>
                <span className="w-11 h-11 rounded-xl flex items-center justify-center flex-shrink-0" style={{ background: `${t.color}22`, color: t.color }}>{t.icon}</span>
                <span className="flex-1 min-w-0">
                  <span className="flex items-baseline gap-2">
                    <span className="text-2xl font-black" style={{ color: t.color }}>{t.n}</span>
                    <span className="text-[14px] font-bold text-white">{t.title}</span>
                  </span>
                  <span className="block text-[12px] mt-0.5" style={{ color: "rgba(255,255,255,0.6)" }}>{t.help}</span>
                  <span className="inline-flex items-center gap-1 mt-2 text-[12px] font-bold" style={{ color: t.color }}>
                    {t.cta} <ArrowRight size={13} className="transition-transform group-hover:translate-x-0.5" />
                  </span>
                </span>
              </button>
            ))}
          </div>
        )}
      </section>

      {/* Cómo avanza un pedido (leyenda de colores) */}
      <section className="rounded-2xl px-5 py-4" style={card}>
        <p className="text-[12px] font-bold uppercase tracking-[0.12em] mb-3" style={{ color: "rgba(255,255,255,0.55)" }}>Cómo avanza un pedido</p>
        <ol className="flex flex-wrap items-center gap-2">
          {["verificar", "procesando", "entregado"].map((st, i) => (
            <li key={st} className="flex items-center gap-2">
              {i > 0 && <ArrowRight size={14} style={{ color: "rgba(255,255,255,0.6)" }} />}
              <span title={STATUS[st].help}><StatusPill status={st} /></span>
            </li>
          ))}
          <li className="text-[12px] ml-1" style={{ color: "rgba(255,255,255,0.55)" }}>
            Si el pago no es válido: <StatusPill status="rechazado" /> · <button onClick={() => onChangeTab("guia")} className="underline hover:text-white">Ver la guía completa</button>
          </li>
        </ol>
      </section>

      {/* KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {KPIS.map(k => (
          <button key={k.label} onClick={() => k.go && onChangeTab(k.go)}
            className={`rounded-2xl p-4 text-left ${k.go ? "cursor-pointer hover:opacity-90 transition-all" : "cursor-default"}`}
            style={card}>
            <div className="flex items-center gap-2 mb-2.5">
              <div className="w-8 h-8 rounded-xl flex items-center justify-center flex-shrink-0"
                style={{ background: `${k.color}18`, color: k.color }}>{k.icon}</div>
              <p className="text-[10px] font-bold uppercase tracking-[0.1em]" style={{ color: "rgba(255,255,255,0.6)" }}>{k.label}</p>
            </div>
            {/* Sin truncate: "S/ … · $ …" (Ingresos) baja de línea en vez de cortar los dólares */}
            <p className="text-xl sm:text-2xl font-black mb-0.5 leading-tight break-words" style={{ color: k.color }}>{k.value}</p>
            <p className="text-[11px]" style={{ color: "rgba(255,255,255,0.5)" }}>{k.hint}</p>
          </button>
        ))}
      </div>

      {/* Necesitan atención */}
      <div className="rounded-2xl overflow-hidden" style={card}>
        <div className="px-5 py-3.5 flex items-center justify-between" style={{ borderBottom: "1px solid rgba(255,255,255,0.05)" }}>
          <p className="text-[13px] font-bold text-white flex items-center gap-2">
            {pending.length > 0 && <span className="w-2 h-2 rounded-full" style={{ background: "#F59E0B" }} />}
            Pedidos que esperan algo de ti
          </p>
          {pending.length > 0 && <button onClick={() => onChangeTab("pedidos")} className="text-[11px] font-semibold hover:opacity-70" style={{ color: "var(--primary)" }}>Ir a pedidos →</button>}
        </div>
        {pending.length === 0 ? (
          <div className="p-10 text-center">
            <CheckCircle size={26} className="mx-auto mb-2" style={{ color: "rgba(34,197,94,0.4)" }} />
            <p className="text-[12px]" style={{ color: "rgba(255,255,255,0.6)" }}>No hay pedidos pendientes. ¡Bien!</p>
          </div>
        ) : (
          <div className="divide-y divide-white/[0.06]">
            {pending.slice(0, 6).map(o => (
              <OrderRow key={o.dbId} order={o} onOpen={() => onOpenChat(o.dbId)} />
            ))}
          </div>
        )}
      </div>

      {/* Chart + top productos */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="lg:col-span-2 rounded-2xl p-5" style={card}>
          <p className="text-[13px] font-bold text-white mb-4">Pedidos · últimos 14 días</p>
          <div className="flex gap-1.5 h-36">
            {days.map(d => (
              <div key={d.key} className="flex-1 flex flex-col justify-end items-center gap-1.5 group">
                <span className="text-[10px] font-bold transition-opacity" style={{ color: "#AA91FF", opacity: d.count > 0 ? 1 : 0 }}>{d.count}</span>
                <div className="w-full rounded-md transition-all" style={{
                  height: `${Math.max((d.count / maxDay) * 100, 2)}%`,
                  minHeight: d.count > 0 ? 8 : 3,
                  background: d.count > 0 ? "var(--primary)" : "rgba(255,255,255,0.06)",
                }} />
                <span className="text-[10px]" style={{ color: "rgba(255,255,255,0.5)" }}>{d.label}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-2xl overflow-hidden" style={card}>
          <div className="px-5 py-3.5" style={{ borderBottom: "1px solid rgba(255,255,255,0.05)" }}>
            <p className="text-[13px] font-bold text-white">Productos más vendidos</p>
            <p className="text-[11px]" style={{ color: "rgba(255,255,255,0.5)" }}>Solo pedidos pagados o entregados</p>
          </div>
          <div className="divide-y divide-white/[0.06]">
            {topProducts.length === 0 && <div className="p-6 text-center text-[12px]" style={{ color: "rgba(255,255,255,0.5)" }}>Sin datos</div>}
            {topProducts.map((p, i) => (
              <div key={p.name} className="flex items-center gap-3 px-5 py-2.5">
                <span className="w-5 h-5 rounded-md flex items-center justify-center text-[10px] font-black flex-shrink-0"
                  style={{ background: i === 0 ? "rgba(206,116,58,0.15)" : "rgba(255,255,255,0.04)", color: i === 0 ? "var(--primary)" : "rgba(255,255,255,0.3)" }}>{i + 1}</span>
                <p className="text-[12px] font-medium truncate flex-1 text-white/90">{p.name}</p>
                <span className="text-[11px] font-bold flex-shrink-0" style={{ color: "#AA91FF" }}>{p.units}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

// ══════════════════════════════════════════════════════════════
// Fila de pedido reutilizable (resumen + acciones rápidas)
// ══════════════════════════════════════════════════════════════
function OrderRow({ order, onOpen }: { order: Order; onOpen: () => void }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const next = NEXT_STATUS[order.status];
  // Un pago con comprobante no se confirma a ciegas: primero se abre para ver la captura. Y un pedido
  // con chat se atiende siempre desde el chat (mensajes automáticos, captura de la entrega).
  const review = order.status === "verificar" || order.hasProof;

  async function advance() {
    if (!next) return;
    const ok = askStatusChange(order, next);
    if (!ok) return;
    setBusy(true); setError("");
    const r = await pushStatus(order.dbId, next, { note: ok.note });
    setBusy(false);
    if (r !== true) setError(r);
  }

  return (
    <div className="px-5 py-3 flex items-center gap-3 flex-wrap">
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 flex-wrap mb-0.5">
          <span className="text-[13px] font-black text-white">#{order.id}</span>
          <StatusPill status={order.status} />
          <RegionTags items={order.items} />
          <span className="text-[10px]" style={{ color: "rgba(255,255,255,0.6)" }}>{relativeTime(order.createdAt)}</span>
        </div>
        <p className="text-[11px] truncate" style={{ color: "rgba(255,255,255,0.7)" }}>
          {order.customerName} · {order.items.map(i => i.name).join(", ")}
        </p>
      </div>
      <span className="text-[14px] font-black flex-shrink-0" style={{ color: "var(--primary)" }}>{money1(order.total, order.currency)}</span>
      <WhatsAppButton order={order} compact />
      {review ? (
        <button onClick={onOpen}
          className="flex items-center gap-1 text-[11px] font-bold px-2.5 py-1.5 rounded-lg transition-all hover:opacity-80"
          style={{ background: STATUS.verificar.bg, border: `1px solid ${STATUS.verificar.border}`, color: STATUS.verificar.color }}>
          {order.status === "verificar" ? <><Receipt size={12} /> Revisar comprobante</> : <><MessageCircle size={12} /> Abrir chat</>}
        </button>
      ) : next && (
        <button onClick={advance} disabled={busy}
          className="flex items-center gap-1 text-[11px] font-bold px-2.5 py-1.5 rounded-lg transition-all hover:opacity-80 disabled:opacity-40"
          style={{ background: STATUS[next].bg, border: `1px solid ${STATUS[next].border}`, color: STATUS[next].color }}>
          {busy ? "..." : <>{STATUS[next].icon} {nextLabel(order.status, next)}</>}
        </button>
      )}
      {error && <p role="alert" className="w-full text-[11px]" style={{ color: "#F87171" }}>⚠ {error}</p>}
    </div>
  );
}

// ══════════════════════════════════════════════════════════════
// Comprobante de pago: ver la captura, confirmar o rechazar (con motivo)
// ══════════════════════════════════════════════════════════════
function ProofPanel({ order, onOpenChat }: { order: Order; onOpenChat: () => void }) {
  const [busy, setBusy] = useState(false);
  const [rejecting, setRejecting] = useState(false);
  const [reason, setReason] = useState("");
  const [failed, setFailed] = useState(false);
  const [error, setError] = useState("");
  const src = `/api/admin-orders/${order.dbId}/proof`;
  const reviewing = order.status === "verificar";

  async function set(ui: string, note?: string) {
    const ask = ui === "procesando" ? confirmPaymentQuestion(order, money1(order.total, order.currency)) : null;
    if (ask && !window.confirm(ask)) return;
    setBusy(true); setError("");
    const r = await pushStatus(order.dbId, ui, { note });
    setBusy(false);
    if (r === true) { setRejecting(false); setReason(""); }
    else setError(r);
  }

  return (
    <div>
      <p className="text-[10px] font-bold uppercase tracking-[0.1em] mb-2.5" style={{ color: "rgba(255,255,255,0.5)" }}>Comprobante de pago</p>
      <div className="flex flex-col sm:flex-row gap-4 p-3 rounded-xl" style={{ ...cardInner, ...(reviewing ? { border: `1px solid ${STATUS.verificar.border}` } : {}) }}>
        <a href={src} target="_blank" rel="noopener noreferrer" title="Abrir en grande"
          className="relative w-full sm:w-40 h-52 rounded-lg overflow-hidden flex-shrink-0 flex items-center justify-center"
          style={{ background: "rgba(255,255,255,0.05)" }}>
          {failed ? (
            <span className="text-[11px] px-3 text-center" style={{ color: "rgba(255,255,255,0.7)" }}>No se pudo cargar la imagen</span>
          ) : (
            // eslint-disable-next-line @next/next/no-img-element -- imagen privada servida por el proxy del panel
            <img src={src} alt={`Comprobante del pedido #${order.id}`} className="w-full h-full object-contain"
              onError={() => setFailed(true)} />
          )}
          <span className="absolute bottom-1.5 right-1.5 text-[10px] font-bold px-2 py-0.5 rounded-md flex items-center gap-1"
            style={{ background: "rgba(0,0,0,0.6)", color: "#fff" }}><ExternalLink size={10} /> Ampliar</span>
        </a>

        <div className="flex-1 min-w-0 space-y-3">
          <div className="text-[12px] leading-relaxed" style={{ color: "rgba(255,255,255,0.55)" }}>
            Revisa que el <strong className="text-white">monto ({money1(order.total, order.currency)})</strong>, la fecha y el
            número de operación coincidan con lo que llegó a tu cuenta de <strong className="text-white">{paymentInfo(order.paymentMethod).label}</strong>.
          </div>

          {order.status === "rechazado" && order.statusNote && (
            <p className="text-[12px] px-3 py-2 rounded-lg" style={{ background: STATUS.rechazado.bg, color: STATUS.rechazado.color }}>
              Rechazado: {order.statusNote}
            </p>
          )}

          {!rejecting ? (
            <div className="flex flex-wrap gap-2">
              {(reviewing || order.status === "rechazado") && (
                <button onClick={() => set("procesando")} disabled={busy}
                  className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-[13px] font-bold transition-all hover:brightness-110 disabled:opacity-50"
                  style={{ background: "linear-gradient(135deg,#22C55E,#16A34A)", color: "#fff" }}>
                  <ShieldCheck size={15} /> {busy ? "..." : "Confirmar pago"}
                </button>
              )}
              {order.status !== "entregado" && order.status !== "rechazado" && (
                <button onClick={() => setRejecting(true)} disabled={busy}
                  className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-[13px] font-bold transition-all hover:opacity-80 disabled:opacity-50"
                  style={{ background: STATUS.rechazado.bg, border: `1px solid ${STATUS.rechazado.border}`, color: STATUS.rechazado.color }}>
                  <XCircle size={15} /> Rechazar pago
                </button>
              )}
            </div>
          ) : (
            <div className="space-y-2">
              <p className="text-[12px] font-semibold text-white">¿Por qué lo rechazas? (el cliente lo verá)</p>
              <div className="flex flex-wrap gap-1.5">
                {REJECT_REASONS.map(r => (
                  <button key={r} onClick={() => setReason(r)}
                    className="text-[11px] px-2.5 py-1 rounded-lg transition-all"
                    style={{ background: reason === r ? STATUS.rechazado.bg : "rgba(255,255,255,0.04)",
                      border: `1px solid ${reason === r ? STATUS.rechazado.border : "rgba(255,255,255,0.08)"}`,
                      color: reason === r ? STATUS.rechazado.color : "rgba(255,255,255,0.55)" }}>{r}</button>
                ))}
              </div>
              <input value={reason} onChange={e => setReason(e.target.value)} maxLength={300}
                placeholder="O escribe el motivo…"
                className="w-full px-3 py-2.5 rounded-xl text-base sm:text-[13px] outline-none text-white placeholder:text-white/25" style={card} />
              <div className="flex gap-2">
                <button onClick={() => set("rechazado", reason.trim())} disabled={busy || !reason.trim()}
                  className="px-4 py-2 rounded-xl text-[12px] font-bold disabled:opacity-40"
                  style={{ background: "#DC2626", color: "#fff" }}>{busy ? "..." : "Rechazar y avisar al cliente"}</button>
                <button onClick={() => { setRejecting(false); setReason(""); }}
                  className="px-4 py-2 rounded-xl text-[12px] font-semibold" style={{ color: "rgba(255,255,255,0.5)" }}>Cancelar</button>
              </div>
            </div>
          )}
          {error && <p role="alert" className="text-[12px]" style={{ color: "#F87171" }}>⚠ {error}</p>}

          <button onClick={onOpenChat}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-[12px] font-bold transition-all hover:brightness-110"
            style={{ background: "rgba(34,197,94,0.12)", border: "1px solid rgba(34,197,94,0.3)", color: "#4ADE80" }}>
            <MessageCircle size={14} /> Abrir chat{order.chatUnread > 0 ? ` (${order.chatUnread} sin leer)` : ""}
          </button>

          {order.trackUrl && (
            <div className="flex items-center gap-2 text-[11px]" style={{ color: "rgba(255,255,255,0.6)" }}>
              Página del cliente:
              <a href={order.trackUrl} target="_blank" rel="noopener noreferrer" className="underline hover:text-white">Mi pedido</a>
              <CopyBtn text={order.trackUrl} label="Copiar enlace" />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// Interruptores: comprobante obligatorio + chat del pedido. Fortnite, uno por grupo (site_config
// "flow:comprobante", "flow:comprobante:paquetes", "flow:comprobante:pases"); el resto, uno por juego
// ("flow:comprobante:<juego>", ver GAMES en lib/paymentProof.ts). Si no existe en la base de datos cuenta como
// ENCENDIDO (desde 2026-12-07 todos los pedidos se completan en la web): solo se apaga a propósito.
const PROOF_SWITCHES: { key: string; label: string; what: string }[] = [
  { key: PROOF_FLOW_KEYS.pavos,    label: "Pavos",               what: "pavos" },
  { key: PROOF_FLOW_KEYS.paquetes, label: "Paquetes",            what: "paquetes" },
  { key: PROOF_FLOW_KEYS.pases,    label: "Pases y Club",        what: "pases y el Club de Fortnite" },
  { key: PROOF_FLOW_KEYS.tienda,   label: "Regalos de la tienda", what: "los regalos de la tienda diaria de Fortnite" },
  { key: PROOF_FLOW_KEYS.wildrift, label: "Wild Rift",           what: "los Wild Cores y paquetes de Wild Rift" },
  { key: PROOF_FLOW_KEYS.marvelrivals, label: "Marvel Rivals",   what: "los Lattices de Marvel Rivals" },
  { key: PROOF_FLOW_KEYS.pokemongo, label: "Pokémon GO",         what: "las Pokémonedas, pases y entradas de Pokémon GO" },
  { key: PROOF_FLOW_KEYS.genshin,  label: "Genshin Impact",      what: "los Cristales de Génesis, los Crononúcleos y la Bendición Welkin" },
  { key: PROOF_FLOW_KEYS.hsr,      label: "Honkai: Star Rail",   what: "las Esquirlas Oníricas y el Pase del Expreso" },
  { key: PROOF_FLOW_KEYS.zzz,      label: "Zenless Zone Zero",   what: "los Fotogramas y la Inter-Knot Membership" },
  { key: PROOF_FLOW_KEYS.wuwa,     label: "Wuthering Waves",     what: "la Lunita y la Suscripción Mensual (por cuenta o por UID)" },
  { key: PROOF_FLOW_KEYS.hok,      label: "Honor of Kings",      what: "los Tokens de Honor of Kings (por ID de jugador)" },
  { key: PROOF_FLOW_KEYS.freefire, label: "Free Fire",           what: "los Diamantes, el Pase Booyah y las tarjetas de Free Fire (por ID de jugador)" },
  { key: PROOF_FLOW_KEYS.bloodstrike, label: "Blood Strike",     what: "el Oro de Blood Strike (por ID de jugador)" },
  { key: PROOF_FLOW_KEYS.mlbb,     label: "Mobile Legends",      what: "los Diamantes y el Pase Semanal de Mobile Legends (por ID y Zone ID)" },
  { key: PROOF_FLOW_KEYS.stumbleguys, label: "Stumble Guys",     what: "las Gemas de Stumble Guys (por ID de usuario)" },
  { key: PROOF_FLOW_KEYS.tft,      label: "Teamfight Tactics",   what: "las TFT Coins" },
  { key: PROOF_FLOW_KEYS.rocketleague, label: "Rocket League",   what: "los Créditos de Rocket League" },
  { key: PROOF_FLOW_KEYS.roblox,   label: "Roblox",              what: "los Robux (por usuario, por cuenta, por grupo y por Gamepass) y Roblox Plus" },
  { key: PROOF_FLOW_KEYS.discord,  label: "Discord",             what: "Discord Nitro y las mejoras de servidor" },
];

function ProofFlowSwitch() {
  const { overrides, setOverride, refresh } = useVisibility();
  const [saving, setSaving] = useState<string | null>(null);
  const [error, setError] = useState("");
  const anyOn = PROOF_SWITCHES.some((sw) => flowOn(overrides, sw.key));

  async function toggle(sw: (typeof PROOF_SWITCHES)[number]) {
    const next = !flowOn(overrides, sw.key);
    if (next === false && !window.confirm(`¿Apagar el comprobante obligatorio para ${sw.what}? Volverán al flujo anterior (pagan y te escriben por WhatsApp).`)) return;
    setSaving(sw.key); setError("");
    setOverride(sw.key, next);
    try {
      const res = await fetch("/api/admin-site-config", {
        method: "PUT", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ key: sw.key, value: next }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json?.success) throw new Error(json?.error || `Error ${res.status}`);
      await refresh();
    } catch (e) {
      setOverride(sw.key, !next);
      setError(e instanceof Error ? e.message : "No se pudo guardar.");
    } finally {
      setSaving(null);
    }
  }

  return (
    <div className="rounded-2xl px-4 py-3 space-y-3" style={{ ...card, ...(anyOn ? { border: `1px solid ${STATUS.verificar.border}` } : {}) }}>
      <div className="flex items-start gap-3">
        <Receipt size={16} className="mt-0.5" style={{ color: anyOn ? STATUS.verificar.color : "rgba(255,255,255,0.35)" }} />
        <div className="flex-1 min-w-[200px]">
          <p className="text-[13px] font-bold text-white">Comprobante obligatorio + chat del pedido · por juego</p>
          <p className="text-[11px]" style={{ color: "rgba(255,255,255,0.7)" }}>
            Encendido: el pedido solo se crea si el cliente sube la captura de su pago y se atiende por el chat.
            Apagado: funciona como antes (pago y WhatsApp).
          </p>
          {error && <p className="text-[11px] mt-1" style={{ color: "#F87171" }}>{error}</p>}
        </div>
      </div>
      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-2">
        {PROOF_SWITCHES.map((sw) => {
          const on = flowOn(overrides, sw.key);
          return (
            <button key={sw.key} onClick={() => toggle(sw)} disabled={saving !== null} role="switch" aria-checked={on}
              className="flex items-center justify-between gap-3 px-3 py-2.5 rounded-xl text-left disabled:opacity-50"
              style={{ background: "rgba(255,255,255,0.03)", border: `1px solid ${on ? "rgba(168,85,247,0.45)" : "rgba(255,255,255,0.06)"}` }}>
              <span>
                <span className="block text-[12px] font-bold text-white">{sw.label}</span>
                <span className="block text-[10px]" style={{ color: on ? "#C084FC" : "rgba(255,255,255,0.35)" }}>{on ? "Encendido" : "Apagado"}</span>
              </span>
              <span className="relative w-10 h-6 rounded-full flex-shrink-0 transition-all" style={{ background: on ? "#A855F7" : "rgba(255,255,255,0.12)" }}>
                <span className="absolute top-1 w-4 h-4 rounded-full bg-white transition-all" style={{ left: on ? 20 : 4 }} />
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

// ══════════════════════════════════════════════════════════════
// COBRO CON CAPTURA (interruptores por juego)
// ══════════════════════════════════════════════════════════════
function TabFlujo() {
  return (
    <div className="space-y-4 max-w-5xl">
      <div className="rounded-2xl p-5 text-[13px] leading-relaxed space-y-2" style={{ ...card, color: "rgba(255,255,255,0.72)" }}>
        <p className="text-[15px] font-bold text-white">¿Qué es esto?</p>
        <p><b className="text-white">Encendido:</b> el cliente sube la captura de su pago al comprar, el pedido llega como <StatusPill status="verificar" /> y se atiende por el <b className="text-white">chat del pedido</b>. Si el producto necesita entrar a la cuenta del cliente, él envía el acceso con el botón seguro del chat; los regalos y las recargas por UID o código no lo necesitan.</p>
        <p><b className="text-white">Apagado:</b> ese juego funciona como antes: el cliente paga y te escribe por WhatsApp.</p>
        <p style={{ color: "rgba(255,255,255,0.55)" }}>El cambio se aplica al instante en la web. Los pedidos ya hechos no cambian.</p>
      </div>
      <ProofFlowSwitch />
    </div>
  );
}

// ══════════════════════════════════════════════════════════════
// PEDIDOS
// ══════════════════════════════════════════════════════════════
function TabPedidos({ orders, initialStatus = "todos", onOpenChat }: {
  orders: Order[]; initialStatus?: string; onOpenChat: (dbId: string) => void;
}) {
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState(initialStatus);
  const [range, setRange] = useState("todos");
  const [expanded, setExpanded] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [errorOf, setErrorOf] = useState<{ dbId: string; text: string } | null>(null);

  // "Hoy" = día calendario de Lima; 7 y 30 días = últimas 24 h × N.
  const RANGES: Record<string, number> = { "7d": 7 * 86400000, "30d": 30 * 86400000, todos: 0 };
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const iv = setInterval(() => setNow(Date.now()), 60_000);
    return () => clearInterval(iv);
  }, []);
  const today = limaDay(now);

  // Precios de cada pedido comparados con el catálogo de hoy (los pedidos llegan por una API pública).
  const priceChecks = useMemo(() => new Map(orders.map(o =>
    [o.dbId, checkOrderPrices(o.items, o.total, o.currency, o.createdAt, o.paymentMethod, !["pendiente", "verificar", "rechazado"].includes(o.status))] as const)), [orders]);

  const filtered = orders
    .filter(o => {
      if (status !== "todos" && o.status !== status) return false;
      if (range === "hoy" && limaDay(o.createdAt) !== today) return false;
      if (RANGES[range] && now - new Date(o.createdAt).getTime() > RANGES[range]) return false;
      if (search) {
        const q = search.toLowerCase();
        const hay = o.id.includes(q) || o.customerName.toLowerCase().includes(q)
          || o.email.includes(q) || (o.phone || "").includes(q)
          || o.items.some(i => i.name.toLowerCase().includes(q));
        if (!hay) return false;
      }
      return true;
    })
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

  const counts: Record<string, number> = { todos: orders.length };
  orders.forEach(o => { counts[o.status] = (counts[o.status] ?? 0) + 1; });

  async function setStatusOf(order: Order, ui: string) {
    const ok = askStatusChange(order, ui);
    if (!ok) return;
    setBusy(order.dbId); setErrorOf(null);
    const r = await pushStatus(order.dbId, ui, { note: ok.note });
    setBusy(null);
    if (r !== true) setErrorOf({ dbId: order.dbId, text: r });
  }

  return (
    <div className="space-y-4">
      {/* Filtros de estado (en el celular, una fila que se desliza de lado) */}
      <div className="flex gap-1.5 overflow-x-auto pb-1 -mx-4 px-4 sm:mx-0 sm:px-0 sm:pb-0 sm:flex-wrap sm:overflow-visible" style={{ scrollbarWidth: "none" }}>
        {[{ id: "todos", label: "Todos" }, ...STATUS_ORDER.map(s => ({ id: s, label: STATUS[s].label }))].map(f => {
          const active = status === f.id;
          const sc = STATUS[f.id];
          return (
            <button key={f.id} onClick={() => setStatus(f.id)}
              className="flex-shrink-0 whitespace-nowrap flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[12px] font-semibold transition-all"
              style={{
                background: active ? (sc?.bg ?? "rgba(124,104,214,0.12)") : "rgba(255,255,255,0.03)",
                border: `1px solid ${active ? (sc?.border ?? "rgba(124,104,214,0.3)") : "rgba(255,255,255,0.06)"}`,
                color: active ? (sc?.color ?? "var(--primary)") : "rgba(255,255,255,0.6)",
              }}>
              {active && sc?.icon}
              {f.label}
              {(counts[f.id] ?? 0) > 0 && <span className="font-black text-[10px] opacity-70">({counts[f.id]})</span>}
            </button>
          );
        })}
      </div>

      {/* Fecha + búsqueda */}
      <div className="flex flex-wrap gap-2 items-center">
        <div className="flex gap-1.5">
          {[{ id: "todos", label: "Siempre" }, { id: "hoy", label: "Hoy" }, { id: "7d", label: "7 días" }, { id: "30d", label: "30 días" }].map(r => (
            <button key={r.id} onClick={() => setRange(r.id)}
              className="px-3 py-1.5 rounded-xl text-[12px] font-semibold transition-all"
              style={{
                background: range === r.id ? "rgba(124,104,214,0.12)" : "rgba(255,255,255,0.03)",
                border: `1px solid ${range === r.id ? "rgba(124,104,214,0.3)" : "rgba(255,255,255,0.06)"}`,
                color: range === r.id ? "var(--primary)" : "rgba(255,255,255,0.6)",
              }}>{r.label}</button>
          ))}
        </div>
        <div className="relative flex-1 min-w-[200px]">
          <Search size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2" style={{ color: "rgba(255,255,255,0.5)" }} />
          <input type="text" placeholder="Buscar por #, cliente, email, teléfono o producto…" value={search}
            onChange={e => setSearch(e.target.value)} aria-label="Buscar pedidos"
            className="w-full pl-10 pr-4 py-2.5 rounded-2xl text-base sm:text-[13px] outline-none text-white placeholder:text-white/20" style={card} />
        </div>
      </div>

      {/* Lista */}
      {filtered.length === 0 ? (
        <div className="rounded-2xl p-14 text-center" style={card}>
          <Package size={30} className="mx-auto mb-3" style={{ color: "rgba(255,255,255,0.5)" }} />
          <p className="text-[14px] font-bold text-white mb-1">Sin pedidos</p>
          <p className="text-[12px]" style={{ color: "rgba(255,255,255,0.5)" }}>No hay resultados para este filtro</p>
        </div>
      ) : (
        <div className="space-y-2.5">
          {filtered.map(order => {
            const sc = STATUS[order.status] ?? STATUS.pendiente;
            const exp = expanded === order.id;
            const pm = paymentInfo(order.paymentMethod);
            const next = NEXT_STATUS[order.status];
            const gameData = deliveryFields(order);
            const perItem = differentAccounts(order.items);
            const pc = priceChecks.get(order.dbId);
            const priceFlags = (pc?.flagged ?? 0) + (pc?.totalMismatch ? 1 : 0);
            const stale = isStalePending(order, now);
            const auto = autoStage(order, now);
            const toggle = () => setExpanded(exp ? null : order.id);

            return (
              <div key={order.dbId} id={`pedido-${order.id}`} className="rounded-2xl overflow-hidden transition-all scroll-mt-20"
                style={{ ...card, ...(exp ? { border: `1px solid ${sc.border}` } : {}) }}>

                {/* Cabecera (se abre con clic, Enter o Espacio) */}
                <div className="px-4 lg:px-5 py-4 flex items-start gap-3 cursor-pointer rounded-2xl" onClick={toggle}
                  role="button" tabIndex={0} aria-expanded={exp} aria-label={`Pedido #${order.id} de ${order.customerName}: ${exp ? "ocultar" : "ver"} detalle`}
                  onKeyDown={e => { if (e.target === e.currentTarget && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); toggle(); } }}>
                  <div className="w-1 self-stretch rounded-full flex-shrink-0" style={{ background: sc.color, opacity: 0.75, minHeight: 40 }} />

                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap mb-1">
                      <span className="text-[14px] font-black text-white">#{order.id}</span>
                      <StatusPill status={order.status} />
                      <RegionTags items={order.items} />
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full" style={{ color: pm.color, background: pm.bg }}>{pm.label}</span>
                      <span className="text-[11px]" style={{ color: "rgba(255,255,255,0.6)" }}>{relativeTime(order.createdAt)}</span>
                      {auto && (
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full" title={AUTO_TAG[auto].title}
                          style={{ color: AUTO_TAG[auto].color, background: AUTO_TAG[auto].bg }}>{AUTO_TAG[auto].text}</span>
                      )}
                      {priceFlags > 0 && (
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full" title="Ábrelo para ver qué precio no coincide"
                          style={{ color: "#FCA5A5", background: "rgba(239,68,68,0.14)", border: "1px solid rgba(239,68,68,0.35)" }}>
                          ⚠ {priceFlags === 1 ? "Precio a revisar" : `${priceFlags} precios a revisar`}
                        </span>
                      )}
                      {stale && (
                        <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full" title="Ya no cuenta como pendiente en Inicio"
                          style={{ color: "rgba(255,255,255,0.7)", background: "rgba(255,255,255,0.06)" }}>
                          Más de 48 h sin pagar · probablemente abandonado
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-x-3 gap-y-0.5 flex-wrap">
                      <span className="flex items-center gap-1 text-[11px] font-semibold" style={{ color: "rgba(255,255,255,0.55)" }}>
                        <Users size={10} /> {order.customerName}
                      </span>
                      {order.phone && (
                        <span className="flex items-center gap-1 text-[11px]" style={{ color: "rgba(255,255,255,0.6)" }}>
                          <Phone size={10} /> {order.phone}
                        </span>
                      )}
                      <span className="text-[11px] truncate" style={{ color: "rgba(255,255,255,0.5)" }}>
                        {order.items.map(i => `${i.name}${i.quantity > 1 ? ` x${i.quantity}` : ""}`).join(" · ")}
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-col items-end gap-2 flex-shrink-0">
                    <p className="text-[16px] font-black" style={{ color: "var(--primary)" }}>{money1(order.total, order.currency)}</p>
                    <div className="flex items-center gap-1.5" onClick={e => e.stopPropagation()}>
                      <WhatsAppButton order={order} compact />
                      {/* Solo para el ratón: con teclado se abre desde la cabecera (role="button") */}
                      <div className="w-7 h-7 rounded-lg flex items-center justify-center cursor-pointer" aria-hidden="true"
                        style={{ background: "rgba(255,255,255,0.04)", color: "rgba(255,255,255,0.6)" }}
                        onClick={toggle}>
                        <ChevronDown size={14} className={`transition-transform ${exp ? "rotate-180" : ""}`} />
                      </div>
                    </div>
                  </div>
                </div>

                {/* Detalle */}
                {exp && (
                  <div className="border-t px-4 lg:px-5 py-5 space-y-5" style={{ borderColor: "rgba(255,255,255,0.05)" }}>

                    {/* Contacto */}
                    <div>
                      <p className="text-[10px] font-bold uppercase tracking-[0.1em] mb-2.5" style={{ color: "rgba(255,255,255,0.5)" }}>Contacto</p>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <div className="flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl" style={cardInner}>
                          <div className="flex items-center gap-2 min-w-0">
                            <Mail size={11} style={{ color: "rgba(255,255,255,0.5)", flexShrink: 0 }} />
                            <div className="min-w-0">
                              <p className="text-[10px] font-bold uppercase tracking-[0.1em]" style={{ color: "rgba(255,255,255,0.5)" }}>Email</p>
                              <p className="text-[12px] font-semibold text-white break-all">{order.email}</p>
                            </div>
                          </div>
                          <CopyBtn text={order.email} />
                        </div>
                        <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2.5 rounded-xl" style={cardInner}>
                          <div className="flex items-center gap-2 min-w-0">
                            <Phone size={11} style={{ color: "rgba(255,255,255,0.5)", flexShrink: 0 }} />
                            <div className="min-w-0">
                              <p className="text-[10px] font-bold uppercase tracking-[0.1em]" style={{ color: "rgba(255,255,255,0.5)" }}>Teléfono</p>
                              <p className="text-[12px] font-semibold text-white whitespace-nowrap">{order.phone || "No registrado"}</p>
                            </div>
                          </div>
                          <div className="flex items-center gap-1.5 flex-shrink-0">
                            {order.phone && <CopyBtn text={order.phone} />}
                            <WhatsAppButton order={order} compact />
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Datos del juego */}
                    {gameData.length > 0 && (
                      <div>
                        <p className="text-[10px] font-bold uppercase tracking-[0.1em] mb-2.5" style={{ color: "rgba(255,255,255,0.5)" }}>Datos para la entrega</p>
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                          {gameData.map(f => (
                            <div key={f.key} className="flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl" style={cardInner}>
                              <div className="min-w-0">
                                <p className="text-[10px] font-bold uppercase tracking-[0.1em]" style={{ color: "rgba(255,255,255,0.5)" }}>{f.label}</p>
                                <p className="text-[12px] font-semibold text-white break-all">{f.value}</p>
                              </div>
                              <CopyBtn text={f.value} />
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    <AutoBox order={order} status={order.status} now={now} />

                    {order.hasProof && <ProofPanel order={order} onOpenChat={() => onOpenChat(order.dbId)} />}

                    {/* Productos */}
                    <div>
                      <p className="text-[10px] font-bold uppercase tracking-[0.1em] mb-2.5" style={{ color: "rgba(255,255,255,0.5)" }}>Productos</p>
                      <div className="space-y-1.5">
                        {order.items.map((item, i) => {
                          const catalog = pc?.catalog[i] ?? null;
                          const kind = productKind(item.slug);
                          return (
                            <div key={i} className="flex items-center gap-3 px-3 py-2.5 rounded-xl" style={cardInner}>
                              <ProductThumb src={item.img} name={item.name} size={52} detail={[kind, `×${item.quantity}`].filter(Boolean).join(" · ")} />
                              <div className="flex-1 min-w-0">
                                <p className="text-[13px] font-semibold text-white break-words leading-snug">{item.name}</p>
                                {kind && (
                                  <p className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11px] font-semibold" style={{ color: "#A5B4FC" }}>
                                    {productKind(item.slug, { region: false })} <RegionTags items={[item]} long />
                                  </p>
                                )}
                                {/* Los precios de los productos siempre se guardan en soles (también en pedidos en dólares). */}
                                <p className="text-[11px]" style={{ color: "rgba(255,255,255,0.6)" }}>
                                  {item.quantity} × {money1(item.price, "PEN")}
                                </p>
                                {perItem && itemDetailsLine(item) && (
                                  <p className="mt-0.5 text-[11px] break-all" style={{ color: "#FDE68A" }}>{itemDetailsLine(item)}</p>
                                )}
                                {catalog != null && (
                                  <p className="mt-1 inline-block text-[11px] font-bold px-2 py-0.5 rounded-md"
                                    style={{ color: "#FCA5A5", background: "rgba(239,68,68,0.14)", border: "1px solid rgba(239,68,68,0.35)" }}>
                                    ⚠ Precio distinto al catálogo (hoy {money1(catalog, "PEN")})
                                  </p>
                                )}
                              </div>
                              <p className="text-[13px] font-black flex-shrink-0" style={{ color: "var(--primary)" }}>{money1(item.price * item.quantity, "PEN")}</p>
                            </div>
                          );
                        })}
                      </div>
                      {pc?.totalMismatch && (
                        <p className="mt-2 text-[12px] font-bold px-3 py-2 rounded-xl"
                          style={{ color: "#FCA5A5", background: "rgba(239,68,68,0.12)", border: "1px solid rgba(239,68,68,0.35)" }}>
                          ⚠ {order.currency === "USD" ? "El total en dólares es menor que el que cobra la web" : "El total no cuadra"} con los productos (suman {money1(order.items.reduce((a, it) => a + it.price * it.quantity, 0), "PEN")}). Revisa cuánto te llegó antes de confirmar.
                        </p>
                      )}
                      {priceFlags > 0 && (
                        <p className="mt-1.5 text-[11px]" style={{ color: "rgba(255,255,255,0.55)" }}>
                          El pedido se crea desde el navegador del cliente: un precio distinto puede ser un cambio de precio posterior o un intento de pagar menos.
                        </p>
                      )}
                      <div className="flex items-center justify-between px-4 py-3 mt-2 rounded-xl"
                        style={{ background: "rgba(206,116,58,0.06)", border: "1px solid rgba(206,116,58,0.15)" }}>
                        <span className="text-[12px] font-bold px-2 py-0.5 rounded-full" style={{ color: pm.color, background: pm.bg }}>{pm.label}</span>
                        <div className="text-right">
                          <p className="text-[10px] uppercase tracking-[0.08em] font-bold" style={{ color: "rgba(255,255,255,0.6)" }}>Total</p>
                          <p className="text-xl font-black" style={{ color: "var(--primary)" }}>{money1(order.total, order.currency)}</p>
                          {order.currency === "USD" && (
                            <p className="text-[10px]" style={{ color: "rgba(255,255,255,0.5)" }}>Incluye la conversión y la comisión de {pm.label}</p>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Acciones */}
                    <div>
                      <div className="flex items-center justify-between mb-3">
                        <p className="text-[10px] font-bold uppercase tracking-[0.1em]" style={{ color: "rgba(255,255,255,0.5)" }}>Estado del pedido</p>
                        <CopyBtn text={orderSummaryText(order)} label="Copiar resumen" />
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {/* "Pago por verificar" y "Pago rechazado" son solo de pedidos con captura (se usan desde
                            el chat). Y un pedido con captura no vuelve a "Esperando pago" ni se marca Entregado
                            aquí: la entrega se hace en el chat (mensaje automático y captura de la entrega). */}
                        {STATUS_ORDER.filter(key => order.status === key || (!["verificar", "rechazado", "reembolsado"].includes(key)
                          && !(order.hasProof && ["pendiente", "entregado"].includes(key)))).map(key => {
                          const s = STATUS[key];
                          const active = order.status === key;
                          const loading = busy === order.dbId;
                          return (
                            <button key={key} disabled={active || loading} onClick={() => setStatusOf(order, key)}
                              aria-pressed={active}
                              className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-[12px] font-bold transition-all hover:opacity-80 disabled:cursor-default"
                              style={{
                                background: active ? s.bg : "rgba(255,255,255,0.03)",
                                border: `1px solid ${active ? s.border : "rgba(255,255,255,0.06)"}`,
                                color: active ? s.color : "rgba(255,255,255,0.6)",
                                opacity: active ? 1 : loading ? 0.4 : 1,
                                ...(next === key && !active ? { boxShadow: `0 0 0 1px ${s.border}` } : {}),
                              }}>
                              {s.icon}
                              <span>{loading && !active ? "..." : s.label}</span>
                              {active && <Check size={12} />}
                            </button>
                          );
                        })}
                        {order.hasProof && (
                          <button onClick={() => onOpenChat(order.dbId)}
                            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-[12px] font-bold transition-all hover:brightness-110"
                            style={{ background: "rgba(34,197,94,0.12)", border: "1px solid rgba(34,197,94,0.3)", color: "#4ADE80" }}>
                            <MessageCircle size={13} /> Abrir chat
                          </button>
                        )}
                      </div>
                      {order.hasProof && order.status === "procesando" && (
                        <p className="text-[11px] mt-2" style={{ color: "rgba(255,255,255,0.6)" }}>
                          Para entregarlo abre el chat y pulsa <b className="text-white">Marcar entregado</b> (así el cliente recibe el aviso y las capturas de la entrega).
                        </p>
                      )}
                      {order.status === "reembolsado" ? (
                        <p className="text-[12px] mt-2 px-3 py-2 rounded-xl" style={{ background: STATUS.reembolsado.bg, color: STATUS.reembolsado.color }}>
                          💸 Reembolsado{order.refundAmount != null ? ` ${money1(order.refundAmount, order.currency)}` : ""}
                          {order.refundedAt ? ` el ${formatDate(order.refundedAt)}` : ""}
                          {order.statusNote ? <span style={{ color: "rgba(255,255,255,0.7)" }}> · Motivo: {order.statusNote}</span> : null}
                        </p>
                      ) : order.hasProof && order.status !== "pendiente" && (
                        <p className="text-[11px] mt-1.5" style={{ color: "rgba(255,255,255,0.5)" }}>
                          ¿Hay que devolver el dinero? Abre el chat y pulsa <b style={{ color: STATUS.reembolsado.color }}>Reembolsar</b>: subes la captura del reembolso y el cliente la ve.
                        </p>
                      )}
                      {errorOf?.dbId === order.dbId && (
                        <p role="alert" className="text-[12px] mt-2" style={{ color: "#F87171" }}>⚠ {errorOf.text}</p>
                      )}
                      <p className="text-[10px] mt-2" style={{ color: "rgba(255,255,255,0.5)" }}>
                        Creado {formatDate(order.createdAt)}{order.updatedAt && order.updatedAt !== order.createdAt ? ` · actualizado ${formatDate(order.updatedAt)}` : ""}
                      </p>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

// ══════════════════════════════════════════════════════════════
// CLIENTES
// ══════════════════════════════════════════════════════════════
function TabClientes({ clientes, orders }: { clientes: Cliente[]; orders: Order[] }) {
  const [search, setSearch] = useState("");
  const [expanded, setExpanded] = useState<string | null>(null);
  const [filter, setFilter] = useState<"todos" | "registrados" | "invitados">("todos");

  const ordersByEmail = new Map<string, Order[]>();
  for (const o of orders) {
    const arr = ordersByEmail.get(o.email) || [];
    arr.push(o);
    ordersByEmail.set(o.email, arr);
  }

  const enriched = clientes.map(c => {
    const os = (ordersByEmail.get(c.email) || []).sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    // Gastado = solo pedidos pagados (sin cancelados, rechazados ni sin pagar); cada moneda aparte.
    return { ...c, orders: os, spent: sumMoney(os.filter(isPaid)), lastOrder: os[0]?.createdAt };
  }).sort((a, b) => {
    const ta = a.lastOrder ? new Date(a.lastOrder).getTime() : new Date(a.createdAt).getTime();
    const tb = b.lastOrder ? new Date(b.lastOrder).getTime() : new Date(b.createdAt).getTime();
    return tb - ta;
  });

  const filtered = enriched.filter(c => {
    if (filter === "registrados" && !c.registered) return false;
    if (filter === "invitados" && c.registered) return false;
    if (search) {
      const q = search.toLowerCase();
      return c.name.toLowerCase().includes(q) || c.email.includes(q) || (c.phone || "").includes(q);
    }
    return true;
  });

  return (
    <div className="space-y-4">
      {/* Stats */}
      <div className="grid grid-cols-3 gap-3">
        {[
          { label: "Total", value: clientes.length, color: "var(--primary)" },
          { label: "Registrados", value: clientes.filter(c => c.registered).length, color: "#22C55E" },
          { label: "Invitados", value: clientes.filter(c => !c.registered).length, color: "#60A5FA" },
        ].map(s => (
          <button key={s.label} onClick={() => setFilter(s.label === "Total" ? "todos" : (s.label.toLowerCase() as "registrados" | "invitados"))}
            className="px-4 py-4 rounded-2xl text-left transition-all hover:opacity-90"
            style={{ ...card, ...(((filter === "todos" && s.label === "Total") || filter === s.label.toLowerCase()) ? { border: `1px solid ${s.color}44` } : {}) }}>
            <p className="text-[10px] font-bold uppercase tracking-[0.1em]" style={{ color: "rgba(255,255,255,0.6)" }}>{s.label}</p>
            <p className="text-xl font-black mt-1" style={{ color: s.color }}>{s.value}</p>
          </button>
        ))}
      </div>

      <div className="relative">
        <Search size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2" style={{ color: "rgba(255,255,255,0.5)" }} />
        <input type="text" placeholder="Buscar por nombre, email o teléfono…" value={search}
          onChange={e => setSearch(e.target.value)} aria-label="Buscar clientes"
          className="w-full pl-10 pr-4 py-2.5 rounded-2xl text-base sm:text-[13px] outline-none text-white placeholder:text-white/20" style={card} />
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-2xl p-14 text-center" style={card}>
          <Users size={30} className="mx-auto mb-3" style={{ color: "rgba(255,255,255,0.5)" }} />
          <p className="text-[14px] font-bold text-white">Sin clientes</p>
        </div>
      ) : (
        <div className="space-y-2">
          {filtered.map(c => {
            const exp = expanded === c.email;
            const waMsg = `¡Hola ${c.name}! 👋 Te escribo de KidStore.`;
            const wa = waLink(c.phone, waMsg);
            const toggle = () => setExpanded(exp ? null : c.email);
            return (
              <div key={c.email} className="rounded-2xl overflow-hidden" style={{ ...card, ...(exp ? { border: "1px solid rgba(124,104,214,0.25)" } : {}) }}>
                <div className="px-5 py-3.5 flex items-center gap-3 cursor-pointer rounded-2xl" onClick={toggle}
                  role="button" tabIndex={0} aria-expanded={exp}
                  onKeyDown={e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); toggle(); } }}>
                  <div className="w-10 h-10 rounded-xl flex items-center justify-center text-[13px] font-black text-[var(--on-primary)] flex-shrink-0"
                    style={{ background: "var(--primary)" }}>
                    {c.name[0]?.toUpperCase() ?? "?"}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <p className="text-[13px] font-bold text-white truncate">{c.name}</p>
                      <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full flex-shrink-0"
                        style={c.registered
                          ? { color: "#22C55E", background: "rgba(34,197,94,0.1)" }
                          : { color: "rgba(255,255,255,0.7)", background: "rgba(255,255,255,0.05)" }}>
                        {c.registered ? "Registrado" : "Invitado"}
                      </span>
                    </div>
                    <div className="flex items-center gap-3 flex-wrap">
                      <span className="text-[11px] truncate" style={{ color: "rgba(255,255,255,0.6)" }}>{c.email}</span>
                      {c.phone && <span className="flex items-center gap-1 text-[11px]" style={{ color: "rgba(255,255,255,0.5)" }}><Phone size={9} /> {c.phone}</span>}
                    </div>
                  </div>
                  <div className="flex items-center gap-3 flex-shrink-0">
                    <div className="text-right hidden sm:block">
                      <p className="text-[12px] font-bold" style={{ color: "var(--primary)" }}>{c.orders.length} pedido{c.orders.length !== 1 ? "s" : ""}</p>
                      {Object.keys(c.spent).length > 0 && <p className="text-[10px]" title="Pedidos pagados o entregados" style={{ color: "#22C55E" }}>{fmtMoney(c.spent)}</p>}
                    </div>
                    <div className="w-8 h-8 rounded-xl flex items-center justify-center" style={{ background: "rgba(255,255,255,0.04)", color: "rgba(255,255,255,0.6)" }}>
                      <ChevronDown size={15} className={`transition-transform ${exp ? "rotate-180" : ""}`} />
                    </div>
                  </div>
                </div>

                {exp && (
                  <div className="border-t px-5 py-4 space-y-4" style={{ borderColor: "rgba(255,255,255,0.05)" }}>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {[
                        { icon: <Mail size={11} />, label: "Email", value: c.email, copy: true },
                        { icon: <Phone size={11} />, label: "Teléfono", value: c.phone || "—", copy: !!c.phone },
                        { icon: <Hash size={11} />, label: "Tipo", value: c.registered ? "Cuenta registrada" : "Compró como invitado", copy: false },
                        { icon: <Calendar size={11} />, label: c.registered ? "Registro" : "Primer pedido", value: formatDate(c.createdAt), copy: false },
                      ].map(row => (
                        <div key={row.label} className="flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl" style={cardInner}>
                          <div className="flex items-center gap-2 min-w-0">
                            <span style={{ color: "rgba(255,255,255,0.5)", flexShrink: 0 }}>{row.icon}</span>
                            <div className="min-w-0">
                              <p className="text-[10px] font-bold uppercase tracking-[0.1em]" style={{ color: "rgba(255,255,255,0.5)" }}>{row.label}</p>
                              <p className="text-[12px] font-semibold text-white truncate">{row.value}</p>
                            </div>
                          </div>
                          {row.copy && <CopyBtn text={row.value} />}
                        </div>
                      ))}
                    </div>

                    {wa && (
                      <a href={wa} target="_blank" rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 rounded-lg font-bold text-[12px] px-3 py-2 transition-all hover:scale-[1.02]"
                        style={{ background: "linear-gradient(135deg,#22C55E,#16A34A)", color: "#fff" }}>
                        <MessageCircle size={13} /> Escribir por WhatsApp
                      </a>
                    )}

                    {c.orders.length > 0 && (
                      <div>
                        <p className="text-[10px] font-bold uppercase tracking-[0.1em] mb-2" style={{ color: "rgba(255,255,255,0.5)" }}>Historial ({c.orders.length})</p>
                        <div className="space-y-1.5">
                          {c.orders.map(o => (
                            <div key={o.dbId} className="flex items-center gap-3 px-3 py-2 rounded-xl" style={cardInner}>
                              <span className="text-[12px] font-bold text-white">#{o.id}</span>
                              <StatusPill status={o.status} />
                              <RegionTags items={o.items} />
                              <span className="text-[11px] flex-1 truncate" style={{ color: "rgba(255,255,255,0.5)" }}>{o.items.map(i => i.name).join(", ")}</span>
                              <span className="text-[11px]" style={{ color: "rgba(255,255,255,0.5)" }}>{relativeTime(o.createdAt)}</span>
                              <span className="text-[12px] font-black flex-shrink-0" style={{ color: "var(--primary)" }}>{money1(o.total, o.currency)}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

// ══════════════════════════════════════════════════════════════
// VISIBILIDAD — ocultar / mostrar juegos sin borrar nada
// ══════════════════════════════════════════════════════════════
function VisSwitch({ on, busy, onClick, label }: { on: boolean; busy: boolean; onClick: () => void; label: string }) {
  return (
    <button
      onClick={onClick}
      disabled={busy}
      role="switch"
      aria-checked={on}
      aria-label={label}
      className="relative flex-shrink-0 w-10 h-[22px] rounded-full transition-colors"
      style={{
        background: on ? "#22C55E" : "rgba(255,255,255,0.12)",
        opacity: busy ? 0.4 : 1,
        cursor: busy ? "wait" : "pointer",
      }}>
      <span className="absolute top-0.5 w-[18px] h-[18px] rounded-full bg-white transition-all"
        style={{ left: on ? 20 : 2 }}/>
    </button>
  );
}

function TabVisibilidad() {
  const { overrides, setOverride, refresh } = useVisibility();
  const [config, setConfig]   = useState<Record<string, boolean>>(overrides);
  const [saving, setSaving]   = useState<string | null>(null);
  const [msg,    setMsg]      = useState<{ text: string; ok: boolean } | null>(null);
  const [loading, setLoading] = useState(true);
  const [openGame, setOpenGame] = useState<string | null>(null);
  const [openTab,  setOpenTab]  = useState<string | null>(null); // `${slug}:${tabId}`

  useEffect(() => {
    (async () => {
      try {
        const res  = await fetch("/api/site-config", { cache: "no-store" });
        const json = await res.json();
        if (json?.success && json.config && typeof json.config === "object") {
          setConfig(json.config);
        }
      } catch { /* se queda con lo que haya (cache) */ }
      finally { setLoading(false); }
    })();
  }, []);

  // Igual que en la tienda: override si existe, si no el default del código, si no visible.
  const visible = (key: string) => isVisibleBase(key, config);

  async function toggle(key: string, next: boolean, okText: string) {
    setSaving(key);
    setMsg(null);
    setConfig(prev => ({ ...prev, [key]: next }));
    setOverride(key, next);
    try {
      const res  = await fetch("/api/admin-site-config", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ key, value: next }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json?.success) {
        const raw = json?.error || `Error ${res.status}`;
        throw new Error(
          /fetch failed|network|ECONNREFUSED|timeout|abort/i.test(raw)
            ? "No se pudo conectar con el servidor. Inténtalo de nuevo."
            : raw,
        );
      }
      if (json.config && typeof json.config === "object") setConfig(json.config);
      await refresh();
      setMsg({ text: okText, ok: true });
    } catch (err) {
      setConfig(prev => ({ ...prev, [key]: !next }));
      setOverride(key, !next);
      setMsg({ text: err instanceof Error ? err.message : "No se pudo guardar.", ok: false });
    } finally {
      setSaving(null);
      setTimeout(() => setMsg(null), 4000);
    }
  }

  const hiddenGames = games.filter(g => !visible(gameKey(g.slug))).length;

  return (
    <div className="space-y-4">
      {/* Stats */}
      <div className="grid grid-cols-2 gap-3">
        <div className="px-4 py-4 rounded-2xl flex items-center gap-3" style={card}>
          <div className="w-9 h-9 rounded-xl flex items-center justify-center"
            style={{ background:"rgba(34,197,94,0.08)", color:"#22C55E" }}>
            <Eye size={16}/>
          </div>
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.1em]" style={{ color:"rgba(255,255,255,0.6)" }}>Juegos visibles</p>
            <p className="text-xl font-black" style={{ color:"#22C55E" }}>{games.length - hiddenGames}</p>
          </div>
        </div>
        <div className="px-4 py-4 rounded-2xl flex items-center gap-3" style={card}>
          <div className="w-9 h-9 rounded-xl flex items-center justify-center"
            style={{ background:"rgba(206,116,58,0.08)", color:"var(--primary)" }}>
            <EyeOff size={16}/>
          </div>
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.1em]" style={{ color:"rgba(255,255,255,0.6)" }}>Juegos ocultos</p>
            <p className="text-xl font-black" style={{ color:"var(--primary)" }}>{hiddenGames}</p>
          </div>
        </div>
      </div>

      <div className="rounded-2xl px-4 py-3 flex items-start gap-2.5" style={cardInner}>
        <AlertCircle size={14} className="flex-shrink-0 mt-0.5" style={{ color:"rgba(255,255,255,0.6)" }}/>
        <p className="text-[12px] leading-relaxed" style={{ color:"rgba(255,255,255,0.5)" }}>
          Apagar un juego, una pestaña o un producto lo quita de la tienda al instante
          <strong className="text-white/70"> sin borrar nada</strong>: los datos y el código quedan intactos y
          vuelve con un clic. La URL directa de algo oculto redirige a la lista de juegos.
        </p>
      </div>

      {msg && (
        <div className="rounded-2xl px-4 py-2.5 text-[12px] font-semibold"
          style={{
            background: msg.ok ? "rgba(34,197,94,0.08)" : "rgba(239,68,68,0.08)",
            border: `1px solid ${msg.ok ? "rgba(34,197,94,0.2)" : "rgba(239,68,68,0.2)"}`,
            color: msg.ok ? "#22C55E" : "#EF4444",
          }}>
          {msg.ok ? "✓ " : "⚠ "}{msg.text}
        </div>
      )}

      {/* Árbol juego → pestañas → productos */}
      <div className="space-y-2">
        {CATALOG.map(g => {
          const gk       = gameKey(g.slug);
          const gVisible = visible(gk);
          const gImg     = games.find(x => x.slug === g.slug)?.image ?? "";
          const isOpen   = openGame === g.slug;
          return (
            <div key={g.slug} className="rounded-2xl overflow-hidden" style={{ ...card, opacity: gVisible ? 1 : 0.5 }}>
              {/* fila juego */}
              <div className="px-3 py-2.5 flex items-center gap-3">
                <button onClick={() => { setOpenGame(isOpen ? null : g.slug); setOpenTab(null); }}
                  className="flex items-center gap-3 flex-1 min-w-0 text-left">
                  {gImg && (
                    <div className="relative w-10 h-10 rounded-xl overflow-hidden flex-shrink-0" style={{ border:"1px solid rgba(255,255,255,0.06)" }}>
                      <Image src={gImg} alt={g.name} fill sizes="80px" className="object-cover"/>
                    </div>
                  )}
                  <div className="flex-1 min-w-0">
                    <p className="text-[13px] font-bold text-white truncate">{g.name}</p>
                    <p className="text-[10px]" style={{ color:"rgba(255,255,255,0.6)" }}>
                      {g.tabs.length} pestaña{g.tabs.length === 1 ? "" : "s"} &middot; {g.products.length} producto{g.products.length === 1 ? "" : "s"}
                      {g.extras?.length ? ` · ${g.extras.length} extra${g.extras.length === 1 ? "" : "s"}` : ""}
                    </p>
                  </div>
                  <ChevronDown size={15} style={{ color:"rgba(255,255,255,0.6)", transform: isOpen ? "rotate(180deg)" : "none", transition:"transform .15s" }}/>
                </button>
                <VisSwitch on={gVisible} busy={saving === gk}
                  onClick={() => toggle(gk, !gVisible, gVisible ? `"${g.name}" oculto.` : `"${g.name}" visible de nuevo.`)}
                  label={`${gVisible ? "Ocultar" : "Mostrar"} ${g.name}`}/>
              </div>

              {/* pestañas + productos */}
              {isOpen && (
                <div className="px-3 pb-3 space-y-1.5" style={{ borderTop:"1px solid rgba(255,255,255,0.05)" }}>
                  {(g.extras ?? []).map(ex => {
                    const ev = visible(ex.key);
                    return (
                      <div key={ex.key} className="rounded-xl mt-1.5 px-3 py-2 flex items-center gap-2"
                        style={{ background:"rgba(206,116,58,0.05)", opacity: ev ? 1 : 0.55 }}>
                        <span className="text-[12px] font-semibold text-white/80 flex-1 min-w-0 truncate">{ex.label}</span>
                        <VisSwitch on={ev} busy={saving === ex.key}
                          onClick={() => toggle(ex.key, !ev, ev ? `"${ex.label}" oculto.` : `"${ex.label}" visible.`)}
                          label={`${ev ? "Ocultar" : "Mostrar"} ${ex.label}`}/>
                      </div>
                    );
                  })}
                  {g.tabs.map(tb => {
                    const tk        = tabKey(g.slug, tb.id);
                    const tVisible  = visible(tk);
                    const tabProds  = g.products.filter(p => p.tab === tb.id);
                    const tabOpenId = `${g.slug}:${tb.id}`;
                    const tOpen     = openTab === tabOpenId;
                    return (
                      <div key={tb.id} className="rounded-xl mt-1.5" style={{ background:"rgba(255,255,255,0.02)", opacity: tVisible ? 1 : 0.55 }}>
                        <div className="px-3 py-2 flex items-center gap-2">
                          <button onClick={() => setOpenTab(tOpen ? null : tabOpenId)}
                            className="flex items-center gap-2 flex-1 min-w-0 text-left" disabled={tabProds.length === 0}>
                            <span className="text-[12px] font-semibold text-white/80 truncate">{tb.label}</span>
                            <span className="text-[10px]" style={{ color:"rgba(255,255,255,0.5)" }}>
                              {tabProds.length > 0 ? `${tabProds.length} prod.` : "—"}
                            </span>
                            {tabProds.length > 0 && (
                              <ChevronDown size={13} style={{ color:"rgba(255,255,255,0.5)", transform: tOpen ? "rotate(180deg)" : "none", transition:"transform .15s" }}/>
                            )}
                          </button>
                          <VisSwitch on={tVisible} busy={saving === tk}
                            onClick={() => toggle(tk, !tVisible, tVisible ? `Pestaña "${tb.label}" oculta.` : `Pestaña "${tb.label}" visible.`)}
                            label={`${tVisible ? "Ocultar" : "Mostrar"} pestaña ${tb.label}`}/>
                        </div>
                        {tOpen && tabProds.length > 0 && (
                          <div className="px-3 pb-2 space-y-1">
                            {tabProds.map(p => {
                              const pk = productKey(g.slug, p.slug);
                              const pv = visible(pk);
                              return (
                                <div key={p.slug} className="flex items-center gap-2 pl-3 py-1" style={{ opacity: pv ? 1 : 0.5 }}>
                                  <span className="text-[11px] text-white/60 flex-1 min-w-0 truncate">{p.name}</span>
                                  <VisSwitch on={pv} busy={saving === pk}
                                    onClick={() => toggle(pk, !pv, pv ? `"${p.name}" oculto.` : `"${p.name}" visible.`)}
                                    label={`${pv ? "Ocultar" : "Mostrar"} ${p.name}`}/>
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {loading && (
        <p className="text-[11px] text-center" style={{ color:"rgba(255,255,255,0.5)" }}>
          Sincronizando con el servidor…
        </p>
      )}
    </div>
  );
}
