"use client";
// Chat de los pedidos en el panel (dic 2026). Pestaña "Chats": lista de conversaciones (pedidos
// con comprobante) y, al abrir una, el chat con la captura del pago, el acceso cifrado a la
// cuenta del cliente y los botones para confirmar el pago, rechazarlo o marcar entregado.
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft, Check, CheckCheck, ChevronDown, ClipboardList, Copy, Eye, EyeOff, ImagePlus, Loader2, Lock, MessageCircle,
  PackageCheck, SendHorizontal, ShieldCheck, XCircle,
} from "lucide-react";
import { isUkraineItem, prepareProof } from "@/lib/paymentProof";
import {
  deliveryFields, differentAccounts, itemDetailsLine, limaDateTime, orderInfoText, paymentLabel, waPhone,
} from "./orderFields";
import {
  type ChatDeliveryState, type ChatInfo, type ChatMessage, CHAT_MAX_TEXT, CHAT_OPEN, chatTime, lastId, mergeMessages, statusLine,
} from "@/lib/orderChat";
import { useChatScroll } from "@/lib/useChatScroll";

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
  items: { slug?: string; name: string; price?: number; quantity: number; details?: Record<string, string> | null }[];
  formData: Record<string, string>;
  hasProof: boolean;
  chatUnread: number;
  chatLastAt?: string | null;
  trackUrl?: string;
  chatState?: string | null; // 'open' = el cliente avisó de un problema o lo reabriste
}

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
const QUICK_REPLIES: { label: string; text: string; only?: "access" | "gift" }[] = [
  { label: "👀 Revisando", text: "Ya estamos revisando tu comprobante, danos un momento por favor 🙏" },
  { label: "🧾 Captura ilegible", text: "No se ve bien tu captura 😕 ¿Puedes enviarnos otra donde se vean el monto, la fecha y el n.º de operación?" },
  { label: "🔢 Pedir código", text: "Te acaba de llegar un código de verificación a tu correo o celular. ¿Nos lo escribes aquí, por favor?", only: "access" },
  { label: "🔑 Acceso incorrecto", text: "El correo o la contraseña no funcionaron 😕 Revísalos y vuelve a enviarlos con «Volver a enviar el acceso» (arriba del chat).", only: "access" },
  { label: "⏳ No inicies sesión", text: "Estamos dentro de tu cuenta cargando tu pedido. Por favor no inicies sesión en el juego hasta que te avisemos 🙏", only: "access" },
  { label: "⏱️ Un momento", text: "¡Gracias! Danos unos minutos y seguimos con tu pedido." },
  { label: "🤖 Agrega un bot", text: "Aún no te vemos en la lista de amigos de nuestros bots 🤖 Agrega como amigo a uno de ellos (del KIDSTORE0001 al KIDSTORE0020) desde Fortnite o la app de Epic Games y avísanos aquí.", only: "gift" },
  { label: "🤝 Ya nos agregaste", text: "¡Ya te vemos en nuestra lista de amigos! 🤝 Apenas se cumplan las 48 h que exige Epic, te enviamos el regalo.", only: "gift" },
];

const UI: Record<string, { label: string; color: string; bg: string }> = {
  verificar:  { label: "Pago por verificar", color: "#C084FC", bg: "rgba(192,132,252,0.12)" },
  pendiente:  { label: "Esperando pago",     color: "#F59E0B", bg: "rgba(245,158,11,0.10)" },
  procesando: { label: "Pagado · por entregar", color: "#60A5FA", bg: "rgba(96,165,250,0.10)" },
  entregado:  { label: "Entregado",          color: "#22C55E", bg: "rgba(34,197,94,0.10)" },
  rechazado:  { label: "Pago rechazado",     color: "#F87171", bg: "rgba(248,113,113,0.10)" },
  cancelado:  { label: "Cancelado",          color: "#EF4444", bg: "rgba(239,68,68,0.10)" },
};
const apiToUi = (s: string) => ({
  payment_review: "verificar", pending: "pendiente", processing: "procesando",
  delivered: "entregado", rejected: "rechazado", cancelled: "cancelado",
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
export function TabChats({ orders, focusId, focusSeq = 0, onSetStatus }: {
  orders: ChatOrder[];
  focusId?: string | null;
  /** Cambia en cada "abrir este chat" (aviso, botón): así se abre aunque la pestaña ya esté montada. */
  focusSeq?: number;
  onSetStatus: (dbId: string, ui: string, note?: string, image?: { data: string }) => Promise<true | string>;
}) {
  const [filter, setFilter] = useState<"activos" | "todos">("activos");
  const [selected, setSelected] = useState<string | null>(focusId ?? null);
  // Nueva petición de abrir un chat: se selecciona (si es el mismo, no se toca y no se pierde lo escrito).
  const [seenSeq, setSeenSeq] = useState(focusSeq);
  if (focusSeq !== seenSeq) {
    setSeenSeq(focusSeq);
    if (focusId) setSelected(focusId);
  }

  const chats = useMemo(() => orders
    .filter((o) => o.hasProof && (filter === "todos" || ACTIVE.includes(o.status) || o.chatUnread > 0 || o.dbId === selected
      || (o.status === "entregado" && o.chatState === "open")))
    .sort((a, b) =>
      (b.chatUnread > 0 ? 1 : 0) - (a.chatUnread > 0 ? 1 : 0) ||
      new Date(b.chatLastAt ?? b.createdAt).getTime() - new Date(a.chatLastAt ?? a.createdAt).getTime()),
  [orders, filter, selected]);
  const current = orders.find((o) => o.dbId === selected) ?? null;

  return (
    // 100dvh: en el celular no queda tapado por la barra del navegador (100vh es más alto que lo visible).
    <div className="grid lg:grid-cols-[300px_minmax(0,1fr)] gap-4 min-w-0 h-[calc(100vh-7.5rem)] supports-[height:100dvh]:h-[calc(100dvh-7.5rem)]">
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
        <div className="flex-1 overflow-y-auto">
          {chats.length === 0 && (
            <div className="p-8 text-center">
              <MessageCircle size={24} className="mx-auto mb-2" style={{ color: "rgba(255,255,255,0.5)" }} />
              <p className="text-[12px]" style={{ color: "rgba(255,255,255,0.6)" }}>
                {filter === "activos" ? "No hay chats en curso." : "Aún no hay chats."}
              </p>
            </div>
          )}
          {chats.map((o) => {
            const active = o.dbId === selected;
            return (
              <button key={o.dbId} onClick={() => setSelected(o.dbId)}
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
                  <span className="block mt-1.5"><Pill status={o.status} /></span>
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Conversación */}
      <div className={`${current ? "flex" : "hidden lg:flex"} min-h-0 min-w-0`}>
        {current ? (
          <ChatPanel key={current.dbId} order={current} onSetStatus={onSetStatus} onBack={() => setSelected(null)} />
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
  order: { status: string; statusNote: string | null; updatedAt: string };
  seenByCustomer: number;
  customerOnline: boolean;
  kind?: string; // cómo se entrega (ver lib/paymentProof.ts → DeliveryKind)
  error?: string;
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export function ChatPanel({ order, onSetStatus, onBack }: {
  order: ChatOrder;
  onSetStatus: (dbId: string, ui: string, note?: string, image?: { data: string }) => Promise<true | string>;
  onBack?: () => void;
}) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [loaded, setLoaded] = useState(false);
  // kind: cómo se entrega (access / xbox / gift / wildrift / pokemongo / multi / uid), lo dice el servidor.
  const [live, setLive] = useState({ status: "", seenByCustomer: 0, online: false, offline: false, kind: "" });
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
          setLive({ status: apiToUi(data.order.status), seenByCustomer: data.seenByCustomer, online: data.customerOnline, offline: false, kind: data.kind || "" });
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
  useChatScroll(listRef, [messages.length, loaded]);

  const status = live.status || order.status;
  // Datos del pedido (cliente, datos para la entrega, productos, pago): abiertos en los pedidos en curso.
  const [showInfo, setShowInfo] = useState(() => ACTIVE.includes(order.status));
  const fields = deliveryFields(order);
  const perItem = differentAccounts(order.items);

  // ── Envío ──
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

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

  async function sendText() {
    const t = text.trim();
    if (!t || sending) return;
    setText("");
    if (!(await post({ text: t }))) setText(t);
  }

  async function sendImage(file: File) {
    try {
      const p = await prepareProof(file);
      await post({ image: { data: p.data } });
    } catch {
      setError("No se pudo leer la imagen.");
    }
  }

  // ── Acciones de estado ──
  const [busy, setBusy] = useState(false);
  const [rejecting, setRejecting] = useState(false);
  const [reason, setReason] = useState("");
  // Entrega: captura opcional (saldo de pavos, recarga hecha…) que el cliente ve en el chat.
  const [delivering, setDelivering] = useState(false);
  const [shot, setShot] = useState<{ data: string; preview: string } | null>(null);
  const [shotError, setShotError] = useState("");
  const shotRef = useRef<HTMLInputElement>(null);
  async function setStatus(ui: string, note?: string, image?: { data: string }) {
    setBusy(true); setError(""); setShotError("");
    const r = await onSetStatus(order.dbId, ui, note, image);
    setBusy(false);
    if (r === true) { setRejecting(false); setReason(""); setDelivering(false); setShot(null); }
    else if (delivering) setShotError(r);
    else setError(r);
  }
  async function pickShot(file: File) {
    setShotError("");
    try {
      const p = await prepareProof(file);
      setShot({ data: p.data, preview: p.preview });
    } catch (e) {
      const code = e instanceof Error ? e.message : "";
      setShotError(code === "not-image" ? "Eso no es una imagen." : code === "too-big" ? "La imagen es demasiado grande." : "No se pudo leer la imagen.");
    }
  }
  // Con el panel de entrega abierto, Ctrl+V pega la captura de pantalla directamente.
  useEffect(() => {
    if (!delivering) return;
    const onPaste = (e: ClipboardEvent) => {
      const file = [...(e.clipboardData?.files ?? [])].find((f) => f.type.startsWith("image/"));
      if (file) { e.preventDefault(); pickShot(file); }
    };
    window.addEventListener("paste", onPaste);
    return () => window.removeEventListener("paste", onPaste);
  }, [delivering]);

  // Reabrir / cerrar el chat de un pedido entregado.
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
  const btn = "flex items-center gap-1.5 px-3 py-2 rounded-xl text-[12px] font-bold transition-all hover:brightness-110 disabled:opacity-50";

  return (
    <div className="flex-1 min-w-0 flex flex-col rounded-2xl overflow-hidden"
      style={{ background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.06)" }}>
      {/* Cabecera */}
      <div className="px-4 py-3 space-y-2.5" style={{ borderBottom: "1px solid rgba(255,255,255,0.06)" }}>
        <div className="flex items-center gap-3">
          {onBack && (
            <button onClick={onBack} className="lg:hidden" style={{ color: "rgba(255,255,255,0.6)" }} title="Volver"><ArrowLeft size={18} /></button>
          )}
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-[14px] font-black text-white">{order.customerName || "Cliente"}</span>
              <span className="text-[11px] flex items-center gap-1" style={{ color: live.online ? "#22C55E" : "rgba(255,255,255,0.35)" }}>
                <span className="w-1.5 h-1.5 rounded-full" style={{ background: live.online ? "#22C55E" : "rgba(255,255,255,0.25)" }} />
                {live.offline ? "Reconectando…" : live.online ? "En la página" : "Fuera de la página"}
              </span>
            </div>
            <p className="text-[11px] truncate" style={{ color: "rgba(255,255,255,0.7)" }}>
              #{order.id} · {order.items.map((i) => `${i.name}${i.quantity > 1 ? ` ×${i.quantity}` : ""}`).join(", ")} · {money(order.total, order.currency)} · {paymentLabel(order.paymentMethod)}
            </p>
            {order.items.some((i) => i.slug && isUkraineItem(i.slug)) && (
              <p className="mt-1 text-[12px] font-bold" style={{ color: "#FDE68A" }}>
                ⚠️ Región Ucrania: se compra en grivnas (UAH) desde la PC, en su cuenta con región Ucrania.
              </p>
            )}
            {perItem && (
              <p className="mt-1 text-[12px] font-bold" style={{ color: "#FDE68A" }}>
                ⚠️ Productos para cuentas distintas: mira los datos de cada uno en «Datos del pedido».
              </p>
            )}
          </div>
          <Pill status={status} />
        </div>

        {/* Todos los datos del pedido: cliente, datos para la entrega, productos y pago */}
        <button type="button" onClick={() => setShowInfo((v) => !v)} aria-expanded={showInfo}
          className="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-left text-[12px] font-bold transition-all hover:brightness-110"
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
        {showInfo && <OrderInfo order={order} />}

        {delivering ? (
          <div className="space-y-2">
            <p className="text-[12px] font-semibold text-white">Captura de la entrega <span className="font-normal" style={{ color: "rgba(255,255,255,0.7)" }}>— el cliente la verá en el chat y puede ponerla en su reseña pública: que no se vean correos ni datos de su cuenta</span></p>
            <input ref={shotRef} type="file" accept="image/*" className="hidden"
              onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) pickShot(f); }} />
            {shot ? (
              <div className="flex items-center gap-3">
                {/* eslint-disable-next-line @next/next/no-img-element -- vista previa local (data URL) */}
                <img src={shot.preview} alt="Captura de la entrega" className="h-20 max-w-[160px] object-cover rounded-lg" style={{ border: "1px solid rgba(255,255,255,0.12)" }} />
                <button onClick={() => shotRef.current?.click()} className="text-[12px] underline underline-offset-2" style={{ color: "rgba(255,255,255,0.6)" }}>Cambiar</button>
              </div>
            ) : (
              <button onClick={() => shotRef.current?.click()}
                className="w-full flex items-center justify-center gap-2 py-4 rounded-xl text-[12px] font-semibold"
                style={{ border: "1.5px dashed rgba(34,197,94,0.45)", color: "#4ADE80", background: "rgba(34,197,94,0.05)" }}>
                <ImagePlus size={16} /> Subir captura (o pégala con Ctrl+V)
              </button>
            )}
            {shotError && <p className="text-[11px]" style={{ color: "#F87171" }}>{shotError}</p>}
            <div className="flex flex-wrap items-center gap-2">
              <button disabled={busy || !shot} onClick={() => shot && setStatus("entregado", undefined, { data: shot.data })} className={btn}
                style={{ background: "linear-gradient(135deg,#22C55E,#16A34A)", color: "#fff" }}>
                <PackageCheck size={14} /> {busy ? "Enviando…" : "Entregar con captura"}
              </button>
              <button disabled={busy} onClick={() => setStatus("entregado")} className="px-2 text-[12px] underline underline-offset-2 disabled:opacity-50"
                style={{ color: "rgba(255,255,255,0.55)" }}>Entregar sin captura</button>
              <button disabled={busy} onClick={() => { setDelivering(false); setShot(null); setShotError(""); }} className="px-2 text-[12px]"
                style={{ color: "rgba(255,255,255,0.5)" }}>Cancelar</button>
            </div>
          </div>
        ) : !rejecting ? (
          <div className="flex flex-wrap gap-2">
            {(status === "verificar" || status === "pendiente" || status === "rechazado") && (
              <button disabled={busy} onClick={() => setStatus("procesando")} className={btn}
                style={{ background: "linear-gradient(135deg,#22C55E,#16A34A)", color: "#fff" }}>
                <ShieldCheck size={14} /> {busy ? "…" : "Confirmar pago"}
              </button>
            )}
            {status === "procesando" && (
              <button disabled={busy} onClick={() => setDelivering(true)} className={btn}
                style={{ background: "linear-gradient(135deg,#22C55E,#16A34A)", color: "#fff" }}>
                <PackageCheck size={14} /> Marcar entregado
              </button>
            )}
            {(status === "verificar" || status === "procesando" || status === "pendiente") && (
              <button disabled={busy} onClick={() => setRejecting(true)} className={btn}
                style={{ background: "rgba(248,113,113,0.10)", border: "1px solid rgba(248,113,113,0.3)", color: "#F87171" }}>
                <XCircle size={14} /> Rechazar
              </button>
            )}
            {(status === "entregado" || status === "cancelado") && (
              <span className="text-[11px] flex items-center gap-1.5" style={{ color: "rgba(255,255,255,0.7)" }}>
                <Check size={12} /> Pedido terminado. El acceso a la cuenta (si lo hubo) ya se borró.
              </span>
            )}
            {status === "entregado" && (
              <div className="w-full flex items-center gap-2 flex-wrap text-[11px]">
                {chat.problem ? (
                  <span className="font-bold px-2 py-1 rounded-lg" style={{ color: "#FBBF24", background: "rgba(251,191,36,0.10)" }}>
                    ⚠️ El cliente reportó un problema · el chat sigue abierto
                  </span>
                ) : chat.closed ? (
                  <span style={{ color: "rgba(255,255,255,0.5)" }}>
                    🔒 Chat cerrado para el cliente ({chat.closed === "received" ? "confirmó que lo recibió"
                      : chat.closed === "timeout" ? "pasaron 48 h desde la entrega" : "lo cerraste tú"})
                  </span>
                ) : (
                  <span style={{ color: "rgba(255,255,255,0.5)" }}>
                    💬 Chat abierto{chat.state === "open" ? " (lo reabriste)" : " · se cierra cuando confirme que lo recibió o a las 48 h"}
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
              <span className="w-full text-[11px] flex items-center gap-1.5 flex-wrap" style={{ color: "rgba(255,255,255,0.55)" }}>
                {after.review ? (
                  <>⭐ Reseña: <strong style={{ color: "#F59E0B" }}>{"★".repeat(after.review.rating)}{"☆".repeat(5 - after.review.rating)}</strong>
                    {after.review.comment ? <span className="italic truncate max-w-[260px]">“{after.review.comment}”</span> : null}
                    <span style={{ color: "rgba(255,255,255,0.7)" }}>
                      · {after.review.status === "approved" ? "publicada" : after.review.status === "hidden" ? "oculta" : after.review.status === "pending" ? "retenida: revísala en Reseñas" : "privada (no aceptó publicarla)"}
                    </span></>
                ) : after.received ? "📦 El cliente confirmó que lo recibió · aún sin reseña"
                  : chat.closed ? "El cliente no confirmó la recepción · sin reseña" : "⏳ Esperando que el cliente confirme que lo recibió"}
              </span>
            )}
          </div>
        ) : (
          <div className="space-y-2">
            <p className="text-[12px] font-semibold text-white">¿Por qué lo rechazas? (el cliente lo verá)</p>
            <div className="flex flex-wrap gap-1.5">
              {REJECT_REASONS.map((r) => (
                <button key={r} onClick={() => setReason(r)} className="text-[11px] px-2.5 py-1 rounded-lg"
                  style={{ background: reason === r ? "rgba(248,113,113,0.12)" : "rgba(255,255,255,0.04)",
                    border: `1px solid ${reason === r ? "rgba(248,113,113,0.35)" : "rgba(255,255,255,0.08)"}`,
                    color: reason === r ? "#F87171" : "rgba(255,255,255,0.55)" }}>{r}</button>
              ))}
            </div>
            <div className="flex gap-2">
              <input value={reason} onChange={(e) => setReason(e.target.value)} maxLength={300} placeholder="O escribe el motivo…"
                className="flex-1 min-w-0 px-3 py-2 rounded-xl text-base sm:text-[13px] outline-none text-white placeholder:text-white/25"
                style={{ background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.08)" }} />
              <button disabled={busy || !reason.trim()} onClick={() => setStatus("rechazado", reason.trim())}
                className="px-3 py-2 rounded-xl text-[12px] font-bold disabled:opacity-40" style={{ background: "#DC2626", color: "#fff" }}>
                {busy ? "…" : "Rechazar"}
              </button>
              <button onClick={() => { setRejecting(false); setReason(""); }} className="px-2 text-[12px]" style={{ color: "rgba(255,255,255,0.5)" }}>Cancelar</button>
            </div>
          </div>
        )}
      </div>

      {/* Mensajes */}
      <div ref={listRef} className="flex-1 min-h-0 overflow-y-auto px-3 sm:px-4 py-4 space-y-2.5" style={{ background: "rgba(0,0,0,0.18)" }}>
        {!loaded && <div className="h-full flex items-center justify-center"><Loader2 size={20} className="animate-spin" style={{ color: "rgba(255,255,255,0.6)" }} /></div>}
        {loaded && messages.length === 0 && <p className="h-full flex items-center justify-center text-[12px] text-center" style={{ color: "rgba(255,255,255,0.6)" }}>Aún no hay mensajes en este pedido.</p>}
        {messages.map((m) => (
          <AdminBubble key={m.id} m={m} dbId={order.dbId}
            seen={m.id === lastMine?.id && live.seenByCustomer >= m.id} />
        ))}
      </div>

      {/* Respuestas rápidas + composer */}
      {status !== "cancelado" && (
        <div className="p-3 space-y-2" style={{ borderTop: "1px solid rgba(255,255,255,0.06)" }}>
          <div className="flex flex-wrap gap-1.5">
            {QUICK_REPLIES.filter((q) => !q.only || !live.kind
              || (q.only === "gift" ? live.kind === "gift" : !["gift", "uid"].includes(live.kind))).map((q) => (
              <button key={q.label} onClick={() => { setText(q.text); inputRef.current?.focus(); }} title={q.text}
                className="text-[11px] px-2.5 py-1 rounded-lg whitespace-nowrap"
                style={{ background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.08)", color: "rgba(255,255,255,0.6)" }}>
                {q.label}
              </button>
            ))}
          </div>
          {error && <p className="text-[11px]" style={{ color: "#F87171" }}>{error}</p>}
          <div className="flex items-end gap-2">
            <button onClick={() => fileRef.current?.click()} title="Enviar imagen"
              className="w-10 h-10 flex-shrink-0 rounded-xl flex items-center justify-center"
              style={{ background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.08)", color: "rgba(255,255,255,0.6)" }}>
              <ImagePlus size={17} />
            </button>
            <input ref={fileRef} type="file" accept="image/*" className="hidden"
              onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) sendImage(f); }} />
            <textarea ref={inputRef} value={text} rows={1} maxLength={CHAT_MAX_TEXT} onChange={(e) => setText(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); sendText(); } }}
              placeholder={chat.closed && status === "entregado" ? "Chat cerrado: el cliente lo lee, pero no puede responder (reábrelo si necesitas respuesta)" : "Escribe al cliente… (Enter envía, Shift+Enter salto de línea)"}
              aria-label="Mensaje para el cliente"
              // 16px en el celular: con menos, el iPhone hace zoom al escribir.
              className="flex-1 min-w-0 resize-none rounded-xl px-3 py-2.5 text-base sm:text-[13px] outline-none text-white placeholder:text-white/25 max-h-32"
              style={{ background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.08)", fieldSizing: "content" } as React.CSSProperties} />
            <button onClick={sendText} disabled={!text.trim() || sending} title="Enviar"
              className="w-10 h-10 flex-shrink-0 rounded-xl flex items-center justify-center disabled:opacity-40"
              style={{ background: "var(--primary)", color: "var(--on-primary)" }}>
              {sending ? <Loader2 size={16} className="animate-spin" /> : <SendHorizontal size={17} />}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function AdminBubble({ m, dbId, seen }: { m: ChatMessage; dbId: string; seen: boolean }) {
  if (m.kind === "status") {
    const s = statusLine(m.status, false, m.rating);
    const color = s.tone === "ok" ? "#22C55E" : s.tone === "bad" ? "#F87171" : "rgba(255,255,255,0.55)";
    return (
      <div className="flex justify-center py-1">
        <div className="max-w-[90%] text-center rounded-full px-3 py-1 text-[11px] font-semibold"
          style={{ background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.08)", color }}>
          {s.icon} {s.text}{m.note ? ` — ${m.note}` : ""} <span className="font-normal opacity-60">· {chatTime(m.at)}</span>
        </div>
      </div>
    );
  }
  const mine = m.from === "admin";
  const img = `/api/admin-orders/${dbId}/messages/${m.id}/image`;
  return (
    <div className={`flex ${mine ? "justify-end" : "justify-start"}`}>
      <div className={`max-w-[80%] rounded-2xl px-3.5 py-2 text-[13px] ${mine ? "rounded-br-md" : "rounded-bl-md"}`}
        style={mine ? { background: "var(--primary)", color: "var(--on-primary)" }
                    : { background: "rgba(255,255,255,0.07)", color: "#fff", border: "1px solid rgba(255,255,255,0.08)" }}>
        {m.kind === "access" ? (
          <AccessCard m={m} dbId={dbId} />
        ) : m.kind === "image" ? (
          <a href={img} target="_blank" rel="noopener noreferrer" className="block" title="Abrir en grande">
            {m.proof && <span className="block text-[11px] font-bold mb-1">🧾 Comprobante de pago — revisa monto, fecha y n.º de operación</span>}
            {m.delivery && <span className="block text-[11px] font-bold mb-1">📸 Captura de la entrega</span>}
            {/* eslint-disable-next-line @next/next/no-img-element -- imagen privada servida por el proxy del panel */}
            <img src={img} alt="Imagen del chat" className={`${m.proof ? "max-h-80" : "max-h-60"} rounded-lg`} />
            {m.text && <span className="block mt-1 whitespace-pre-wrap break-words">{m.text}</span>}
          </a>
        ) : (
          <span className="whitespace-pre-wrap break-words">{m.text}</span>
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
        onClick={() => { navigator.clipboard.writeText(value).catch(() => {}); setCopied(true); setTimeout(() => setCopied(false), 1500); }}>
        {copied ? <CheckCheck size={13} /> : <Copy size={13} />}
      </button>
    </div>
  );
}

// ── Datos del pedido (cabecera del chat) ──
const DIM = "rgba(255,255,255,0.55)";

function OrderInfo({ order }: { order: ChatOrder }) {
  const fields = deliveryFields(order);
  const perItem = differentAccounts(order.items);
  const notes = order.formData?.notes?.trim();
  const wa = waPhone(order.phone);
  return (
    <div className="rounded-xl p-3 space-y-3 max-h-[42vh] lg:max-h-[40vh] overflow-y-auto overscroll-contain"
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
            return (
              <li key={n} className="px-2.5 py-1.5 rounded-lg text-[12px]" style={{ background: "rgba(255,255,255,0.04)" }}>
                <div className="flex items-start gap-2">
                  <span className="flex-1 min-w-0 text-white font-semibold break-words">
                    {i.name} <span className="font-normal" style={{ color: DIM }}>×{i.quantity}</span>
                  </span>
                  {/* Los precios de los productos siempre se guardan en soles. */}
                  {i.price != null && <span className="flex-shrink-0 font-bold" style={{ color: "#C4B5FD" }}>{money(i.price * i.quantity, "PEN")}</span>}
                </div>
                {details && <p className="mt-0.5 text-[11px] break-all" style={{ color: "#FDE68A" }}>{details}</p>}
              </li>
            );
          })}
        </ul>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
        <InfoField label="Pago" value={paymentLabel(order.paymentMethod)} />
        <InfoField label={`Total (${order.currency})`} value={money(order.total, order.currency)} />
        <InfoField label="Hecho el (hora Perú)" value={limaDateTime(order.createdAt) || "—"} />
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
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">{children}</div>
    </div>
  );
}

function InfoField({ label, value, copy = false, extra = null }: { label: string; value: string; copy?: boolean; extra?: React.ReactNode }) {
  return (
    <div className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg min-w-0" style={{ background: "rgba(255,255,255,0.04)" }}>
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
