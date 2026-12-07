"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import {
  LayoutDashboard, ShoppingBag, Users, LogOut, Shield,
  Clock, Check, X, Search, ChevronDown, RefreshCw, Package,
  Menu, AlertCircle, Eye, EyeOff, CheckCircle, XCircle,
  RotateCcw, Copy, CheckCheck, ExternalLink,
  Phone, Mail, Calendar, Hash, MessageCircle, Sparkles,
  ShieldCheck, Receipt, Star, BookOpen, ToggleRight, ArrowRight, Truck, PartyPopper,
} from "lucide-react";
import { useAdminAuth } from "@/context/AdminAuthContext";
import { TabChats, REJECT_REASONS } from "./AdminChat";
import { useVisibility } from "@/context/VisibilityContext";
import { gameKey, tabKey, productKey, isVisible as isVisibleBase } from "@/config/visibility";
import { CATALOG } from "@/config/catalog";
import { games } from "@/data";
import TabTemporada from "@/components/admin/TabTemporada";
import TabResenas from "@/components/admin/TabResenas";
import AdminGuide from "@/components/admin/AdminGuide";
import { useAdminPush, AdminPushButton, AdminPushBanner, AdminPushHelp } from "@/components/admin/AdminPush";
import { onPushOpen } from "@/lib/push";
import { PROOF_FLOW_KEYS, flowOn } from "@/lib/paymentProof";
import Link from "next/link";

// ══════════════════════════════════════════════════════════════
// Types
// ══════════════════════════════════════════════════════════════
interface OrderItem {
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

/** Teléfono → formato wa.me (solo dígitos, prefijo Perú si hace falta). */
function waPhone(raw?: string): string | null {
  if (!raw) return null;
  let d = raw.replace(/\D/g, "");
  if (!d) return null;
  if (d.length === 9) d = "51" + d;                       // móvil Perú sin código
  else if (d.length === 10 && d.startsWith("0")) d = "51" + d.slice(1);
  return d.length >= 8 ? d : null;
}
function waLink(phone: string | undefined, message: string): string | null {
  const p = waPhone(phone);
  return p ? `https://wa.me/${p}?text=${encodeURIComponent(message)}` : null;
}

const FORM_LABELS: Record<string, string> = {
  epicUser: "Usuario Epic Games", gameAccount: "Cuenta / correo del juego",
  gameName: "Nombre en el juego", platform: "Plataforma",
  riotId: "Riot ID", uid: "UID", server: "Servidor", user: "Cuenta / correo",
  trainerCode: "Código de entrenador", discordTag: "Discord", notes: "Notas",
};
function formLabel(k: string) { return FORM_LABELS[k] || k.replace(/([A-Z])/g, " $1").replace(/^./, c => c.toUpperCase()); }

// ── Status ─────────────────────────────────────────────────────
// Backend: payment_review | pending | processing | delivered | rejected | cancelled.
// "verificar" = el cliente subió la captura del pago y falta revisarla; "rechazado" = pago no
// válido (con motivo que ve el cliente).
const STATUS: Record<string, { label: string; help: string; color: string; bg: string; border: string; icon: React.ReactNode; api: string }> = {
  verificar:  { label: "Pago por verificar",    help: "El cliente subió la captura de su pago: revísala y confirma o rechaza.", color: "#C084FC", bg: "rgba(192,132,252,0.12)", border: "rgba(192,132,252,0.32)", icon: <Receipt size={12} />, api: "payment_review" },
  pendiente:  { label: "Esperando pago",        help: "Pedido por WhatsApp: el cliente aún no envía su comprobante.", color: "#F59E0B", bg: "rgba(245,158,11,0.10)", border: "rgba(245,158,11,0.28)", icon: <Clock size={12} />,       api: "pending" },
  procesando: { label: "Pagado · por entregar", help: "El pago está confirmado: haz la entrega y márcalo Entregado.", color: "#60A5FA", bg: "rgba(96,165,250,0.10)", border: "rgba(96,165,250,0.28)", icon: <RotateCcw size={12} />,   api: "processing" },
  entregado:  { label: "Entregado",             help: "Ya se entregó. El cliente puede confirmar y dejar su reseña.", color: "#22C55E", bg: "rgba(34,197,94,0.10)",  border: "rgba(34,197,94,0.28)",  icon: <CheckCircle size={12} />, api: "delivered" },
  cancelado:  { label: "Cancelado",             help: "Pedido anulado.", color: "#EF4444", bg: "rgba(239,68,68,0.10)",  border: "rgba(239,68,68,0.28)",  icon: <XCircle size={12} />,     api: "cancelled" },
  rechazado:  { label: "Pago rechazado",        help: "El pago no era válido; el cliente ve el motivo.", color: "#F87171", bg: "rgba(248,113,113,0.10)", border: "rgba(248,113,113,0.30)", icon: <XCircle size={12} />,    api: "rejected" },
};
const STATUS_ORDER = ["verificar", "pendiente", "procesando", "entregado", "rechazado", "cancelado"];
/** Estados que esperan una acción tuya (resumen, contador del menú). */
const NEEDS_ACTION = ["verificar", "pendiente"];
/** Siguiente paso lógico del flujo (para el botón rápido). */
const NEXT_STATUS: Record<string, string | null> = {
  verificar: "procesando", pendiente: "procesando", procesando: "entregado", entregado: null, cancelado: null, rechazado: null,
};
/** Texto del botón rápido (confirmar un comprobante se llama "Confirmar pago"). */
const nextLabel = (_from: string, to: string) =>
  to === "procesando" ? "Confirmar pago" : to === "entregado" ? "Marcar entregado" : STATUS[to].label;
function apiToUi(s: string): string {
  return s === "pending" ? "pendiente" : s === "processing" ? "procesando"
    : s === "delivered" ? "entregado" : s === "cancelled" ? "cancelado"
    : s === "payment_review" ? "verificar" : s === "rejected" ? "rechazado" : s;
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
  ] },
  { title: "Tienda", items: [
    { id: "clientes",    icon: <Users size={17} />,           label: "Clientes",          desc: "Quién compró y quién tiene cuenta" },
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
  items?: { id: string; name: string; price: number; quantity: number; image?: string; details?: Record<string, string> | null }[];
  hasProof?: boolean; statusNote?: string | null; trackUrl?: string | null;
  chatUnread?: number; chatLastAt?: string | null;
  reviewStatus?: "pending" | "approved" | "hidden" | null; receivedAt?: string | null;
  chatState?: string | null;
}
interface ApiUser { email?: string; fullName?: string; username?: string; phone?: string; createdAt: string }

async function fetchOrders(): Promise<Order[]> {
  try {
    const res = await fetch(`/api/admin-orders`, { cache: "no-store" });
    // Cookie de sesión ausente o caducada -> de vuelta al login.
    if (res.status === 401 && typeof window !== "undefined") {
      try { localStorage.removeItem("kidstore_admin_session"); } catch {}
      window.location.href = "/admin/login";
      return [];
    }
    const json = await res.json();
    const raw = json.orders ?? json.data ?? [];
    if (!Array.isArray(raw)) return [];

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
        items: (o.items || []).map((i): OrderItem => ({
          slug: i.id, name: i.name, img: i.image || "",
          price: i.price, quantity: i.quantity, total: `${i.price * i.quantity}`, details: i.details ?? null,
        })),
        hasProof: !!o.hasProof,
        statusNote: o.statusNote || undefined,
        trackUrl: o.trackUrl || undefined,
        chatUnread: o.chatUnread ?? 0,
        chatLastAt: o.chatLastAt ?? null,
        reviewStatus: o.reviewStatus ?? null,
        receivedAt: o.receivedAt ?? null,
        chatState: o.chatState ?? null,
      };
    });
  } catch { return []; }
}

async function fetchClientes(orders: Order[]): Promise<Cliente[]> {
  let registered: ApiUser[] = [];
  try {
    const res = await fetch(`/api/admin-users`, { cache: "no-store" });
    const json = await res.json();
    registered = Array.isArray(json.users) ? json.users : [];
  } catch { /* sin endpoint / caído → solo invitados */ }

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
    } else if (!ex.phone && o.phone) {
      ex.phone = o.phone;
    }
  }
  return Array.from(map.values());
}

async function pushStatus(dbId: string, uiStatus: string, note?: string) {
  const api = STATUS[uiStatus]?.api ?? uiStatus;
  try {
    const res = await fetch(`/api/admin-orders/status`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: Number(dbId), status: api, ...(note ? { note } : {}) }),
    });
    return res.ok;
  } catch { return false; }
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

function orderSummaryText(o: Order): string {
  return [
    `Pedido #${o.id} — ${STATUS[o.status]?.label ?? o.status}`,
    `Cliente: ${o.customerName}`,
    `Email: ${o.email}`,
    o.phone ? `Teléfono: ${o.phone}` : null,
    "",
    ...o.items.map(i => `• ${i.name} x${i.quantity} — ${money1(i.price * i.quantity, o.currency)}`),
    "",
    `Total: ${money1(o.total, o.currency)} (${paymentInfo(o.paymentMethod).label})`,
    ...Object.entries(o.formData).filter(([k]) => !["name","phone","email"].includes(k)).map(([k, v]) => `${formLabel(k)}: ${v}`),
    `Fecha: ${formatDate(o.createdAt)}`,
  ].filter(Boolean).join("\n");
}

/** Lo que falta por hacer (el número del Inicio y de la pestaña del navegador). */
function countTodo(orders: Order[]) {
  return orders.filter(o => NEEDS_ACTION.includes(o.status)).length
    + orders.filter(o => o.status === "procesando").length
    + orders.filter(o => o.reviewStatus === "pending").length
    + orders.filter(o => o.hasProof && o.chatUnread > 0).length;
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
  // Chat abierto desde otra pestaña ("Revisar comprobante", avisos, "Abrir chat").
  const [chatFocus, setChatFocus] = useState<string | null>(null);
  const openChat = (dbId: string) => { setChatFocus(dbId); setTabState("chats"); setSidebar(false); };

  // Avisos push: /admin?chat=<id> abre ese chat; /admin?tab=<pestaña> abre la pestaña.
  useEffect(() => {
    const go = (url: string) => {
      const q = new URL(url, window.location.origin).searchParams;
      const chat = q.get("chat");
      const t = q.get("tab");
      if (chat && /^\d{1,12}$/.test(chat)) { setChatFocus(chat); setTabState("chats"); setSidebar(false); }
      else if (t && NAV.some((n) => n.id === t)) { setOrdersFilter("todos"); setTabState(t); setSidebar(false); }
    };
    if (window.location.search) {
      go(window.location.href);
      window.history.replaceState(null, "", "/admin");
    }
    return onPushOpen(go);
  }, []);

  useEffect(() => { if (!loading && !admin) router.push("/admin/login"); }, [admin, loading, router]);

  const refresh = useCallback(async () => {
    const ords = await fetchOrders();
    const clis = await fetchClientes(ords);
    setOrders(ords);
    setClientes(clis);
    setLastSync(new Date());
  }, []);

  // Primera carga y refresco automático cada 10 s.
  useEffect(() => {
    let alive = true;
    const tick = async () => {
      const ords = await fetchOrders();
      const clis = await fetchClientes(ords);
      if (!alive) return;
      setOrders(ords);
      setClientes(clis);
      setLastSync(new Date());
    };
    tick();
    const iv = setInterval(tick, 10000);
    return () => { alive = false; clearInterval(iv); };
  }, []);

  // ── Notificaciones ───────────────────────────────────────────
  const audioRef = useRef<AudioContext | null>(null);
  const knownIds = useRef<Set<string>>(new Set());
  const firstLoad = useRef(true);
  const [toast, setToast] = useState<Order | null>(null);
  const [chatToast, setChatToast] = useState<Order | null>(null);
  const knownUnread = useRef<Map<string, number> | null>(null);
  const push = useAdminPush();
  // Con los avisos push activos en este dispositivo, el aviso del sistema lo muestra /sw.js (sin duplicar).
  const pushOn = useRef(false);
  useEffect(() => { pushOn.current = push.state === "on"; }, [push.state]);

  useEffect(() => {
    // Desbloquear el audio con la primera interacción (política de autoplay).
    const unlock = () => {
      if (!audioRef.current) {
        const Ctx = window.AudioContext || (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        try { if (Ctx) audioRef.current = new Ctx(); } catch {}
      }
      audioRef.current?.resume().catch(() => {});
    };
    window.addEventListener("pointerdown", unlock);
    window.addEventListener("keydown", unlock);
    return () => { window.removeEventListener("pointerdown", unlock); window.removeEventListener("keydown", unlock); };
  }, []);

  function playChime() {
    const ctx = audioRef.current;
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

  useEffect(() => {
    if (!lastSync) return; // aún sin la primera respuesta
    if (firstLoad.current) {
      orders.forEach(o => knownIds.current.add(o.dbId));
      firstLoad.current = false;
      return;
    }
    const fresh = orders.filter(o => !knownIds.current.has(o.dbId));
    orders.forEach(o => knownIds.current.add(o.dbId));
    if (fresh.length === 0) return;

    const latest = [...fresh].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())[0];
    playChime();
    if (!pushOn.current && "Notification" in window && Notification.permission === "granted") {
      new Notification(`🛒 Nuevo pedido #${latest.id}`, {
        body: `${latest.customerName} — ${money1(latest.total, latest.currency)}`,
        icon: "/brand/kidstore-isotipo.png",
      });
    }
    setToast(latest);
    setTimeout(() => setToast(null), 25000);
  }, [orders, lastSync]);

  // Mensajes nuevos de clientes en el chat (sonido + aviso). Un pedido recién llegado ya avisa arriba.
  useEffect(() => {
    if (!lastSync) return;
    const prev = knownUnread.current;
    knownUnread.current = new Map(orders.map(o => [o.dbId, o.chatUnread]));
    if (!prev) return;
    const grew = orders.filter(o => prev.has(o.dbId) && o.chatUnread > (prev.get(o.dbId) ?? 0));
    if (grew.length === 0) return;
    const o = grew[0];
    playChime();
    if (!pushOn.current && "Notification" in window && Notification.permission === "granted") {
      new Notification(`💬 Mensaje nuevo · pedido #${o.id}`, { body: o.customerName, icon: "/brand/kidstore-isotipo.png" });
    }
    setChatToast(o);
    setTimeout(() => setChatToast(null), 20000);
  }, [orders, lastSync]);

  // Pestaña del navegador: "(3) Panel — KidStore" mientras haya cosas por hacer.
  useEffect(() => {
    const n = countTodo(orders);
    document.title = n > 0 ? `(${n}) Panel — KidStore` : "Panel — KidStore";
  }, [orders]);

  if (loading || !admin) return (
    <div data-theme="dark" className="min-h-screen flex items-center justify-center" style={{ background: "var(--bg)" }}>
      <span className="w-8 h-8 border-2 border-t-transparent rounded-full animate-spin"
        style={{ borderColor: "var(--primary)", borderTopColor: "transparent" }} />
    </div>
  );

  const pending = orders.filter(o => NEEDS_ACTION.includes(o.status)).length;
  const unreadChats = orders.reduce((n, o) => n + (o.hasProof ? o.chatUnread : 0), 0);
  const pendingReviews = orders.filter(o => o.reviewStatus === "pending").length;
  const todo = countTodo(orders);
  // Desde el chat: puede llevar la captura de la entrega y devuelve el error del servidor.
  const setStatusFromChat = async (dbId: string, ui: string, note?: string, image?: { data: string }): Promise<true | string> => {
    let result: true | string = "No se pudo cambiar el estado.";
    try {
      const res = await fetch(`/api/admin-orders/status`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: Number(dbId), status: STATUS[ui]?.api ?? ui, ...(note ? { note } : {}), ...(image ? { image } : {}) }),
      });
      const json = await res.json().catch(() => ({}));
      if (res.ok) result = true;
      else if (json?.error) result = json.error;
    } catch { /* sin conexión */ }
    await refresh();
    return result;
  };

  return (
    <div data-theme="dark" className="h-screen flex overflow-hidden" style={{ background: "var(--bg)", color: "var(--text)" }}>

      {/* Toast */}
      {toast && (
        <div className="fixed top-4 right-4 z-[100]" style={{ animation: "fadeSlideIn 0.3s ease" }}>
          <div className="flex items-center gap-3 px-5 py-4 rounded-2xl shadow-2xl"
            style={{ background: "var(--brand-panel)", border: "1px solid rgba(255,255,255,0.15)", minWidth: 320 }}>
            <div className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0" style={{ background: "rgba(255,255,255,0.15)" }}>
              <ShoppingBag size={18} className="text-white" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-xs font-bold text-white/70">🔔 Nuevo pedido #{toast.id}{toast.status === "verificar" ? " · pago por verificar" : ""}</p>
              <p className="text-sm font-bold text-white truncate">{toast.customerName}</p>
              <p className="text-xs text-white/50">{money1(toast.total, toast.currency)}</p>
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
        <div className="fixed right-4 z-[100]" style={{ top: toast ? 104 : 16, animation: "fadeSlideIn 0.3s ease" }}>
          <div className="flex items-center gap-3 px-5 py-4 rounded-2xl shadow-2xl"
            style={{ background: "#14532D", border: "1px solid rgba(255,255,255,0.15)", minWidth: 300 }}>
            <MessageCircle size={18} className="text-white flex-shrink-0" />
            <div className="flex-1 min-w-0">
              <p className="text-xs font-bold text-white/70">💬 Mensaje nuevo · pedido #{chatToast.id}</p>
              <p className="text-sm font-bold text-white truncate">{chatToast.customerName}</p>
            </div>
            <button onClick={() => { setChatToast(null); openChat(chatToast.dbId); }}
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
                    : item.id === "resenas" ? pendingReviews : 0;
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
            <button className="lg:hidden" onClick={() => setSidebar(true)} style={{ color: "rgba(255,255,255,0.5)" }}><Menu size={20} /></button>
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
            <button onClick={refresh}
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
          {tab === "dashboard"   && <AdminPushBanner push={push} />}
          {tab === "dashboard"   && <TabDashboard name={admin.name} orders={orders} clientes={clientes} onChangeTab={setTab} onOpenChat={openChat} onRefresh={refresh} />}
          {tab === "pedidos"     && <TabPedidos key={ordersFilter} initialStatus={ordersFilter} orders={orders} onOpenChat={openChat} onRefresh={refresh} />}
          {tab === "chats"       && <TabChats key={chatFocus ?? ""} orders={orders} focusId={chatFocus} onSetStatus={setStatusFromChat} />}
          {tab === "resenas"     && <TabResenas onOpenChat={openChat} onChanged={refresh} />}
          {tab === "clientes"    && <TabClientes clientes={clientes} orders={orders} />}
          {tab === "visibilidad" && <TabVisibilidad />}
          {tab === "temporada"   && <TabTemporada />}
          {tab === "flujo"       && <TabFlujo />}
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
function TabDashboard({ name, orders, clientes, onChangeTab, onOpenChat, onRefresh }: {
  name: string; orders: Order[]; clientes: Cliente[]; onChangeTab: (t: string, filter?: string) => void; onOpenChat: (dbId: string) => void; onRefresh: () => void;
}) {
  // Primero los comprobantes por verificar (el cliente ya pagó), luego los pendientes.
  const pending = orders.filter(o => NEEDS_ACTION.includes(o.status))
    .sort((a, b) => NEEDS_ACTION.indexOf(a.status) - NEEDS_ACTION.indexOf(b.status));
  const processing = orders.filter(o => o.status === "procesando");
  const delivered = orders.filter(o => o.status === "entregado");

  const todayKey = new Date().toISOString().slice(0, 10);
  const ordersToday = orders.filter(o => (o.createdAt || "").slice(0, 10) === todayKey);

  // Ingresos entregados (por moneda — no se suman entre sí)
  const revenue = sumMoney(delivered);

  // Últimos 14 días — nº de pedidos por día (agnóstico de moneda)
  const days: { key: string; label: string; count: number }[] = [];
  for (let i = 13; i >= 0; i--) {
    const d = new Date(); d.setDate(d.getDate() - i);
    const key = d.toISOString().slice(0, 10);
    days.push({
      key,
      label: String(d.getDate()),
      count: orders.filter(o => (o.createdAt || "").slice(0, 10) === key).length,
    });
  }
  const maxDay = Math.max(...days.map(d => d.count), 1);

  // Top productos por unidades
  const prodMap = new Map<string, { name: string; units: number }>();
  for (const o of orders) for (const it of o.items) {
    const e = prodMap.get(it.name) || { name: it.name, units: 0 };
    e.units += it.quantity;
    prodMap.set(it.name, e);
  }
  const topProducts = [...prodMap.values()].sort((a, b) => b.units - a.units).slice(0, 6);

  const KPIS = [
    { label: "Pedidos hoy", value: String(ordersToday.length), color: "#AA91FF", icon: <ShoppingBag size={17} />, hint: `${orders.length} en total`, go: "pedidos" },
    { label: "Entregados",  value: String(delivered.length),  color: "#22C55E", icon: <CheckCircle size={17} />, hint: "Completados con éxito" },
    { label: "Ingresos",    value: fmtMoney(revenue),          color: "#22C55E", icon: <Receipt size={17} />,     hint: "De pedidos entregados (cada moneda aparte)" },
    { label: "Clientes",    value: String(clientes.length),    color: "var(--primary)", icon: <Users size={17} />, hint: `${clientes.filter(c => c.registered).length} con cuenta · ${clientes.filter(c => !c.registered).length} invitados`, go: "clientes" },
  ];

  const oldest = (list: Order[]) => [...list].sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime())[0];
  const toVerify = orders.filter(o => o.status === "verificar");
  const unread = orders.filter(o => o.hasProof && o.chatUnread > 0)
    .sort((a, b) => new Date(a.chatLastAt || a.createdAt).getTime() - new Date(b.chatLastAt || b.createdAt).getTime());
  const waiting = orders.filter(o => o.status === "pendiente");
  const reviews = orders.filter(o => o.reviewStatus === "pending");
  const TASKS = [
    { n: toVerify.length, color: STATUS.verificar.color, icon: <Receipt size={20} />, title: "Pagos por verificar",
      help: "Revisa la captura y confirma o rechaza el pago.", cta: "Revisar el más antiguo", go: () => onOpenChat(oldest(toVerify).dbId) },
    { n: unread.length, color: "#22C55E", icon: <MessageCircle size={20} />, title: "Chats con mensajes nuevos",
      help: "El cliente te escribió y espera respuesta.", cta: "Responder", go: () => onOpenChat(unread[0].dbId) },
    { n: processing.length, color: STATUS.procesando.color, icon: <Truck size={20} />, title: "Pagados, por entregar",
      help: "Ya pagaron: haz la entrega y márcalos Entregado.", cta: "Ver cuáles", go: () => onChangeTab("pedidos", "procesando") },
    { n: waiting.length, color: STATUS.pendiente.color, icon: <Clock size={20} />, title: "Esperando pago (WhatsApp)",
      help: "Pedidos sin captura: escríbeles por WhatsApp.", cta: "Ver cuáles", go: () => onChangeTab("pedidos", "pendiente") },
    { n: reviews.length, color: "#FBBF24", icon: <Star size={20} />, title: "Reseñas por revisar",
      help: "Retenidas por posibles insultos o datos personales: publícalas u ocúltalas.", cta: "Ir a reseñas", go: () => onChangeTab("resenas") },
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
          {open.length === 0 ? "No hay nada pendiente. Te avisaremos con un sonido cuando llegue algo." : "Esto es lo que hay que hacer ahora, en orden de prioridad:"}
        </p>
        {open.length === 0 ? (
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
            <p className="text-xl sm:text-2xl font-black mb-0.5 truncate" style={{ color: k.color }}>{k.value}</p>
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
          <div className="divide-y" style={{ borderColor: "rgba(255,255,255,0.04)" }}>
            {pending.slice(0, 6).map(o => (
              <OrderRow key={o.dbId} order={o} onOpen={() => onOpenChat(o.dbId)} onRefresh={onRefresh} />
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
          </div>
          <div className="divide-y" style={{ borderColor: "rgba(255,255,255,0.03)" }}>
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
function OrderRow({ order, onOpen, onRefresh }: { order: Order; onOpen: () => void; onRefresh: () => void }) {
  const [busy, setBusy] = useState(false);
  const next = NEXT_STATUS[order.status];
  // Un pago con comprobante no se confirma a ciegas: primero se abre para ver la captura.
  const review = order.status === "verificar";

  async function advance() {
    if (!next) return;
    setBusy(true);
    await pushStatus(order.dbId, next);
    await onRefresh();
    setBusy(false);
  }

  return (
    <div className="px-5 py-3 flex items-center gap-3 flex-wrap">
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 flex-wrap mb-0.5">
          <span className="text-[13px] font-black text-white">#{order.id}</span>
          <StatusPill status={order.status} />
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
          <Receipt size={12} /> Revisar comprobante
        </button>
      ) : next && (
        <button onClick={advance} disabled={busy}
          className="flex items-center gap-1 text-[11px] font-bold px-2.5 py-1.5 rounded-lg transition-all hover:opacity-80 disabled:opacity-40"
          style={{ background: STATUS[next].bg, border: `1px solid ${STATUS[next].border}`, color: STATUS[next].color }}>
          {busy ? "..." : <>{STATUS[next].icon} {nextLabel(order.status, next)}</>}
        </button>
      )}
    </div>
  );
}

// ══════════════════════════════════════════════════════════════
// Comprobante de pago: ver la captura, confirmar o rechazar (con motivo)
// ══════════════════════════════════════════════════════════════
function ProofPanel({ order, onRefresh, onOpenChat }: { order: Order; onRefresh: () => void; onOpenChat: () => void }) {
  const [busy, setBusy] = useState(false);
  const [rejecting, setRejecting] = useState(false);
  const [reason, setReason] = useState("");
  const [failed, setFailed] = useState(false);
  const src = `/api/admin-orders/${order.dbId}/proof`;
  const reviewing = order.status === "verificar";

  async function set(ui: string, note?: string) {
    setBusy(true);
    const ok = await pushStatus(order.dbId, ui, note);
    await onRefresh();
    setBusy(false);
    if (ok) { setRejecting(false); setReason(""); }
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
                className="w-full px-3 py-2.5 rounded-xl text-[13px] outline-none text-white placeholder:text-white/25" style={card} />
              <div className="flex gap-2">
                <button onClick={() => set("rechazado", reason.trim())} disabled={busy || !reason.trim()}
                  className="px-4 py-2 rounded-xl text-[12px] font-bold disabled:opacity-40"
                  style={{ background: "#DC2626", color: "#fff" }}>{busy ? "..." : "Rechazar y avisar al cliente"}</button>
                <button onClick={() => { setRejecting(false); setReason(""); }}
                  className="px-4 py-2 rounded-xl text-[12px] font-semibold" style={{ color: "rgba(255,255,255,0.5)" }}>Cancelar</button>
              </div>
            </div>
          )}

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
  { key: PROOF_FLOW_KEYS.genshin,  label: "Genshin Impact",      what: "los Cristales de Génesis y la Bendición Welkin" },
  { key: PROOF_FLOW_KEYS.hsr,      label: "Honkai: Star Rail",   what: "las Esquirlas Oníricas y el Pase del Expreso" },
  { key: PROOF_FLOW_KEYS.zzz,      label: "Zenless Zone Zero",   what: "los Fotogramas y la Inter-Knot Membership" },
  { key: PROOF_FLOW_KEYS.wuwa,     label: "Wuthering Waves",     what: "la Lunita y la Suscripción Mensual (por cuenta o por UID)" },
  { key: PROOF_FLOW_KEYS.hok,      label: "Honor of Kings",      what: "los Tokens de Honor of Kings (por ID de jugador)" },
  { key: PROOF_FLOW_KEYS.tft,      label: "Teamfight Tactics",   what: "las TFT Coins" },
  { key: PROOF_FLOW_KEYS.rocketleague, label: "Rocket League",   what: "los Créditos de Rocket League" },
  { key: PROOF_FLOW_KEYS.roblox,   label: "Roblox",              what: "los Robux (por cuenta y por grupo) y Roblox Plus" },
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
        <p><b className="text-white">Encendido:</b> el cliente sube la captura de su pago al comprar, el pedido llega como <StatusPill status="verificar" /> y se atiende por el <b className="text-white">chat del pedido</b> (con botón seguro para el acceso a la cuenta).</p>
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
function TabPedidos({ orders, initialStatus = "todos", onOpenChat, onRefresh }: {
  orders: Order[]; initialStatus?: string; onOpenChat: (dbId: string) => void; onRefresh: () => void;
}) {
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState(initialStatus);
  const [range, setRange] = useState("todos");
  const [expanded, setExpanded] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  const RANGES: Record<string, number> = { hoy: 86400000, "7d": 7 * 86400000, "30d": 30 * 86400000, todos: 0 };
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const iv = setInterval(() => setNow(Date.now()), 60_000);
    return () => clearInterval(iv);
  }, []);

  const filtered = orders
    .filter(o => {
      if (status !== "todos" && o.status !== status) return false;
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

  async function setStatusOf(dbId: string, ui: string) {
    setBusy(dbId);
    await pushStatus(dbId, ui);
    await onRefresh();
    setBusy(null);
  }

  return (
    <div className="space-y-4">
      {/* Filtros de estado */}
      <div className="flex flex-wrap gap-1.5">
        {[{ id: "todos", label: "Todos" }, ...STATUS_ORDER.map(s => ({ id: s, label: STATUS[s].label }))].map(f => {
          const active = status === f.id;
          const sc = STATUS[f.id];
          return (
            <button key={f.id} onClick={() => setStatus(f.id)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[12px] font-semibold transition-all"
              style={{
                background: active ? (sc?.bg ?? "rgba(124,104,214,0.12)") : "rgba(255,255,255,0.03)",
                border: `1px solid ${active ? (sc?.border ?? "rgba(124,104,214,0.3)") : "rgba(255,255,255,0.06)"}`,
                color: active ? (sc?.color ?? "var(--primary)") : "rgba(255,255,255,0.35)",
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
                color: range === r.id ? "var(--primary)" : "rgba(255,255,255,0.35)",
              }}>{r.label}</button>
          ))}
        </div>
        <div className="relative flex-1 min-w-[200px]">
          <Search size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2" style={{ color: "rgba(255,255,255,0.5)" }} />
          <input type="text" placeholder="Buscar por #, cliente, email, teléfono o producto…" value={search}
            onChange={e => setSearch(e.target.value)}
            className="w-full pl-10 pr-4 py-2.5 rounded-2xl text-[13px] outline-none text-white placeholder:text-white/20" style={card} />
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
            const gameData = Object.entries(order.formData).filter(([k, v]) => !["name","phone","email"].includes(k) && v);

            return (
              <div key={order.dbId} id={`pedido-${order.id}`} className="rounded-2xl overflow-hidden transition-all scroll-mt-20"
                style={{ ...card, ...(exp ? { border: `1px solid ${sc.border}` } : {}) }}>

                {/* Cabecera */}
                <div className="px-4 lg:px-5 py-4 flex items-start gap-3 cursor-pointer" onClick={() => setExpanded(exp ? null : order.id)}>
                  <div className="w-1 self-stretch rounded-full flex-shrink-0" style={{ background: sc.color, opacity: 0.75, minHeight: 40 }} />

                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap mb-1">
                      <span className="text-[14px] font-black text-white">#{order.id}</span>
                      <StatusPill status={order.status} />
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full" style={{ color: pm.color, background: pm.bg }}>{pm.label}</span>
                      <span className="text-[11px]" style={{ color: "rgba(255,255,255,0.6)" }}>{relativeTime(order.createdAt)}</span>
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
                      <div className="w-7 h-7 rounded-lg flex items-center justify-center cursor-pointer"
                        style={{ background: "rgba(255,255,255,0.04)", color: "rgba(255,255,255,0.6)" }}
                        onClick={() => setExpanded(exp ? null : order.id)}>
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
                              <p className="text-[12px] font-semibold text-white truncate">{order.email}</p>
                            </div>
                          </div>
                          <CopyBtn text={order.email} />
                        </div>
                        <div className="flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl" style={cardInner}>
                          <div className="flex items-center gap-2 min-w-0">
                            <Phone size={11} style={{ color: "rgba(255,255,255,0.5)", flexShrink: 0 }} />
                            <div className="min-w-0">
                              <p className="text-[10px] font-bold uppercase tracking-[0.1em]" style={{ color: "rgba(255,255,255,0.5)" }}>Teléfono</p>
                              <p className="text-[12px] font-semibold text-white truncate">{order.phone || "No registrado"}</p>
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
                          {gameData.map(([k, v]) => (
                            <div key={k} className="flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl" style={cardInner}>
                              <div className="min-w-0">
                                <p className="text-[10px] font-bold uppercase tracking-[0.1em]" style={{ color: "rgba(255,255,255,0.5)" }}>{formLabel(k)}</p>
                                <p className="text-[12px] font-semibold text-white truncate">{String(v)}</p>
                              </div>
                              <CopyBtn text={String(v)} />
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {order.hasProof && <ProofPanel order={order} onRefresh={onRefresh} onOpenChat={() => onOpenChat(order.dbId)} />}

                    {/* Productos */}
                    <div>
                      <p className="text-[10px] font-bold uppercase tracking-[0.1em] mb-2.5" style={{ color: "rgba(255,255,255,0.5)" }}>Productos</p>
                      <div className="space-y-1.5">
                        {order.items.map((item, i) => (
                          <div key={i} className="flex items-center gap-3 px-3 py-2.5 rounded-xl" style={cardInner}>
                            <div className="w-9 h-9 rounded-lg overflow-hidden flex-shrink-0" style={{ background: "rgba(255,255,255,0.05)" }}>
                              {/* eslint-disable-next-line @next/next/no-img-element -- miniaturas de cualquier origen (catálogo o tienda de Fortnite) */}
                              {item.img && <img src={item.img} alt={item.name} className="w-full h-full object-contain p-1"
                                onError={e => { (e.target as HTMLImageElement).style.display = "none"; }} />}
                            </div>
                            <div className="flex-1 min-w-0">
                              <p className="text-[13px] font-semibold text-white truncate">{item.name}</p>
                              <p className="text-[11px]" style={{ color: "rgba(255,255,255,0.6)" }}>
                                {item.quantity} × {money1(item.price, order.currency)}
                              </p>
                            </div>
                            <p className="text-[13px] font-black flex-shrink-0" style={{ color: "var(--primary)" }}>{money1(item.price * item.quantity, order.currency)}</p>
                          </div>
                        ))}
                      </div>
                      <div className="flex items-center justify-between px-4 py-3 mt-2 rounded-xl"
                        style={{ background: "rgba(206,116,58,0.06)", border: "1px solid rgba(206,116,58,0.15)" }}>
                        <span className="text-[12px] font-bold px-2 py-0.5 rounded-full" style={{ color: pm.color, background: pm.bg }}>{pm.label}</span>
                        <div className="text-right">
                          <p className="text-[10px] uppercase tracking-[0.08em] font-bold" style={{ color: "rgba(255,255,255,0.6)" }}>Total</p>
                          <p className="text-xl font-black" style={{ color: "var(--primary)" }}>{money1(order.total, order.currency)}</p>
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
                        {STATUS_ORDER.filter(key => order.status === key || !["verificar", "rechazado"].includes(key)).map(key => {
                          const s = STATUS[key];
                          const active = order.status === key;
                          const loading = busy === order.dbId;
                          return (
                            <button key={key} disabled={active || loading} onClick={() => setStatusOf(order.dbId, key)}
                              className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-[12px] font-bold transition-all hover:opacity-80 disabled:cursor-default"
                              style={{
                                background: active ? s.bg : "rgba(255,255,255,0.03)",
                                border: `1px solid ${active ? s.border : "rgba(255,255,255,0.06)"}`,
                                color: active ? s.color : "rgba(255,255,255,0.35)",
                                opacity: active ? 1 : loading ? 0.4 : 1,
                                ...(next === key && !active ? { boxShadow: `0 0 0 1px ${s.border}` } : {}),
                              }}>
                              {s.icon}
                              <span>{loading && !active ? "..." : s.label}</span>
                              {active && <Check size={12} />}
                            </button>
                          );
                        })}
                      </div>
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
    return { ...c, orders: os, spent: sumMoney(os), lastOrder: os[0]?.createdAt };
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
          onChange={e => setSearch(e.target.value)}
          className="w-full pl-10 pr-4 py-2.5 rounded-2xl text-[13px] outline-none text-white placeholder:text-white/20" style={card} />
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
            return (
              <div key={c.email} className="rounded-2xl overflow-hidden" style={{ ...card, ...(exp ? { border: "1px solid rgba(124,104,214,0.25)" } : {}) }}>
                <div className="px-5 py-3.5 flex items-center gap-3 cursor-pointer" onClick={() => setExpanded(exp ? null : c.email)}>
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
                      {Object.keys(c.spent).length > 0 && <p className="text-[10px]" style={{ color: "#22C55E" }}>{fmtMoney(c.spent)}</p>}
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
