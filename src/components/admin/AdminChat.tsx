"use client";
// Chat de los pedidos en el panel (dic 2026). Pestaña "Chats": lista de conversaciones (pedidos
// con comprobante) y, al abrir una, el chat con la captura del pago, el acceso cifrado a la
// cuenta del cliente y los botones para confirmar el pago, rechazarlo o marcar entregado.
import { Fragment, useCallback, useEffect, useEffectEvent, useMemo, useRef, useState } from "react";
import {
  ArrowLeft, Check, CheckCheck, ChevronDown, ClipboardList, Copy, Eye, EyeOff, ImagePlus, Loader2, Lock, MessageCircle,
  PackageCheck, Search, SendHorizontal, ShieldCheck, Ticket, Undo2, X, XCircle, Zap,
} from "lucide-react";
import { CLUB_CODE_PRODUCT, directModes, fnRegion, prepareProof } from "@/lib/paymentProof";
import { parseActivationLink } from "@/lib/activationLink";
import { type ClubState, clubCodeText, clubMessageCode, parseClubCode } from "@/lib/club";
import {
  deliveryFields, differentAccounts, itemDetailsLine, limaDateTime, orderInfoText, paymentLabel, productKind, safeItemImg, waPhone,
} from "./orderFields";
import { ProductThumb } from "./ProductThumb";
import { RegionTags } from "./RegionTag";
import { type QuickReply, quickReplies, searchKey } from "./quickReplies";
import {
  type ChatDeliveryState, type ChatInfo, type ChatMessage, type ChatOrderState, type OrderRefund,
  CHAT_MAX_TEXT, CHAT_OPEN, chatTime, lastId, mergeMessages, refundMoney, statusLine,
} from "@/lib/orderChat";
import { useChatScroll } from "@/lib/useChatScroll";
import { AUTO_TAG, autoStage, type AutoRow, type AutoTarget } from "@/lib/autoOrders";
import AutoBox from "@/components/admin/AutoBox";
import { confirmPaymentQuestion, priceWarning } from "@/components/admin/priceCheck";

/** Lo que el chat necesita de un pedido del panel. */
export interface ChatOrder {
  dbId: string;
  id: string;
  customerName: string;
  email?: string;
  phone?: string;
  status: string;            // clave del panel: verificar | procesando | entregado | rechazado | cancelado | pendiente
  total: number;
  currency: string;
  paymentMethod: string;
  createdAt: string;
  updatedAt?: string;
  items: { itemId?: number; slug?: string; name: string; price?: number; quantity: number; img?: string; details?: Record<string, string> | null }[];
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
  autoReady?: number;        // productos que se comprarán solos al confirmar el pago
  autoTargets?: AutoTarget[]; // …y a qué ID iría cada uno
  autoOff?: boolean;         // el servidor no tiene la clave: nadie consulta lo que quedó en curso
  deliveredAt?: string | null; // última vez que se marcó Entregado (también si luego se reabrió)
  refundedAt?: string | null;
}

/** Opciones del cambio de estado: motivo, capturas (de la entrega o del reembolso, hasta 6), monto devuelto
 *  y el link de activación (prueba de Discord Nitro, al entregar). */
export interface StatusOpts { note?: string; images?: { data: string }[]; amount?: number; link?: string }
type SetStatus = (dbId: string, ui: string, opts?: StatusOpts) => Promise<true | string>;

export const REJECT_REASONS = [
  "El monto no coincide con el pedido",
  "No nos llegó el pago",
  "El comprobante no se ve bien",
  "Comprobante repetido o de otro pedido",
];

// Respuestas rápidas: se ponen en el cuadro de texto (se pueden editar antes de enviar).
// Respuestas rápidas (el resto lo cubren los mensajes automáticos: comprobante recibido, pago
// confirmado + pedir acceso, acceso recibido, entregado y rechazado — ver back/src/lib/chatAuto.js).
// `access`: solo en pedidos que piden el acceso a la cuenta; `gift`: solo en regalos de Fortnite (bots).
const UI: Record<string, { label: string; color: string; bg: string }> = {
  verificar:  { label: "Pago por verificar", color: "#C084FC", bg: "rgba(192,132,252,0.12)" },
  pendiente:  { label: "Esperando pago",     color: "#F59E0B", bg: "rgba(245,158,11,0.10)" },
  procesando: { label: "Pagado · por entregar", color: "#60A5FA", bg: "rgba(96,165,250,0.10)" },
  entregado:  { label: "Entregado",          color: "#22C55E", bg: "rgba(34,197,94,0.10)" },
  rechazado:  { label: "Pago rechazado",     color: "#F87171", bg: "rgba(248,113,113,0.10)" },
  cancelado:  { label: "Cancelado",          color: "#EF4444", bg: "rgba(239,68,68,0.10)" },
  reembolsado: { label: "Reembolsado",       color: "#F9A8D4", bg: "rgba(244,114,182,0.10)" },
};
const apiToUi = (s: string) => ({
  payment_review: "verificar", pending: "pendiente", processing: "procesando",
  delivered: "entregado", rejected: "rechazado", cancelled: "cancelado", refunded: "reembolsado",
} as Record<string, string>)[s] ?? s;
const ACTIVE = ["verificar", "procesando", "pendiente"];

const money = (n: number, c: string) => `${c === "USD" ? "$" : "S/"} ${n.toFixed(2)}`;
function ago(iso?: string | null) {
  if (!iso) return "";
  const min = Math.floor((Date.now() - new Date(iso).getTime()) / 60000);
  if (min < 1) return "ahora";
  if (min < 60) return `${min} min`;
  const h = Math.floor(min / 60);
  if (h < 24) return `${h} h`;
  return `${Math.floor(h / 24)} d`;
}

function Pill({ status }: { status: string }) {
  const s = UI[status] ?? UI.pendiente;
  return <span className="text-[10px] font-bold px-2 py-0.5 rounded-full whitespace-nowrap" style={{ color: s.color, background: s.bg }}>{s.label}</span>;
}

// ══════════════════════════════════════════════════════════════
// Pestaña "Chats"
// ══════════════════════════════════════════════════════════════
export function TabChats({ orders, now, focusId, focusSeq = 0, onSetStatus, onSelect }: {
  orders: ChatOrder[];
  now: number;
  focusId?: string | null;
  /** Cambia en cada "abrir este chat" (aviso, botón): así se abre aunque la pestaña ya esté montada. */
  focusSeq?: number;
  onSetStatus: SetStatus;
  /** Eligió un chat de la lista (se cierra su aviso en pantalla). */
  onSelect?: (dbId: string) => void;
}) {
  const [filter, setFilter] = useState<"activos" | "todos">("activos");
  const [selected, setSelected] = useState<string | null>(focusId ?? null);
  // Nueva petición de abrir un chat: se selecciona (si es el mismo, no se toca y no se pierde lo escrito).
  const [seenSeq, setSeenSeq] = useState(focusSeq);
  if (focusSeq !== seenSeq) {
    setSeenSeq(focusSeq);
    if (focusId) setSelected(focusId);
  }

  // Buscador: nombre, n.º de pedido, producto o cualquier dato (Epic ID, UID, correo…). Busca en todos.
  const [query, setQuery] = useState("");
  const q = searchKey(query.trim());
  const chats = useMemo(() => orders
    .filter((o) => o.hasProof && (q
      ? searchKey([o.customerName, o.id, o.email ?? "", ...o.items.map((i) => i.name), ...Object.values(o.formData || {}).map(String)].join(" ")).includes(q)
      : filter === "todos" || ACTIVE.includes(o.status) || o.chatUnread > 0 || o.dbId === selected
        || ((o.status === "entregado" || o.status === "reembolsado") && o.chatState === "open")))
    .sort((a, b) =>
      (b.chatProblem ? 1 : 0) - (a.chatProblem ? 1 : 0) ||
      (b.chatUnread > 0 ? 1 : 0) - (a.chatUnread > 0 ? 1 : 0) ||
      new Date(b.chatLastAt ?? b.createdAt).getTime() - new Date(a.chatLastAt ?? a.createdAt).getTime()),
  [orders, filter, selected, q]);
  const current = orders.find((o) => o.dbId === selected) ?? null;

  // Alt+↓ / Alt+↑: siguiente o anterior chat de la lista (no si hay una ventana abierta encima).
  const onAltArrow = useEffectEvent((e: KeyboardEvent) => {
    if (!e.altKey || e.ctrlKey || e.metaKey || e.shiftKey || (e.key !== "ArrowDown" && e.key !== "ArrowUp")) return;
    if (!chats.length || document.querySelector('[aria-modal="true"]')) return;
    e.preventDefault();
    const at = chats.findIndex((c) => c.dbId === selected);
    const next = at < 0 ? 0 : Math.max(0, Math.min(chats.length - 1, at + (e.key === "ArrowDown" ? 1 : -1)));
    setSelected(chats[next].dbId); onSelect?.(chats[next].dbId);
  });
  useEffect(() => {
    const h = (e: KeyboardEvent) => onAltArrow(e);
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, []);

  return (
    // 100dvh: en el celular no queda tapado por la barra del navegador (100vh es más alto que lo visible).
    <div className="grid lg:grid-cols-[260px_minmax(0,1fr)] 2xl:grid-cols-[300px_minmax(0,1fr)] gap-4 min-w-0 h-[calc(100vh-7.5rem)] supports-[height:100dvh]:h-[calc(100dvh-7.5rem)]">
      {/* Lista */}
      <div className={`${current ? "hidden lg:flex" : "flex"} flex-col min-h-0 rounded-2xl overflow-hidden`}
        style={{ background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.06)" }}>
        <div className="p-3 flex gap-1.5" style={{ borderBottom: "1px solid rgba(255,255,255,0.05)" }}>
          {(["activos", "todos"] as const).map((f) => (
            <button key={f} onClick={() => setFilter(f)}
              className="flex-1 py-1.5 rounded-lg text-[12px] font-semibold"
              style={{ background: filter === f ? "rgba(124,104,214,0.16)" : "transparent", color: filter === f ? "#fff" : "rgba(255,255,255,0.6)" }}>
              {f === "activos" ? "En curso" : "Todos"}
            </button>
          ))}
        </div>
        <div className="px-3 pb-2.5 pt-0.5" style={{ borderBottom: "1px solid rgba(255,255,255,0.05)" }}>
          <label className="flex items-center gap-2 px-2.5 rounded-lg" style={{ background: "rgba(0,0,0,0.25)", border: "1px solid rgba(255,255,255,0.08)" }}>
            <Search size={13} className="flex-shrink-0" style={{ color: "rgba(255,255,255,0.45)" }} />
            <input value={query} onChange={(e) => setQuery(e.target.value)} type="search" aria-label="Buscar chat"
              placeholder="Buscar: nombre, n.º, producto, Epic ID…"
              className="flex-1 min-w-0 bg-transparent py-1.5 text-base sm:text-[12px] text-white outline-none placeholder:text-white/35" />
          </label>
          {q && <p className="mt-1.5 text-[11px]" style={{ color: "rgba(255,255,255,0.55)" }}>{chats.length === 1 ? "1 chat" : `${chats.length} chats`} · buscando en todos</p>}
        </div>
        <div className="flex-1 overflow-y-auto">
          {chats.length === 0 && (
            <div className="p-8 text-center">
              <MessageCircle size={24} className="mx-auto mb-2" style={{ color: "rgba(255,255,255,0.5)" }} />
              <p className="text-[12px]" style={{ color: "rgba(255,255,255,0.6)" }}>
                {q ? `Ningún chat con «${query.trim()}».` : filter === "activos" ? "No hay chats en curso." : "Aún no hay chats."}
              </p>
            </div>
          )}
          {chats.map((o) => {
            const active = o.dbId === selected;
            const auto = autoStage(o, now);
            return (
              <button key={o.dbId} onClick={() => { setSelected(o.dbId); onSelect?.(o.dbId); }}
                className="w-full text-left px-4 py-3 flex items-start gap-3 transition-all"
                style={{ background: active ? "rgba(124,104,214,0.12)" : "transparent", borderBottom: "1px solid rgba(255,255,255,0.04)" }}>
                <span className="w-9 h-9 rounded-full flex items-center justify-center text-[12px] font-black flex-shrink-0"
                  style={{ background: "rgba(255,255,255,0.08)", color: "#fff" }}>
                  {(o.customerName || "?").trim()[0]?.toUpperCase() ?? "?"}
                </span>
                <span className="flex-1 min-w-0">
                  <span className="flex items-center gap-2">
                    <span className="text-[13px] font-bold text-white truncate">{o.customerName || "Cliente"}</span>
                    <span className="ml-auto text-[10px] flex-shrink-0" style={{ color: "rgba(255,255,255,0.6)" }}>{ago(o.chatLastAt ?? o.createdAt)}</span>
                  </span>
                  <span className="flex items-center gap-2 mt-1">
                    <span className="text-[11px] truncate" style={{ color: "rgba(255,255,255,0.7)" }}>
                      #{o.id} · {o.items.map((i) => i.name).join(", ")}
                    </span>
                    {o.chatUnread > 0 && (
                      <span className="ml-auto min-w-5 h-5 px-1.5 rounded-full text-[10px] font-black flex items-center justify-center flex-shrink-0"
                        style={{ background: "#22C55E", color: "#06210f" }}>{o.chatUnread}</span>
                    )}
                  </span>
                  <span className="flex flex-wrap items-center gap-x-2 gap-y-1 mt-1.5">
                    <Pill status={o.status} />
                    <RegionTags items={o.items} />
                    {o.chatProblem && (
                      <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-md whitespace-nowrap flex-shrink-0" title="El cliente reportó un problema y sigue sin resolverse"
                        style={{ background: "rgba(248,113,113,0.14)", color: "#FCA5A5", border: "1px solid rgba(248,113,113,0.35)" }}>⚠️ Problema</span>
                    )}
                    {auto && (
                      <span className="flex-shrink-0 text-[10px] font-bold px-1.5 py-0.5 rounded-md whitespace-nowrap" title={AUTO_TAG[auto].title}
                        style={{ background: AUTO_TAG[auto].bg, color: AUTO_TAG[auto].color }}>{AUTO_TAG[auto].text}</span>
                    )}
                    {o.status === "procesando" && o.clubChoice === "code" && !o.clubCodeSent && (
                      <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-md whitespace-nowrap flex-shrink-0" title="Eligió activar el Club con un código: envíaselo"
                        style={{ background: "rgba(52,211,153,0.14)", color: "#6EE7B7", border: "1px solid rgba(52,211,153,0.3)" }}>🎟️ Código</span>
                    )}
                    {/* Miniaturas de los productos: se distinguen los que tienen el mismo nombre */}
                    <span className="ml-auto flex items-center -space-x-1.5">
                      {o.items.slice(0, 3).map((it, n) => {
                        const src = safeItemImg(it.img);
                        return src ? (
                          // eslint-disable-next-line @next/next/no-img-element -- miniaturas de la web o de fortnite-api.com (ver safeItemImg)
                          <img key={n} src={src} alt="" loading="lazy" referrerPolicy="no-referrer" className="w-6 h-6 rounded-md object-contain"
                            style={{ background: "#262838", border: "1px solid rgba(255,255,255,0.12)" }} />
                        ) : null;
                      })}
                      {o.items.length > 3 && <span className="pl-2.5 text-[10px] font-bold" style={{ color: "rgba(255,255,255,0.55)" }}>+{o.items.length - 3}</span>}
                    </span>
                  </span>
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Conversación */}
      <div className={`${current ? "flex" : "hidden lg:flex"} min-h-0 min-w-0`}>
        {current ? (
          <ChatPanel key={current.dbId} order={current} now={now} onSetStatus={onSetStatus} onBack={() => setSelected(null)} />
        ) : (
          <div className="flex-1 rounded-2xl flex items-center justify-center text-center p-8"
            style={{ background: "rgba(255,255,255,0.03)", border: "1px dashed rgba(255,255,255,0.08)" }}>
            <div>
              <MessageCircle size={28} className="mx-auto mb-2" style={{ color: "rgba(255,255,255,0.5)" }} />
              <p className="text-[13px]" style={{ color: "rgba(255,255,255,0.7)" }}>Elige un chat de la lista.</p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

// ══════════════════════════════════════════════════════════════
// Conversación de un pedido
// ══════════════════════════════════════════════════════════════
interface AdminChatResponse extends ChatDeliveryState {
  success: boolean;
  chat: ChatInfo;
  messages: ChatMessage[];
  order: ChatOrderState;
  seenByCustomer: number;
  customerOnline: boolean;
  kind?: string; // cómo se entrega (ver lib/paymentProof.ts → DeliveryKind)
  club?: ClubState | null; // Club de Fortnite Global: qué eligió y si ya tiene su código
  error?: string;
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

// ── Imágenes: capturas de la entrega o del reembolso, e imágenes para enviar en el chat ──
const MAX_SHOTS = 6;
interface Shot { id: number; data: string; preview: string }
let shotSeq = 0;

/** Imágenes de un portapapeles o de lo que se arrastró. */
const imageFiles = (dt: DataTransfer | null) => [...(dt?.files ?? [])].filter((f) => f.type.startsWith("image/"));

/** Lee las imágenes (las reduce a JPEG). `room` = cuántas caben todavía. */
async function readShots(files: File[], room: number): Promise<{ shots: Shot[]; error: string }> {
  const imgs = files.filter((f) => f.type.startsWith("image/"));
  let error = imgs.length < files.length ? "Solo se pueden adjuntar imágenes." : "";
  if (imgs.length > room) error = room <= 0 ? `Máximo ${MAX_SHOTS} imágenes.` : `Solo caben ${room} más (máximo ${MAX_SHOTS}).`;
  const shots: Shot[] = [];
  for (const f of imgs.slice(0, Math.max(0, room))) {
    try {
      const p = await prepareProof(f);
      shots.push({ id: ++shotSeq, data: p.data, preview: p.preview });
    } catch (e) {
      error = e instanceof Error && e.message === "too-big" ? "Una imagen es demasiado grande (máximo 15 MB)." : "No se pudo leer una de las imágenes.";
    }
  }
  return { shots, error };
}

const REFUND_REASONS = [
  "No pudimos completar la entrega",
  "El producto ya no está disponible",
  "Pagaste de más",
  "Pago duplicado",
  "Lo pediste por error",
];

const field = { background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.10)" };

export function ChatPanel({ order, now, onSetStatus, onBack }: {
  order: ChatOrder;
  now: number;
  onSetStatus: SetStatus;
  onBack?: () => void;
}) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [loaded, setLoaded] = useState(false);
  // kind: cómo se entrega (access / xbox / gift / wildrift / pokemongo / multi / uid), lo dice el servidor.
  const [live, setLive] = useState<{ status: string; seenByCustomer: number; online: boolean; offline: boolean; kind: string; note: string | null; refund: OrderRefund | null; club: ClubState | null }>(
    { status: "", seenByCustomer: 0, online: false, offline: false, kind: "", note: null, refund: null, club: null });
  const [after, setAfter] = useState<ChatDeliveryState>({ received: false, review: null, deliveryShot: null });
  const [chat, setChat] = useState<ChatInfo>(CHAT_OPEN);
  const lastRef = useRef(0);
  const sinceRef = useRef("");
  const base = `/api/admin-orders/${order.dbId}/messages`;

  useEffect(() => {
    let alive = true;
    let ctrl: AbortController | null = null;
    let quick = true;
    (async () => {
      let fails = 0;
      while (alive) {
        ctrl = new AbortController();
        const visible = document.visibilityState === "visible";
        const qs = new URLSearchParams({ after: String(lastRef.current), seen: visible ? "1" : "0" });
        if (!quick) { qs.set("wait", "1"); if (sinceRef.current) qs.set("since", sinceRef.current); }
        let data: AdminChatResponse | null = null;
        try {
          const res = await fetch(`${base}?${qs}`, { signal: ctrl.signal, cache: "no-store" });
          if (res.status === 401) { window.location.replace("/admin/login"); return; }
          data = await res.json().catch(() => null);
        } catch { /* sin conexión o cortado a propósito */ }
        if (!alive) return;
        if (data?.success) {
          fails = 0; quick = false;
          if (data.messages.length) {
            setMessages((prev) => mergeMessages(prev, data.messages));
            lastRef.current = Math.max(lastRef.current, lastId(data.messages));
          }
          sinceRef.current = data.order.updatedAt;
          setLive({ status: apiToUi(data.order.status), seenByCustomer: data.seenByCustomer, online: data.customerOnline, offline: false,
            kind: data.kind || "", note: data.order.statusNote ?? null, refund: data.order.refund ?? null, club: data.club ?? null });
          setAfter({ received: data.received, review: data.review, deliveryShot: data.deliveryShot });
          setChat(data.chat ?? CHAT_OPEN);
          setLoaded(true);
        } else if (ctrl.signal.aborted) {
          quick = true;
        } else {
          fails += 1;
          if (fails >= 2) setLive((l) => ({ ...l, offline: true }));
          await sleep(Math.min(20_000, 1500 * fails));
        }
      }
    })();
    const onVisible = () => { if (document.visibilityState === "visible") ctrl?.abort(); };
    document.addEventListener("visibilitychange", onVisible);
    return () => { alive = false; ctrl?.abort(); document.removeEventListener("visibilitychange", onVisible); };
  }, [base]);

  const listRef = useRef<HTMLDivElement>(null);
  useChatScroll(listRef, { count: messages.length, mine: messages.at(-1)?.from === "admin", ready: loaded });

  const status = live.status || order.status;
  const finished = status === "entregado" || status === "cancelado" || status === "reembolsado";
  // Datos del pedido (cliente, datos para la entrega, productos, pago): abiertos en los pedidos en curso
  // en pantallas grandes; en el celular, cerrados (para que se vea el chat) con un resumen de una línea.
  const [showInfo, setShowInfo] = useState(() => ACTIVE.includes(order.status)
    && typeof window !== "undefined" && window.matchMedia("(min-width: 1024px)").matches);
  const fields = deliveryFields(order);
  const perItem = differentAccounts(order.items);
  // Club de Fortnite Global: el cliente elige activarlo con un código (se lo pegas aquí) o con su cuenta.
  const hasClub = !!live.club || order.items.some((i) => i.slug === CLUB_CODE_PRODUCT);
  const club = live.club;
  const clubNote = !hasClub ? null
    : status === "verificar" || status === "pendiente" || status === "rechazado"
      ? { color: "#A5B4FC", text: "🎟️ Club Global: al confirmar el pago, el cliente elige si lo activa él con un código o si te da su cuenta." }
    : status !== "procesando" ? null
    : club?.codeSent && club.choice !== "access"
      ? { color: "#6EE7B7", text: "✅ Código del Club enviado: el cliente lo canjea en kidstoreperu.net. Cuando termines, márcalo Entregado." }
    : club?.choice === "code"
      ? { color: "#FDE68A", text: "🎟️ Eligió activarlo él mismo: envíale el código con «Código del Club» (o pega el mensaje en la caja)." }
    : club?.choice === "access"
      ? { color: "#93C5FD", text: "🔐 Eligió que lo actives tú con su cuenta: espera su acceso (botón seguro)." }
    : club?.option
      ? { color: "rgba(255,255,255,0.7)", text: "⏳ Club Global: el cliente aún no elige (código o su cuenta). Si te lo pide, envíale el código igual." }
      : { color: "#A5B4FC", text: "🎟️ Lleva el Club Global junto a otros productos de su cuenta: se activa con su acceso (o envíale un código si lo pide)." };

  // Prueba de Discord Nitro: se entrega con un link de activación (se pega al marcar Entregado).
  const isLinkOrder = directModes(order.items.map((i) => i.slug ?? "")).includes("key");
  const linkSent = messages.some((m) => !!m.activationLink);
  const linkNote = !isLinkOrder ? null
    : linkSent ? { color: "#6EE7B7", text: "✅ Link de activación enviado: el cliente lo ve con el botón «Activar mi Nitro» y los pasos." }
    : status === "procesando" ? { color: "#FDE68A", text: "🔗 Prueba de Nitro: pega el link de activación en «Marcar entregado» (o solo el link en la caja del chat)." }
    : status === "verificar" || status === "pendiente" ? { color: "#A5B4FC", text: "🔗 Prueba de Nitro: no se entra a su cuenta. Al confirmar el pago le llegan los pasos; el link lo pegas al entregar." }
    : null;

  // ── Envío ──
  const [text, setText] = useState("");
  const [drafts, setDrafts] = useState<Shot[]>([]); // imágenes listas para enviar (pegadas, arrastradas o elegidas)
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const canWrite = status !== "cancelado";
  // En la PC se recuerda que se puede pegar una captura con Ctrl+V; en el celular, texto corto.
  const [wide] = useState(() => typeof window !== "undefined" && window.matchMedia("(min-width: 640px)").matches);

  // ── Atajos: respuestas listas para este pedido (según el paso, el juego y cómo se entrega).
  //    Escribe «/» en la caja para buscarlas; ↑↓ elige, Enter o Tab la pone, Esc cierra. ──
  const replyGroups = useMemo(() => quickReplies(order, status), [order, status]);
  const chips = useMemo(() => replyGroups.slice(0, 2)
    .flatMap((g) => g.replies.map((r) => ({ ...r, color: g.color }))).slice(0, 8), [replyGroups]);
  const [menu, setMenu] = useState<{ q: string; i: number; slash: boolean } | null>(null);
  const menuItems = useMemo(() => {
    if (!menu) return [];
    const k = searchKey(menu.q.trim());
    return replyGroups.flatMap((g) => g.replies
      .filter((r) => !k || searchKey(`${r.label} ${r.text} ${g.title}`).includes(k))
      .map((r) => ({ ...r, group: g })));
  }, [menu, replyGroups]);
  const applyReply = (r: QuickReply, replace: boolean) => {
    setText((t) => (replace || !t.trim() ? r.text : `${t.trimEnd()} ${r.text}`));
    setMenu(null);
    requestAnimationFrame(() => inputRef.current?.focus());
  };
  const onTextChange = (v: string) => {
    setText(v);
    if (v.startsWith("/") && !v.includes("\n")) setMenu({ q: v.slice(1), i: 0, slash: true });
    else if (menu?.slash) setMenu(null);
  };
  const openMenu = () => {
    if (!text.trim()) { setText("/"); setMenu({ q: "", i: 0, slash: true }); }
    else setMenu({ q: "", i: 0, slash: false });
    requestAnimationFrame(() => inputRef.current?.focus());
  };

  const post = useCallback(async (body: Record<string, unknown>) => {
    setSending(true); setError("");
    try {
      const res = await fetch(base, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json?.success) { setError(json?.error || `Error ${res.status}`); return false; }
      return true;
    } catch {
      setError("No se pudo conectar."); return false;
    } finally {
      setSending(false);
    }
  }, [base]);

  async function addDrafts(files: File[]) {
    const { shots, error: e } = await readShots(files, MAX_SHOTS - drafts.length);
    setDrafts((prev) => [...prev, ...shots].slice(0, MAX_SHOTS));
    setError(e);
    inputRef.current?.focus();
  }

  /** Envía las imágenes preparadas (una por una, en orden) y luego el texto. */
  async function send() {
    if (sending) return;
    const t = text.trim();
    if (!t && drafts.length === 0) return;
    for (const d of drafts) {
      if (!(await post({ image: { data: d.data } }))) return; // se quedan las que faltan
      setDrafts((prev) => prev.filter((x) => x.id !== d.id));
    }
    if (t) {
      // Club Global: si pegas el mensaje del código (o solo el código), le llega como código con su botón.
      const code = hasClub ? clubMessageCode(t) : null;
      // Prueba de Nitro: si mandas solo el link, le llega como tarjeta con «Activar mi Nitro» y los pasos.
      const link = !code && isLinkOrder && parseActivationLink(t) === t ? t : null;
      setText("");
      if (!(await post(code ? { clubCode: code } : link ? { activationLink: link } : { text: t }))) setText(t);
      else if (code) markClubSent();
    }
  }

  const markClubSent = () => setLive((l) => (l.club ? { ...l, club: { ...l.club, codeSent: true } } : l));
  const [clubInput, setClubInput] = useState("");
  const clubCode = parseClubCode(clubInput);
  async function sendClubCode() {
    if (!clubCode || busy) return;
    setBusy(true); setSheetError("");
    try {
      const res = await fetch(base, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ clubCode }) });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json?.success) { setSheetError(json?.error || `Error ${res.status}`); return; }
      setSheet(null); setClubInput(""); markClubSent();
    } catch {
      setSheetError("No se pudo conectar.");
    } finally {
      setBusy(false);
    }
  }

  // ── Acciones de estado (en una ventana encima del chat: así nada queda tapado) ──
  const [busy, setBusy] = useState(false);
  const [sheet, setSheet] = useState<null | "deliver" | "refund" | "reject" | "club">(null);
  const [shots, setShots] = useState<Shot[]>([]);
  const [sheetError, setSheetError] = useState("");
  const [reason, setReason] = useState("");
  const [amount, setAmount] = useState("");
  const amountNum = Math.round(Number(amount) * 100) / 100;
  const amountOk = amount.trim() !== "" && Number.isFinite(amountNum) && amountNum > 0 && amountNum <= order.total + 0.005;

  const [linkInput, setLinkInput] = useState("");
  const deliverLink = parseActivationLink(linkInput);
  function openSheet(k: "deliver" | "refund" | "reject" | "club") {
    setSheet(k); setShots([]); setSheetError(""); setReason(""); setLinkInput("");
    setAmount(k === "refund" ? order.total.toFixed(2) : "");
  }
  const closeSheet = () => { if (!busy) setSheet(null); };

  async function addShots(files: File[]) {
    const { shots: add, error: e } = await readShots(files, MAX_SHOTS - shots.length);
    setShots((prev) => [...prev, ...add].slice(0, MAX_SHOTS));
    setSheetError(e);
  }

  async function setStatus(ui: string, opts?: StatusOpts) {
    setBusy(true); setError(""); setSheetError("");
    const r = await onSetStatus(order.dbId, ui, opts);
    setBusy(false);
    if (r === true) {
      setSheet(null); setShots([]); setReason(""); setLinkInput("");
      setLive((l) => ({ ...l, status: ui })); // se ve al instante; el chat trae el resto enseguida
    } else if (sheet) setSheetError(r);
    else setError(r);
  }

  // Aún sin confirmar: si un precio no cuadra se ve arriba, y antes de una compra que no se puede deshacer se pregunta.
  const unpaid = status === "verificar" || status === "pendiente" || status === "rechazado";
  const priceNote = useMemo(() => (unpaid ? priceWarning(order) : null), [unpaid, order]);
  function confirmPayment() {
    const ask = confirmPaymentQuestion(order, `${order.currency === "USD" ? "$" : "S/ "}${order.total.toFixed(2)}`);
    if (!ask || window.confirm(ask)) void setStatus("procesando");
  }

  // Imágenes pegadas (Ctrl+V) o arrastradas: van a la ventana abierta (entrega o reembolso) o, si no, al mensaje.
  function routeFiles(files: File[]) {
    if (sheet === "deliver" || sheet === "refund") { if (!busy) addShots(files); }
    else if (!sheet && canWrite) addDrafts(files);
  }
  const onPasted = useEffectEvent((files: File[]) => routeFiles(files));
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const files = imageFiles(e.clipboardData);
      if (!files.length) return;
      e.preventDefault();
      onPasted(files);
    };
    window.addEventListener("paste", onPaste);
    return () => window.removeEventListener("paste", onPaste);
  }, []);
  // Arrastrar imágenes desde el escritorio o el explorador de archivos.
  const [dragging, setDragging] = useState(false);
  const dropProps = {
    onDragOver: (e: React.DragEvent) => {
      if (![...e.dataTransfer.types].includes("Files")) return;
      e.preventDefault();
      if (!dragging) setDragging(true);
    },
    onDragLeave: (e: React.DragEvent) => {
      if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setDragging(false);
    },
    onDrop: (e: React.DragEvent) => {
      setDragging(false);
      const files = imageFiles(e.dataTransfer);
      if (!files.length) return;
      e.preventDefault();
      routeFiles(files);
    },
  };
  // Esc cierra la ventana abierta.
  const onEscape = useEffectEvent(() => closeSheet());
  useEffect(() => {
    if (!sheet) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onEscape(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [sheet]);

  // Reabrir / cerrar el chat de un pedido entregado o reembolsado.
  async function setChatState(state: "open" | "closed") {
    setBusy(true); setError("");
    try {
      const res = await fetch(`/api/admin-orders/${order.dbId}/chat`, {
        method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ state }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json?.success) setError(json?.error || `Error ${res.status}`);
      else setChat((c) => ({ ...c, state, closed: state === "closed" ? "admin" : null, problem: state === "open" ? c.problem : false }));
    } catch {
      setError("No se pudo conectar.");
    } finally {
      setBusy(false);
    }
  }

  const lastMine = [...messages].reverse().find((m) => m.from === "admin");
  const btn = "flex-shrink-0 flex items-center gap-1.5 px-3 py-2 rounded-xl text-[12px] font-bold whitespace-nowrap transition-all hover:brightness-110 disabled:opacity-50";
  const green = { background: "linear-gradient(135deg,#22C55E,#16A34A)", color: "#fff" };
  const redSoft = { background: "rgba(248,113,113,0.10)", border: "1px solid rgba(248,113,113,0.3)", color: "#F87171" };
  const pinkSoft = { background: "rgba(244,114,182,0.10)", border: "1px solid rgba(244,114,182,0.3)", color: "#F9A8D4" };
  const n = shots.length;
  const sym = order.currency === "USD" ? "$" : "S/";

  return (
    <div className="@container/chat relative flex-1 min-w-0 flex flex-col rounded-2xl overflow-hidden" {...dropProps}
      style={{ background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.06)" }}>
      {/* Cabecera: nombre fijo arriba; debajo, los datos y avisos en una zona que se desplaza sola si no hay
          espacio. Así los botones de acción, los mensajes y la caja de escribir siempre se ven. */}
      <div className="flex-shrink-0 px-3 sm:px-4 pt-2.5 pb-2">
        <div className="flex items-center gap-2.5">
          {onBack && (
            <button onClick={onBack} className="lg:hidden -ml-1 w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0"
              style={{ color: "rgba(255,255,255,0.7)", background: "rgba(255,255,255,0.05)" }} aria-label="Volver a la lista de chats"><ArrowLeft size={17} /></button>
          )}
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 min-w-0">
              <span className="text-[14px] font-black text-white truncate">{order.customerName || "Cliente"}</span>
              <span className="flex-shrink-0 w-2 h-2 rounded-full" title={live.online ? "En la página de su pedido" : "Fuera de la página"}
                style={{ background: live.offline ? "#F59E0B" : live.online ? "#22C55E" : "rgba(255,255,255,0.25)" }} />
              <span className="hidden sm:inline text-[11px] flex-shrink-0" style={{ color: live.online ? "#22C55E" : "rgba(255,255,255,0.45)" }}>
                {live.offline ? "Reconectando…" : live.online ? "En la página" : "Fuera de la página"}
              </span>
            </div>
            <p className="text-[11px] truncate" style={{ color: "rgba(255,255,255,0.7)" }}>
              #{order.id} · {money(order.total, order.currency)} · {paymentLabel(order.paymentMethod)} · {order.items.map((i) => `${i.name}${i.quantity > 1 ? ` ×${i.quantity}` : ""}`).join(", ")}
            </p>
          </div>
          <span className="flex flex-col sm:flex-row items-end sm:items-center gap-1 sm:gap-1.5 flex-shrink-0">
            <RegionTags items={order.items} />
            <Pill status={status} />
          </span>
        </div>
      </div>
      <div className="flex-1 min-h-0 flex">
        <div className="flex-1 min-w-0 flex flex-col">
          <div className="min-h-0 flex-shrink overflow-y-auto overscroll-contain px-3 sm:px-4 pb-2 space-y-2">
            {order.items.some((i) => fnRegion(i.slug) === "ua") && (
              <p className="text-[11px] sm:text-[12px] font-bold leading-snug" style={{ color: "#FDE68A" }}>
                ⚠️ Región Ucrania: se compra en grivnas (UAH) desde la PC, en su cuenta con región Ucrania.
                {order.items.some((i) => fnRegion(i.slug) === "global") && " Ojo: este pedido también lleva productos de Región Global, mira la etiqueta de cada uno."}
              </p>
            )}
            {perItem && (
              <p className="text-[11px] sm:text-[12px] font-bold leading-snug" style={{ color: "#FDE68A" }}>
                ⚠️ Productos para cuentas distintas: mira los datos de cada uno en «Datos del pedido».
              </p>
            )}
            {clubNote && (
              <p className="text-[11px] sm:text-[12px] font-bold leading-snug" style={{ color: clubNote.color }}>{clubNote.text}</p>
            )}
            {linkNote && (
              <p className="text-[11px] sm:text-[12px] font-bold leading-snug" style={{ color: linkNote.color }}>{linkNote.text}</p>
            )}
            {priceNote && (
              <p className="text-[11px] sm:text-[12px] font-bold leading-snug" style={{ color: "#FCA5A5" }}>
                ⚠ Revisa el precio antes de confirmar: {priceNote}
              </p>
            )}
            <AutoBox order={order} status={status} now={now} />
            {/* Todos los datos del pedido: cliente, datos para la entrega, productos y pago */}
            <button type="button" onClick={() => setShowInfo((v) => !v)} aria-expanded={showInfo}
              className="@min-[680px]/chat:hidden w-full flex items-center gap-2 px-3 py-1.5 rounded-xl text-left text-[12px] font-bold transition-all hover:brightness-110"
              style={{ background: "rgba(124,104,214,0.10)", border: "1px solid rgba(124,104,214,0.25)", color: "#C4B5FD" }}>
              <ClipboardList size={14} className="flex-shrink-0" />
              <span className="flex-shrink-0">Datos del pedido</span>
              {!showInfo && fields.length > 0 && (
                <span className="min-w-0 truncate font-semibold" style={{ color: "rgba(255,255,255,0.75)" }}>
                  · {fields.map((f) => f.value).join(" · ")}
                </span>
              )}
              <ChevronDown size={14} className={`ml-auto flex-shrink-0 transition-transform ${showInfo ? "rotate-180" : ""}`} />
            </button>
            {showInfo && <OrderInfo order={order} className="@min-[680px]/chat:hidden lg:max-h-[34vh]" />}
            {status === "reembolsado" && (
              <p className="text-[12px] font-semibold px-2.5 py-1.5 rounded-lg" style={{ background: "rgba(244,114,182,0.08)", color: "#F9A8D4" }}>
                💸 Reembolsado{live.refund ? ` ${refundMoney(live.refund)}` : ""}{live.refund?.at ? ` el ${limaDateTime(live.refund.at)}` : ""}
                {live.note ? <span className="font-normal" style={{ color: "rgba(255,255,255,0.7)" }}> · Motivo: {live.note}</span> : null}
              </p>
            )}

            {(status === "entregado" || status === "reembolsado") && (
              <div className="flex items-center gap-2 flex-wrap text-[11px]">
                {chat.problem ? (
                  <span className="font-bold px-2 py-1 rounded-lg" style={{ color: "#FBBF24", background: "rgba(251,191,36,0.10)" }}>
                    ⚠️ El cliente reportó un problema · el chat sigue abierto
                  </span>
                ) : chat.closed ? (
                  <span style={{ color: "rgba(255,255,255,0.55)" }}>
                    🔒 Chat cerrado para el cliente ({chat.closed === "received" ? "confirmó que lo recibió"
                      : chat.closed === "timeout" ? `pasaron 48 h desde ${status === "reembolsado" ? "el reembolso" : "la entrega"}` : "lo cerraste tú"})
                  </span>
                ) : (
                  <span style={{ color: "rgba(255,255,255,0.55)" }}>
                    💬 Chat abierto{chat.state === "open" ? " (lo reabriste)"
                      : status === "reembolsado" ? " · se cierra solo a las 48 h del reembolso" : " · se cierra cuando confirme que lo recibió o a las 48 h"}
                  </span>
                )}
                <button disabled={busy} onClick={() => setChatState(chat.closed ? "open" : "closed")}
                  className="ml-auto px-2.5 py-1 rounded-lg font-semibold disabled:opacity-50"
                  style={{ border: "1px solid rgba(255,255,255,0.12)", color: "rgba(255,255,255,0.75)" }}>
                  {chat.closed ? "Reabrir chat" : chat.problem ? "Resuelto: cerrar chat" : "Cerrar chat"}
                </button>
              </div>
            )}
            {status === "entregado" && (
              <p className="text-[11px] flex items-center gap-1.5 flex-wrap" style={{ color: "rgba(255,255,255,0.55)" }}>
                {after.review ? (
                  <>⭐ Reseña: <strong style={{ color: "#F59E0B" }}>{"★".repeat(after.review.rating)}{"☆".repeat(5 - after.review.rating)}</strong>
                    {after.review.comment ? <span className="italic truncate max-w-[260px]">“{after.review.comment}”</span> : null}
                    <span style={{ color: "rgba(255,255,255,0.7)" }}>
                      · {after.review.status === "approved" ? "publicada" : after.review.status === "hidden" ? "oculta" : after.review.status === "pending" ? "retenida: revísala en Reseñas" : "privada (no aceptó publicarla)"}
                    </span></>
                ) : after.received ? "📦 El cliente confirmó que lo recibió · aún sin reseña"
                  : chat.closed ? "El cliente no confirmó la recepción · sin reseña" : "⏳ Esperando que el cliente confirme que lo recibió"}
              </p>
            )}
          </div>
          <div className="flex-shrink-0 px-3 sm:px-4 pt-1 pb-2.5 space-y-2" style={{ borderBottom: "1px solid rgba(255,255,255,0.06)" }}>
            {/* Acciones: una fila (en el celular se desliza de lado si no cabe) */}
            <div className="flex items-center gap-2 overflow-x-auto @min-[680px]/chat:flex-wrap @min-[680px]/chat:overflow-visible pb-1.5 @min-[680px]/chat:pb-0.5 -mx-1 px-1">
              {(status === "verificar" || status === "pendiente" || status === "rechazado") && (
                <button disabled={busy} onClick={confirmPayment} className={btn} style={green}>
                  {busy && !sheet ? <Loader2 size={14} className="animate-spin" /> : <ShieldCheck size={14} />} Confirmar pago
                </button>
              )}
              {status === "procesando" && (
                <button disabled={busy} onClick={() => openSheet("deliver")} className={btn} style={green}>
                  <PackageCheck size={14} /> Marcar entregado
                </button>
              )}
              {hasClub && (status === "procesando" || status === "entregado") && (
                <button disabled={busy} onClick={() => openSheet("club")} className={btn} title="Enviar el código para canjearlo en kidstoreperu.net"
                  style={club?.choice === "code" && !club.codeSent && status === "procesando"
                    ? { background: "linear-gradient(135deg,#34D399,#059669)", color: "#04261a" }
                    : { background: "rgba(52,211,153,0.10)", border: "1px solid rgba(52,211,153,0.3)", color: "#6EE7B7" }}>
                  <Ticket size={14} /> Código del Club
                </button>
              )}
              {(status === "verificar" || status === "procesando" || status === "pendiente") && (
                <button disabled={busy} onClick={() => openSheet("reject")} className={btn} style={redSoft}>
                  <XCircle size={14} /> Rechazar
                </button>
              )}
              {status !== "reembolsado" && status !== "pendiente" && (
                <button disabled={busy} onClick={() => openSheet("refund")} className={btn} style={pinkSoft}>
                  <Undo2 size={14} /> Reembolsar
                </button>
              )}
              {finished && (
                <span className="flex-shrink-0 text-[11px] flex items-center gap-1.5 whitespace-nowrap" style={{ color: "rgba(255,255,255,0.6)" }}>
                  <Check size={12} /> Terminado<span className="hidden sm:inline"> · el acceso a la cuenta (si lo hubo) ya se borró</span>
                </span>
              )}
            </div>

            {error && !sheet && <p role="alert" className="text-[12px]" style={{ color: "#F87171" }}>⚠ {error}</p>}
          </div>

          {/* Mensajes */}
          <div ref={listRef} className="flex-1 min-h-[140px] overflow-y-auto px-3 sm:px-4 py-4 space-y-2.5" style={{ background: "rgba(0,0,0,0.18)" }}>
            {!loaded && <div className="h-full flex items-center justify-center"><Loader2 size={20} className="animate-spin" style={{ color: "rgba(255,255,255,0.6)" }} /></div>}
            {loaded && messages.length === 0 && <p className="h-full flex items-center justify-center text-[12px] text-center" style={{ color: "rgba(255,255,255,0.6)" }}>Aún no hay mensajes en este pedido.</p>}
            {messages.map((m) => (
              <AdminBubble key={m.id} m={m} dbId={order.dbId}
                seen={m.id === lastMine?.id && live.seenByCustomer >= m.id} />
            ))}
          </div>

          {/* Respuestas rápidas + composer */}
          {canWrite && (
            <div className="relative flex-shrink-0 px-3 pt-2 pb-3 space-y-2" style={{ borderTop: "1px solid rgba(255,255,255,0.06)" }}>
              {/* Atajos: buscador (con «/» o el botón) */}
              {menu && (
                <div className="absolute left-3 right-3 bottom-full mb-2 z-20 rounded-xl overflow-hidden flex flex-col max-h-[min(380px,60vh)]"
                  style={{ background: "#1d1e2b", border: "1px solid rgba(255,255,255,0.12)", boxShadow: "0 -10px 40px rgba(0,0,0,0.5)" }}
                  onMouseDown={(e) => e.preventDefault()}>
                  <div className="flex-shrink-0 px-3 py-2 flex items-center gap-2 text-[11px]"
                    style={{ borderBottom: "1px solid rgba(255,255,255,0.07)", color: "rgba(255,255,255,0.55)" }}>
                    <Zap size={13} style={{ color: "#FBBF24" }} />
                    <span className="font-bold text-white">Atajos</span>
                    <span className="truncate">{menu.slash ? (menu.q.trim() ? `· «${menu.q.trim()}»` : "· escribe para buscar") : "· toca uno para añadirlo"}</span>
                    <span className="ml-auto hidden sm:inline whitespace-nowrap">↑↓ elegir · Enter usar · Esc cerrar</span>
                    <button type="button" onClick={() => { setMenu(null); if (menu.slash) setText(""); }} aria-label="Cerrar atajos"
                      className="sm:hidden ml-auto w-6 h-6 flex items-center justify-center rounded-md" style={{ color: "rgba(255,255,255,0.7)" }}><X size={14} /></button>
                  </div>
                  <div className="overflow-y-auto overscroll-contain py-1" role="listbox" aria-label="Atajos">
                    {menuItems.length === 0 && (
                      <p className="px-3 py-3 text-[12px]" style={{ color: "rgba(255,255,255,0.6)" }}>No hay atajos con «{menu.q.trim()}». Borra la «/» para escribir normal.</p>
                    )}
                    {menuItems.map((r, idx) => {
                      const first = idx === 0 || menuItems[idx - 1].group.id !== r.group.id;
                      const active = idx === Math.min(menu.i, menuItems.length - 1);
                      return (
                        <Fragment key={r.id}>
                          {first && (
                            <p className="px-3 pt-2 pb-1 text-[10px] font-bold uppercase tracking-[0.1em]" style={{ color: r.group.color }}>{r.group.title}</p>
                          )}
                          <button type="button" role="option" aria-selected={active} onClick={() => applyReply(r, menu.slash)}
                            onMouseEnter={() => setMenu((m) => (m && m.i !== idx ? { ...m, i: idx } : m))}
                            ref={active ? (el) => { el?.scrollIntoView({ block: "nearest" }); } : undefined}
                            className="w-full text-left px-3 py-1.5 flex flex-col gap-0.5"
                            style={{ background: active ? "rgba(124,104,214,0.2)" : "transparent" }}>
                            <span className="text-[12px] font-bold text-white">{r.label}</span>
                            <span className="text-[11px] leading-snug line-clamp-2 whitespace-pre-line" style={{ color: "rgba(255,255,255,0.6)" }}>{r.text}</span>
                          </button>
                        </Fragment>
                      );
                    })}
                  </div>
                </div>
              )}
              <div className="flex items-center gap-1.5 overflow-x-auto pb-1.5">
                <button type="button" onClick={openMenu} title="Todos los atajos de este pedido (también escribiendo «/» en la caja)"
                  className="flex-shrink-0 inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-1 rounded-lg whitespace-nowrap"
                  style={{ background: "rgba(251,191,36,0.12)", border: "1px solid rgba(251,191,36,0.32)", color: "#FCD34D" }}>
                  <Zap size={12} /> Atajos
                  <kbd className="hidden sm:inline ml-0.5 px-1 rounded text-[10px] font-mono" style={{ background: "rgba(0,0,0,0.3)" }}>/</kbd>
                </button>
                {chips.map((r) => (
                  <button key={r.id} type="button" onClick={() => applyReply(r, false)} title={r.text}
                    className="flex-shrink-0 text-[11px] px-2.5 py-1 rounded-lg whitespace-nowrap transition-all hover:brightness-125"
                    style={{ background: "rgba(255,255,255,0.04)", border: `1px solid ${r.color}38`, color: "rgba(255,255,255,0.75)" }}>
                    {r.label}
                  </button>
                ))}
              </div>
              {drafts.length > 0 && (
                <div className="flex items-center gap-2 overflow-x-auto pb-0.5">
                  {drafts.map((d, i) => (
                    <div key={d.id} className="relative flex-shrink-0 w-16 h-16 rounded-lg overflow-hidden" style={{ border: "1px solid rgba(255,255,255,0.15)" }}>
                      {/* eslint-disable-next-line @next/next/no-img-element -- vista previa local (data URL) */}
                      <img src={d.preview} alt={`Imagen ${i + 1} por enviar`} className="w-full h-full object-cover" />
                      <button onClick={() => setDrafts((p) => p.filter((x) => x.id !== d.id))} disabled={sending} aria-label={`Quitar imagen ${i + 1}`}
                        className="absolute top-0.5 right-0.5 w-5 h-5 rounded-full flex items-center justify-center" style={{ background: "rgba(0,0,0,0.75)", color: "#fff" }}>
                        <X size={11} />
                      </button>
                    </div>
                  ))}
                  <span className="text-[11px] flex-shrink-0" style={{ color: "rgba(255,255,255,0.6)" }}>
                    {drafts.length === 1 ? "1 imagen lista" : `${drafts.length} imágenes listas`} · pulsa Enviar
                  </span>
                </div>
              )}
              {error && sheet && <p className="text-[11px]" style={{ color: "#F87171" }}>{error}</p>}
              <div className="flex items-end gap-2">
                <button onClick={() => fileRef.current?.click()} title="Adjuntar imágenes (también puedes pegarlas con Ctrl+V o arrastrarlas)"
                  aria-label="Adjuntar imágenes" disabled={drafts.length >= MAX_SHOTS}
                  className="w-10 h-10 flex-shrink-0 rounded-xl flex items-center justify-center disabled:opacity-40"
                  style={{ background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.08)", color: "rgba(255,255,255,0.7)" }}>
                  <ImagePlus size={17} />
                </button>
                <input ref={fileRef} type="file" accept="image/*" multiple className="hidden"
                  onChange={(e) => { const fs = [...(e.target.files ?? [])]; e.target.value = ""; if (fs.length) addDrafts(fs); }} />
                <textarea ref={inputRef} value={text} rows={1} maxLength={CHAT_MAX_TEXT} onChange={(e) => onTextChange(e.target.value)}
                  onBlur={() => setMenu(null)}
                  onKeyDown={(e) => {
                    if (menu && menuItems.length && !e.nativeEvent.isComposing) {
                      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
                        e.preventDefault();
                        const d = e.key === "ArrowDown" ? 1 : -1;
                        setMenu((m) => m && { ...m, i: (Math.min(m.i, menuItems.length - 1) + d + menuItems.length) % menuItems.length });
                        return;
                      }
                      if ((e.key === "Enter" && !e.shiftKey) || e.key === "Tab") {
                        e.preventDefault();
                        applyReply(menuItems[Math.min(menu.i, menuItems.length - 1)], menu.slash);
                        return;
                      }
                    }
                    if (menu && e.key === "Escape") { e.preventDefault(); e.stopPropagation(); setMenu(null); return; }
                    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); send(); }
                  }}
                  placeholder={chat.closed && finished ? (wide ? "Chat cerrado: el cliente lo lee, pero no puede responder (reábrelo si necesitas respuesta)" : "Chat cerrado para el cliente")
                    : wide ? "Escribe… («/» atajos · Ctrl+V imagen)" : "Escribe o toca ⚡ Atajos…"}
                  aria-label="Mensaje para el cliente"
                  // 16px en el celular: con menos, el iPhone hace zoom al escribir.
                  className="flex-1 min-w-0 resize-none rounded-xl px-3 py-2.5 text-base sm:text-[13px] outline-none text-white placeholder:text-white/30 max-h-32"
                  style={{ ...field, fieldSizing: "content" } as React.CSSProperties} />
                <button onClick={send} disabled={(!text.trim() && drafts.length === 0) || sending} title="Enviar" aria-label="Enviar"
                  className="w-10 h-10 flex-shrink-0 rounded-xl flex items-center justify-center disabled:opacity-40"
                  style={{ background: "var(--primary)", color: "var(--on-primary)" }}>
                  {sending ? <Loader2 size={16} className="animate-spin" /> : <SendHorizontal size={17} />}
                </button>
              </div>
            </div>
          )}

        </div>

        {/* Pantallas anchas: los datos del pedido siempre visibles a la derecha, sin quitarle alto al chat. */}
        <aside className="hidden @min-[680px]/chat:block w-[270px] @min-[800px]/chat:w-[300px] @min-[1000px]/chat:w-[360px] flex-shrink-0 min-h-0 overflow-y-auto overscroll-contain px-3 pb-3"
          aria-label="Datos del pedido" style={{ borderLeft: "1px solid rgba(255,255,255,0.06)" }}>
          <p className="sticky top-0 z-10 flex items-center gap-2 pt-1 pb-2 text-[12px] font-bold"
            style={{ color: "#C4B5FD", background: "#1a1b25" }}>
            <ClipboardList size={14} /> Datos del pedido
          </p>
          <OrderInfo order={order} />
        </aside>
      </div>

      {/* Arrastrando imágenes encima */}
      {dragging && (
        <div className="absolute inset-0 z-30 flex items-center justify-center pointer-events-none"
          style={{ background: "rgba(10,10,20,0.75)", border: "2px dashed rgba(124,104,214,0.8)", borderRadius: 16 }}>
          <p className="text-[14px] font-bold text-white flex items-center gap-2"><ImagePlus size={18} />
            {sheet === "deliver" ? "Suelta las capturas de la entrega" : sheet === "refund" ? "Suelta la captura del reembolso" : "Suelta las imágenes para enviarlas"}
          </p>
        </div>
      )}

      {/* ── Ventanas de acción ── */}
      {sheet === "deliver" && (
        <Sheet title={`Entregar pedido #${order.id}`} onClose={closeSheet} busy={busy}>
          <p className="text-[12px] leading-relaxed" style={{ color: "rgba(255,255,255,0.7)" }}>
            {isLinkOrder ? <>Pega el <b className="text-white">link de activación</b> del Nitro. Las capturas son opcionales; si subes alguna, que no se vean correos ni datos de su cuenta.</>
              : <>Sube las capturas de la entrega (saldo de pavos, recarga hecha…). El cliente las verá en el chat y la primera puede ir en su
                reseña pública: <b className="text-white">que no se vean correos ni datos de su cuenta</b>.</>}
          </p>
          {isLinkOrder && (
            <div className="space-y-1.5 rounded-xl p-3" style={{ background: "rgba(251,191,36,0.07)", border: "1px solid rgba(251,191,36,0.3)" }}>
              <label htmlFor="deliver-link" className="block text-[12px] font-bold" style={{ color: "#FDE68A" }}>
                🔗 Link de activación del Nitro {linkSent ? <span className="font-semibold opacity-80">(ya lo enviaste en el chat: opcional)</span> : null}
              </label>
              <input id="deliver-link" type="url" inputMode="url" autoComplete="off" spellCheck={false} disabled={busy}
                value={linkInput} onChange={(e) => { setLinkInput(e.target.value); setSheetError(""); }}
                placeholder="Pega aquí el link (https://…)" maxLength={600}
                className="w-full rounded-lg px-3 py-2 text-[13px] font-mono outline-none text-white placeholder:text-white/40"
                style={{ background: "rgba(0,0,0,0.3)", border: `1px solid ${linkInput.trim() && !deliverLink ? "#F87171" : "rgba(255,255,255,0.15)"}` }} />
              {linkInput.trim() && !deliverLink
                ? <p className="text-[11px]" style={{ color: "#F87171" }}>Ese link no es válido: pega el enlace completo (empieza con https://).</p>
                : <p className="text-[11px]" style={{ color: "rgba(255,255,255,0.6)" }}>Al cliente le llega con el botón <b className="text-white">«Activar mi Nitro»</b> y los pasos (inicia sesión y agrega un método de pago activo: Discord cobra 0.99 US$ y los reembolsa de inmediato). El link vale 24 horas.</p>}
            </div>
          )}
          <ShotPicker shots={shots} onAdd={addShots} disabled={busy} wide={wide} tone="#4ADE80" mainLabel="En la reseña"
            onRemove={(id) => setShots((p) => p.filter((s) => s.id !== id))} hint={wide ? "Subir capturas (o pégalas con Ctrl+V)" : "Subir capturas"} />
          {sheetError && <p role="alert" className="text-[12px]" style={{ color: "#F87171" }}>⚠ {sheetError}</p>}
          <div className="flex flex-wrap items-center gap-2 pt-1">
            <button disabled={busy || (isLinkOrder && (linkInput.trim() ? !deliverLink : !linkSent))}
              title={isLinkOrder && !linkSent && !deliverLink ? "Pega el link de activación" : undefined}
              onClick={() => setStatus("entregado", { images: shots.map((s) => ({ data: s.data })), link: deliverLink ?? undefined })}
              className={`${btn} px-4 py-2.5 text-[13px]`} style={green}>
              {busy ? <Loader2 size={15} className="animate-spin" /> : <PackageCheck size={15} />}
              {busy ? (n ? `Subiendo ${n === 1 ? "la captura" : `${n} capturas`}…` : "Entregando…")
                : deliverLink ? (n ? `Entregar con el link y ${n === 1 ? "1 captura" : `${n} capturas`}` : "Entregar con el link")
                : isLinkOrder && !linkSent ? "Pega el link para entregar"
                : n ? `Entregar con ${n === 1 ? "1 captura" : `${n} capturas`}` : "Entregar sin captura"}
            </button>
            <button disabled={busy} onClick={closeSheet} className="px-3 py-2 text-[12px] font-semibold disabled:opacity-50" style={{ color: "rgba(255,255,255,0.6)" }}>Cancelar</button>
          </div>
        </Sheet>
      )}

      {sheet === "refund" && (
        <Sheet title={`Reembolsar pedido #${order.id}`} onClose={closeSheet} busy={busy}>
          <p className="text-[12px] leading-relaxed" style={{ color: "rgba(255,255,255,0.7)" }}>
            Primero devuélvele el dinero desde tu app (Yape, Plin, banco…) y luego sube aquí la captura. El cliente verá en el chat el
            monto y la captura, y le llega un correo. El pedido queda como <b className="text-white">Reembolsado</b>.
          </p>
          <div>
            <label htmlFor={`refund-${order.dbId}`} className="text-[12px] font-semibold text-white">¿Cuánto le devolviste?</label>
            <div className="mt-1 flex items-center gap-2 flex-wrap">
              <span className="text-[14px] font-bold" style={{ color: "rgba(255,255,255,0.7)" }}>{sym}</span>
              <input id={`refund-${order.dbId}`} inputMode="decimal" value={amount} disabled={busy}
                onChange={(e) => setAmount(e.target.value.replace(",", ".").replace(/[^\d.]/g, ""))}
                className="w-28 px-3 py-2 rounded-xl text-base sm:text-[14px] font-bold text-white outline-none" style={field} />
              <span className="text-[11px]" style={{ color: "rgba(255,255,255,0.6)" }}>
                de {money(order.total, order.currency)}{amountOk && amountNum < order.total - 0.005 ? " · reembolso parcial" : amountOk ? " · todo el pedido" : ""}
              </span>
              {amountOk && amountNum < order.total - 0.005 && (
                <button type="button" onClick={() => setAmount(order.total.toFixed(2))} className="text-[11px] underline underline-offset-2" style={{ color: "#F9A8D4" }}>Poner el total</button>
              )}
            </div>
            {amount.trim() !== "" && !amountOk && (
              <p className="mt-1 text-[11px]" style={{ color: "#F87171" }}>Escribe un monto mayor que 0 y que no pase el total del pedido.</p>
            )}
          </div>
          <div className="space-y-1.5">
            <p className="text-[12px] font-semibold text-white">Motivo <span className="font-normal" style={{ color: "rgba(255,255,255,0.6)" }}>(opcional · el cliente lo verá)</span></p>
            <div className="flex flex-wrap gap-1.5">
              {REFUND_REASONS.map((r) => (
                <button key={r} type="button" onClick={() => setReason(reason === r ? "" : r)} disabled={busy} className="text-[11px] px-2.5 py-1 rounded-lg"
                  style={{ background: reason === r ? "rgba(244,114,182,0.14)" : "rgba(255,255,255,0.04)",
                    border: `1px solid ${reason === r ? "rgba(244,114,182,0.4)" : "rgba(255,255,255,0.08)"}`,
                    color: reason === r ? "#F9A8D4" : "rgba(255,255,255,0.6)" }}>{r}</button>
              ))}
            </div>
            <input value={reason} onChange={(e) => setReason(e.target.value)} maxLength={300} disabled={busy} placeholder="O escribe el motivo…"
              className="w-full px-3 py-2 rounded-xl text-base sm:text-[13px] outline-none text-white placeholder:text-white/30" style={field} />
          </div>
          <div className="space-y-1.5">
            <p className="text-[12px] font-semibold text-white">Captura del reembolso <span className="font-normal" style={{ color: "#F9A8D4" }}>(obligatoria)</span></p>
            <ShotPicker shots={shots} onAdd={addShots} disabled={busy} wide={wide} tone="#F9A8D4"
              onRemove={(id) => setShots((p) => p.filter((s) => s.id !== id))} hint={wide ? "Subir la captura (o pégala con Ctrl+V)" : "Subir la captura"} />
          </div>
          {sheetError && <p role="alert" className="text-[12px]" style={{ color: "#F87171" }}>⚠ {sheetError}</p>}
          <div className="flex flex-wrap items-center gap-2 pt-1">
            <button disabled={busy || !n || !amountOk}
              onClick={() => setStatus("reembolsado", { note: reason.trim() || undefined, images: shots.map((s) => ({ data: s.data })), amount: amountNum })}
              className={`${btn} px-4 py-2.5 text-[13px]`} style={{ background: "linear-gradient(135deg,#EC4899,#BE185D)", color: "#fff" }}>
              {busy ? <Loader2 size={15} className="animate-spin" /> : <Undo2 size={15} />}
              {busy ? "Guardando el reembolso…" : amountOk ? `Confirmar reembolso de ${sym} ${amountNum.toFixed(2)}` : "Confirmar reembolso"}
            </button>
            <button disabled={busy} onClick={closeSheet} className="px-3 py-2 text-[12px] font-semibold disabled:opacity-50" style={{ color: "rgba(255,255,255,0.6)" }}>Cancelar</button>
          </div>
          {!n && <p className="text-[11px]" style={{ color: "rgba(255,255,255,0.55)" }}>Sube la captura para poder confirmar.</p>}
        </Sheet>
      )}

      {sheet === "club" && (
        <Sheet title={`Código del Club · pedido #${order.id}`} onClose={closeSheet} busy={busy}>
          <p className="text-[12px] leading-relaxed" style={{ color: "rgba(255,255,255,0.7)" }}>
            Pega el código de kidstoreperu.net: <b className="text-white">solo el código, el enlace o el mensaje completo</b>. Al cliente le llega
            en el chat con botones para copiarlo y canjearlo, y un aviso al celular o al correo.
          </p>
          <input value={clubInput} onChange={(e) => { setClubInput(e.target.value); setSheetError(""); }} disabled={busy} autoFocus
            onKeyDown={(e) => { if (e.key === "Enter" && clubCode) { e.preventDefault(); sendClubCode(); } }}
            placeholder="KS-XXXX-XXXX-XXXX" aria-label="Código del Club" spellCheck={false} autoComplete="off"
            className="w-full px-3 py-2.5 rounded-xl text-base sm:text-[15px] font-mono font-bold tracking-wider text-white outline-none placeholder:text-white/30" style={field} />
          {clubInput.trim() !== "" && !clubCode && (
            <p className="text-[11px]" style={{ color: "#F87171" }}>No encuentro un código ahí. Debe verse así: KS-XXXX-XXXX-XXXX.</p>
          )}
          {clubCode && (
            <div className="rounded-xl px-3 py-2.5" style={{ background: "rgba(0,0,0,0.25)", border: "1px solid rgba(255,255,255,0.08)" }}>
              <p className="text-[10px] uppercase tracking-wider font-bold mb-1" style={{ color: "rgba(255,255,255,0.5)" }}>El cliente recibe</p>
              <p className="text-[12px] whitespace-pre-wrap [overflow-wrap:anywhere]" style={{ color: "rgba(255,255,255,0.85)" }}>{clubCodeText(clubCode)}</p>
            </div>
          )}
          {club?.codeSent && (
            <p className="text-[11px]" style={{ color: "#FDE68A" }}>⚠️ Ya le enviaste un código en este pedido: manda otro solo si el anterior no funcionó.</p>
          )}
          {sheetError && <p role="alert" className="text-[12px]" style={{ color: "#F87171" }}>⚠ {sheetError}</p>}
          <div className="flex flex-wrap items-center gap-2 pt-1">
            <button disabled={busy || !clubCode} onClick={sendClubCode}
              className={`${btn} px-4 py-2.5 text-[13px]`} style={{ background: "linear-gradient(135deg,#34D399,#059669)", color: "#04261a" }}>
              {busy ? <Loader2 size={15} className="animate-spin" /> : <Ticket size={15} />} {busy ? "Enviando…" : "Enviar código al cliente"}
            </button>
            <button disabled={busy} onClick={closeSheet} className="px-3 py-2 text-[12px] font-semibold disabled:opacity-50" style={{ color: "rgba(255,255,255,0.6)" }}>Cancelar</button>
          </div>
          <p className="text-[11px]" style={{ color: "rgba(255,255,255,0.55)" }}>
            Después márcalo <b className="text-white">Entregado</b> (la captura es opcional): el cliente recibe el aviso para canjearlo.
          </p>
        </Sheet>
      )}

      {sheet === "reject" && (
        <Sheet title={`Rechazar el pago del pedido #${order.id}`} onClose={closeSheet} busy={busy}>
          <p className="text-[12px] font-semibold text-white">¿Por qué lo rechazas? <span className="font-normal" style={{ color: "rgba(255,255,255,0.6)" }}>(el cliente lo verá)</span></p>
          <div className="flex flex-wrap gap-1.5">
            {REJECT_REASONS.map((r) => (
              <button key={r} type="button" onClick={() => setReason(r)} disabled={busy} className="text-[11px] px-2.5 py-1 rounded-lg"
                style={{ background: reason === r ? "rgba(248,113,113,0.12)" : "rgba(255,255,255,0.04)",
                  border: `1px solid ${reason === r ? "rgba(248,113,113,0.35)" : "rgba(255,255,255,0.08)"}`,
                  color: reason === r ? "#F87171" : "rgba(255,255,255,0.6)" }}>{r}</button>
            ))}
          </div>
          <input value={reason} onChange={(e) => setReason(e.target.value)} maxLength={300} disabled={busy} placeholder="O escribe el motivo…"
            className="w-full px-3 py-2 rounded-xl text-base sm:text-[13px] outline-none text-white placeholder:text-white/30" style={field} />
          {sheetError && <p role="alert" className="text-[12px]" style={{ color: "#F87171" }}>⚠ {sheetError}</p>}
          <div className="flex flex-wrap items-center gap-2 pt-1">
            <button disabled={busy || !reason.trim()} onClick={() => setStatus("rechazado", { note: reason.trim() })}
              className={`${btn} px-4 py-2.5 text-[13px]`} style={{ background: "#DC2626", color: "#fff" }}>
              {busy ? <Loader2 size={15} className="animate-spin" /> : <XCircle size={15} />} Rechazar y avisar al cliente
            </button>
            <button disabled={busy} onClick={closeSheet} className="px-3 py-2 text-[12px] font-semibold disabled:opacity-50" style={{ color: "rgba(255,255,255,0.6)" }}>Cancelar</button>
          </div>
        </Sheet>
      )}
    </div>
  );
}

/** Ventana encima del chat (abajo en el celular, centrada en la PC). */
function Sheet({ title, onClose, busy, children }: { title: string; onClose: () => void; busy: boolean; children: React.ReactNode }) {
  return (
    <div className="absolute inset-0 z-20 flex items-end sm:items-center justify-center sm:p-4" style={{ background: "rgba(0,0,0,0.6)" }}
      onClick={onClose}>
      <div role="dialog" aria-modal="true" aria-label={title} onClick={(e) => e.stopPropagation()}
        className="w-full sm:max-w-lg max-h-[92%] overflow-y-auto overscroll-contain rounded-t-2xl sm:rounded-2xl p-4 space-y-3"
        style={{ background: "var(--surface)", border: "1px solid rgba(255,255,255,0.1)", boxShadow: "0 -12px 40px rgba(0,0,0,0.5)" }}>
        <div className="flex items-center gap-2">
          <p className="flex-1 text-[15px] font-black text-white">{title}</p>
          <button onClick={onClose} disabled={busy} aria-label="Cerrar" className="w-8 h-8 rounded-lg flex items-center justify-center disabled:opacity-40"
            style={{ background: "rgba(255,255,255,0.06)", color: "rgba(255,255,255,0.7)" }}><X size={16} /></button>
        </div>
        {children}
      </div>
    </div>
  );
}

/** Capturas elegidas (hasta 6): miniaturas con ✕ y un botón para añadir más. */
function ShotPicker({ shots, onAdd, onRemove, disabled, tone, hint, mainLabel, wide = true }: {
  shots: Shot[]; onAdd: (files: File[]) => void; onRemove: (id: number) => void; disabled?: boolean;
  tone: string; hint: string; mainLabel?: string; wide?: boolean;
}) {
  const ref = useRef<HTMLInputElement>(null);
  return (
    <div>
      <input ref={ref} type="file" accept="image/*" multiple className="hidden"
        onChange={(e) => { const fs = [...(e.target.files ?? [])]; e.target.value = ""; if (fs.length) onAdd(fs); }} />
      <div className="flex flex-wrap gap-2">
        {shots.map((s, i) => (
          <div key={s.id} className="relative w-20 h-20 rounded-lg overflow-hidden" style={{ border: "1px solid rgba(255,255,255,0.15)" }}>
            {/* eslint-disable-next-line @next/next/no-img-element -- vista previa local (data URL) */}
            <img src={s.preview} alt={`Captura ${i + 1}`} className="w-full h-full object-cover" />
            <button type="button" onClick={() => onRemove(s.id)} disabled={disabled} aria-label={`Quitar captura ${i + 1}`}
              className="absolute top-1 right-1 w-6 h-6 rounded-full flex items-center justify-center disabled:opacity-40"
              style={{ background: "rgba(0,0,0,0.75)", color: "#fff" }}><X size={12} /></button>
            {mainLabel && i === 0 && shots.length > 1 && (
              <span className="absolute bottom-0 inset-x-0 py-0.5 text-[9px] font-bold text-center" style={{ background: "rgba(0,0,0,0.65)", color: "#fff" }}>{mainLabel}</span>
            )}
          </div>
        ))}
        {shots.length < MAX_SHOTS && (
          <button type="button" onClick={() => ref.current?.click()} disabled={disabled}
            className={`${shots.length ? "w-20 h-20" : "w-full py-5"} rounded-lg flex flex-col items-center justify-center gap-1 text-[12px] font-semibold disabled:opacity-40`}
            style={{ border: `1.5px dashed ${tone}`, color: tone, background: "rgba(255,255,255,0.02)" }}>
            <ImagePlus size={18} />
            {shots.length ? "Añadir" : hint}
          </button>
        )}
      </div>
      <p className="mt-1.5 text-[11px]" style={{ color: "rgba(255,255,255,0.55)" }}>
        {shots.length}/{MAX_SHOTS}{wide ? " · también puedes pegarlas con Ctrl+V o arrastrarlas aquí" : ""}
      </p>
    </div>
  );
}

function AdminBubble({ m, dbId, seen }: { m: ChatMessage; dbId: string; seen: boolean }) {
  if (m.kind === "status") {
    const s = statusLine(m.status, false, m.rating);
    const color = m.status === "refunded" ? "#F9A8D4" : s.tone === "ok" ? "#22C55E" : s.tone === "bad" ? "#F87171" : "rgba(255,255,255,0.55)";
    return (
      <div className="flex justify-center py-1">
        <div className="max-w-[90%] text-center rounded-2xl px-3 py-1 text-[11px] font-semibold"
          style={{ background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.08)", color }}>
          {s.icon} {s.text}{m.amount != null ? ` · ${refundMoney({ amount: m.amount, currency: m.currency })}` : ""}{m.note ? ` — ${m.note}` : ""} <span className="font-normal opacity-60">· {chatTime(m.at)}</span>
        </div>
      </div>
    );
  }
  const mine = m.from === "admin";
  const img = `/api/admin-orders/${dbId}/messages/${m.id}/image`;
  return (
    <div className={`flex ${mine ? "justify-end" : "justify-start"}`}>
      <div className={`max-w-[85%] sm:max-w-[75%] min-w-0 rounded-2xl px-3.5 py-2 text-[13px] ${mine ? "rounded-br-md" : "rounded-bl-md"}`}
        style={mine ? { background: "var(--primary)", color: "var(--on-primary)" }
                    : { background: "rgba(255,255,255,0.07)", color: "#fff", border: "1px solid rgba(255,255,255,0.08)" }}>
        {m.kind === "access" ? (
          <AccessCard m={m} dbId={dbId} />
        ) : m.kind === "image" ? (
          <a href={img} target="_blank" rel="noopener noreferrer" className="block" title="Abrir en grande">
            {m.proof && <span className="block text-[11px] font-bold mb-1">🧾 Comprobante de pago — revisa monto, fecha y n.º de operación</span>}
            {m.delivery && <span className="block text-[11px] font-bold mb-1">📸 Captura de la entrega</span>}
            {m.refund && <span className="block text-[11px] font-bold mb-1">💸 Captura del reembolso</span>}
            {/* eslint-disable-next-line @next/next/no-img-element -- imagen privada servida por el proxy del panel */}
            <img src={img} alt="Imagen del chat" loading="lazy" className={`${m.proof ? "max-h-80" : "max-h-60"} max-w-full h-auto rounded-lg`} />
            {m.text && <span className="block mt-1 whitespace-pre-wrap break-words">{m.text}</span>}
          </a>
        ) : (
          <>
            {m.clubCode && <span className="block text-[11px] font-bold mb-1">🎟️ Código del Club · el cliente lo ve con «Copiar» y «Canjear»</span>}
            {m.activationLink && <span className="block text-[11px] font-bold mb-1">🔗 Link de activación · el cliente lo ve con «Activar mi Nitro» y los pasos</span>}
            <span className="whitespace-pre-wrap break-words [overflow-wrap:anywhere]">{m.text}</span>
          </>
        )}
        <span className="block text-[10px] mt-0.5 text-right opacity-60">
          {m.auto ? "🤖 Automático · " : ""}{chatTime(m.at)}{seen ? " · Visto ✓✓" : ""}
        </span>
      </div>
    </div>
  );
}

function AccessCard({ m, dbId }: { m: ChatMessage; dbId: string }) {
  const [data, setData] = useState<{ login: string; password: string } | null>(null);
  const [show, setShow] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  // El acceso se oculta solo a los 2 minutos de abrirlo.
  useEffect(() => {
    if (!data) return;
    const t = setTimeout(() => { setData(null); setShow(false); }, 120_000);
    return () => clearTimeout(t);
  }, [data]);

  async function reveal() {
    setLoading(true); setError("");
    try {
      const res = await fetch(`/api/admin-orders/${dbId}/messages/${m.id}/access`, { cache: "no-store" });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json?.access) setError(json?.error || "No se pudo abrir.");
      else setData(json.access);
    } catch {
      setError("No se pudo conectar con el servidor. Inténtalo de nuevo.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-w-[230px]">
      <p className="flex items-center gap-1.5 font-bold"><Lock size={14} style={{ color: "#22C55E" }} /> Acceso a la cuenta</p>
      {!m.accessAvailable ? (
        <p className="text-[11px] mt-1 opacity-60">Borrado (pedido terminado o pasaron 24 h).</p>
      ) : data ? (
        <div className="mt-2 space-y-1.5">
          <Secret label="Correo / usuario" value={data.login} visible />
          <Secret label="Contraseña" value={data.password} visible={show} onToggle={() => setShow((v) => !v)} />
          <p className="text-[10px] opacity-50">Se oculta solo en 2 min · se borra al marcar Entregado/Rechazado.</p>
        </div>
      ) : (
        <>
          <button onClick={reveal} disabled={loading}
            className="mt-2 flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[12px] font-bold disabled:opacity-50"
            style={{ background: "rgba(34,197,94,0.15)", border: "1px solid rgba(34,197,94,0.35)", color: "#4ADE80" }}>
            {loading ? <Loader2 size={12} className="animate-spin" /> : <Eye size={12} />} Ver acceso
          </button>
          {error && <p className="text-[11px] mt-1" style={{ color: "#F87171" }}>{error}</p>}
        </>
      )}
    </div>
  );
}

function Secret({ label, value, visible, onToggle }: { label: string; value: string; visible: boolean; onToggle?: () => void }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg" style={{ background: "rgba(0,0,0,0.25)" }}>
      <div className="min-w-0 flex-1">
        <p className="text-[10px] uppercase tracking-wider opacity-50">{label}</p>
        <p className="text-[13px] font-mono truncate">{visible ? value : "•".repeat(Math.min(12, value.length || 8))}</p>
      </div>
      {onToggle && (
        <button onClick={onToggle} title={visible ? "Ocultar" : "Mostrar"} className="opacity-60 hover:opacity-100">
          {visible ? <EyeOff size={13} /> : <Eye size={13} />}
        </button>
      )}
      <button title="Copiar" className="opacity-60 hover:opacity-100"
        onClick={async () => { if (await copyText(value)) { setCopied(true); setTimeout(() => setCopied(false), 1500); } }}>
        {copied ? <CheckCheck size={13} /> : <Copy size={13} />}
      </button>
    </div>
  );
}

// ── Datos del pedido (cabecera del chat) ──
const DIM = "rgba(255,255,255,0.55)";

function OrderInfo({ order, className = "" }: { order: ChatOrder; className?: string }) {
  const fields = deliveryFields(order);
  const perItem = differentAccounts(order.items);
  const notes = order.formData?.notes?.trim();
  const wa = waPhone(order.phone);
  return (
    <div className={`@container rounded-xl p-3 space-y-3 overflow-y-auto overscroll-contain ${className}`}
      style={{ background: "rgba(0,0,0,0.22)", border: "1px solid rgba(255,255,255,0.06)" }}>
      {/* Primero lo que hace falta para entregar; el contacto al final. */}
      {fields.length > 0 && (
        <InfoGroup title="Para la entrega">
          {fields.map((f) => <InfoField key={f.key} label={f.label} value={f.value} copy />)}
        </InfoGroup>
      )}

      {notes && (
        <div className="px-2.5 py-2 rounded-lg text-[12px]" style={{ background: "rgba(206,116,58,0.12)", borderLeft: "3px solid #CE743A" }}>
          <p className="text-[10px] font-bold uppercase tracking-[0.1em] mb-0.5" style={{ color: "#F0A777" }}>Notas del cliente</p>
          <p className="text-white whitespace-pre-wrap break-words">{notes}</p>
        </div>
      )}

      <div>
        <p className="text-[10px] font-bold uppercase tracking-[0.1em] mb-1.5" style={{ color: DIM }}>
          Productos ({order.items.reduce((a, i) => a + i.quantity, 0)})
        </p>
        <ul className="space-y-1">
          {order.items.map((i, n) => {
            const details = perItem ? itemDetailsLine(i) : "";
            const kind = productKind(i.slug);
            // Código del producto (los regalos de la tienda guardan un código de Epic largo: no aporta).
            const code = i.slug && !/^v2:/i.test(i.slug) ? i.slug : "";
            return (
              <li key={n} className="flex items-start gap-2.5 px-2 py-2 rounded-lg text-[12px]" style={{ background: "rgba(255,255,255,0.04)" }}>
                <ProductThumb src={i.img} name={i.name} size={52} detail={[kind, `×${i.quantity}`].filter(Boolean).join(" · ")} />
                <div className="flex-1 min-w-0">
                  <div className="flex items-start gap-2">
                    <span className="flex-1 min-w-0 text-white font-semibold break-words leading-snug">{i.name}</span>
                    {/* Los precios de los productos siempre se guardan en soles. */}
                    {i.price != null && <span className="flex-shrink-0 font-bold" style={{ color: "#C4B5FD" }}>{money(i.price * i.quantity, "PEN")}</span>}
                  </div>
                  {kind && (
                    <p className="mt-0.5 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11px] font-semibold leading-snug" style={{ color: "#A5B4FC" }}>
                      {productKind(i.slug, { region: false })} <RegionTags items={[i]} long />
                    </p>
                  )}
                  <p className="mt-0.5 text-[11px] break-all" style={{ color: DIM }}>
                    {i.quantity} × {i.price != null ? money(i.price, "PEN") : "—"}
                    {code && <span className="font-mono" title="Código del producto"> · {code}</span>}
                  </p>
                  {details && <p className="mt-0.5 text-[11px] break-all" style={{ color: "#FDE68A" }}>{details}</p>}
                </div>
              </li>
            );
          })}
        </ul>
      </div>

      <div className="grid grid-cols-2 @md:grid-cols-3 gap-1.5">
        <InfoField label="Pago" value={paymentLabel(order.paymentMethod)} />
        <InfoField label={`Total (${order.currency})`} value={money(order.total, order.currency)} />
        <InfoField label="Hecho el (hora Perú)" value={limaDateTime(order.createdAt) || "—"} className="col-span-2 @md:col-span-1" />
      </div>
      {order.currency === "USD" && (
        <p className="text-[11px]" style={{ color: DIM }}>Productos en soles; el total es lo que pagó en dólares (con comisión).</p>
      )}

      <InfoGroup title="Cliente">
        <InfoField label="Nombre" value={order.customerName || "—"} />
        {order.email && <InfoField label="Correo" value={order.email} copy />}
        <InfoField label="Teléfono" value={order.phone || "No lo dejó"} copy={!!order.phone}
          extra={wa ? (
            <a href={`https://wa.me/${wa}`} target="_blank" rel="noopener noreferrer"
              className="text-[10px] font-bold px-2 py-1 rounded-lg flex-shrink-0" style={{ background: "rgba(34,197,94,0.14)", color: "#4ADE80" }}>
              WhatsApp
            </a>
          ) : null} />
      </InfoGroup>

      <div className="flex justify-end">
        <CopyButton text={orderInfoText(order)} label="Copiar todo" />
      </div>
    </div>
  );
}

function InfoGroup({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div>
      <p className="text-[10px] font-bold uppercase tracking-[0.1em] mb-1.5" style={{ color: DIM }}>{title}</p>
      <div className="grid grid-cols-1 @md:grid-cols-2 gap-1.5">{children}</div>
    </div>
  );
}

function InfoField({ label, value, copy = false, extra = null, className = "" }: {
  label: string; value: string; copy?: boolean; extra?: React.ReactNode; className?: string;
}) {
  return (
    <div className={`flex items-center gap-2 px-2.5 py-1.5 rounded-lg min-w-0 ${className}`} style={{ background: "rgba(255,255,255,0.04)" }}>
      <div className="flex-1 min-w-0">
        <p className="text-[10px] font-bold uppercase tracking-[0.08em]" style={{ color: DIM }}>{label}</p>
        <p className="text-[12.5px] font-semibold text-white break-all">{value}</p>
      </div>
      {extra}
      {copy && <CopyButton text={value} />}
    </div>
  );
}

/** Copia al portapapeles; si el navegador no deja (permiso, http…), con el método antiguo. */
async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch { /* sin permiso: se intenta lo de abajo */ }
  try {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.setAttribute("readonly", "");
    ta.style.cssText = "position:fixed;top:0;left:0;opacity:0;";
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand("copy");
    ta.remove();
    return ok;
  } catch {
    return false;
  }
}

function CopyButton({ text, label }: { text: string; label?: string }) {
  const [state, setState] = useState<"idle" | "ok" | "fail">("idle");
  useEffect(() => {
    if (state === "idle") return;
    const t = setTimeout(() => setState("idle"), 1800);
    return () => clearTimeout(t);
  }, [state]);
  const tip = state === "ok" ? "Copiado" : state === "fail" ? "No se pudo copiar" : "Copiar";
  return (
    <button type="button" title={tip} aria-label={label ? `${label}: ${tip}` : tip}
      onClick={async () => setState((await copyText(text)) ? "ok" : "fail")}
      className="flex items-center gap-1 text-[10px] font-semibold px-2 py-1 rounded-lg flex-shrink-0 transition-all hover:opacity-80"
      style={{ background: "rgba(255,255,255,0.06)", border: "1px solid rgba(255,255,255,0.10)",
        color: state === "ok" ? "#4ADE80" : state === "fail" ? "#F87171" : "rgba(255,255,255,0.75)" }}>
      {state === "ok" ? <CheckCheck size={11} /> : state === "fail" ? <XCircle size={11} /> : <Copy size={11} />}
      {label ? (state === "idle" ? label : tip) : null}
    </button>
  );
}
