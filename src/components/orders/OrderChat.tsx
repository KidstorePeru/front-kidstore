"use client";
// Chat del pedido en "Mi pedido" (solo pedidos con comprobante). Los mensajes llegan al
// instante: la consulta espera en el servidor hasta que haya novedades (máx. 25 s) y se repite.
// El botón 🔒 envía el acceso a la cuenta por un canal aparte: se guarda cifrado, solo lo ve el
// asesor y se borra solo al terminar el pedido (o a las 24 h).
import { useCallback, useEffect, useRef, useState } from "react";
import {
  AlertTriangle, Check, CheckCircle2, Clock, Copy, ExternalLink, Eye, EyeOff, Gamepad2, ImagePlus, KeyRound, Loader2, Lock, MessageCircleWarning, PartyPopper,
  SendHorizontal, Star, Ticket, Undo2, UserPlus, X, XCircle, Zap,
} from "lucide-react";
import { api } from "@/lib/api";
import { whatsappLink } from "@/config/site";
import { type DeliveryKind, type DirectMode, type DirectWay, type NetInviteKind, accessGameName, needsAccess, prepareProof } from "@/lib/paymentProof";
import {
  type ChatDeliveryState, type ChatInfo, type ChatMessage, type ChatOrderState, type OrderRefund, type OrderReview, CHAT_MAX_TEXT, CHAT_OPEN,
  REVIEW_MAX_COMMENT, chatTime, lastId, mergeMessages, refundMoney, statusLine,
} from "@/lib/orderChat";
import { useChatScroll } from "@/lib/useChatScroll";
import { NITRO_RULES, NITRO_STEPS } from "@/lib/activationLink";
import { NET_INVITE, NET_INVITE_LINK, showNetInvite } from "@/lib/netInvite";
import { netUrl } from "@/components/purchase/NetPromo";
import { useServiceHours } from "@/lib/useServiceHours";
import { openingLabel } from "@/lib/serviceHours";
import Stars from "@/components/reviews/Stars";
import { type ClubState, clubRedeemUrl } from "@/lib/club";

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "";

interface ChatResponse extends ChatDeliveryState {
  success: boolean;
  chat: ChatInfo;
  orderId: string | number;
  /** Cómo se entrega: acceso a la cuenta (de Epic, Xbox o del juego), varios juegos, regalo (pases) o sin acceso ("uid"). */
  kind?: DeliveryKind;
  /** Sin acceso: UID / ID de jugador, Robux desde el grupo, código o servidor de Discord. */
  mode?: DirectMode | null;
  /** Todas las entregas sin acceso del pedido (también si además lleva productos que sí lo piden). */
  modes?: DirectWay[];
  messages: ChatMessage[];
  order: ChatOrderState;
  seenByAdmin: number;
  canWrite: boolean;
  canSendAccess: boolean;
  /** Club de Fortnite Global: elige activarlo con un código o con su cuenta (null si no lo lleva). */
  club?: ClubState | null;
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
/** Imágenes que se envían de una vez (pegadas, arrastradas o elegidas). */
const MAX_AT_ONCE = 6;

export default function OrderChat({ token, EN, invite = null, onState, onAccessSent, onClub }: {
  token: string;
  EN: boolean;
  /** Regalo de la tienda, pavos, paquete o Club: al terminar se le invita a kidstoreperu.net para la próxima vez. */
  invite?: NetInviteKind | null;
  /** El chat también trae el estado del pedido: así la página se actualiza al instante. */
  onState: (s: ChatOrderState) => void;
  /** Avisa si el acceso a la cuenta ya se envió (para el avance de la página). */
  onAccessSent?: (sent: boolean) => void;
  /** Club de Fortnite Global: qué eligió y si ya tiene su código (para el avance de la página). */
  onClub?: (club: ClubState | null) => void;
}) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [info, setInfo] = useState({ seenByAdmin: 0, canWrite: true, canSendAccess: false, status: "" });
  const [offline, setOffline] = useState(false);
  const [delivery, setDelivery] = useState<ChatDeliveryState>({ received: false, review: null, deliveryShot: null });
  const [chat, setChat] = useState<ChatInfo>(CHAT_OPEN);
  const [orderNo, setOrderNo] = useState("");
  const [kind, setKind] = useState<DeliveryKind>("access");
  const [mode, setMode] = useState<DirectMode | null>(null);
  const [modes, setModes] = useState<DirectWay[]>([]);
  const [club, setClub] = useState<ClubState | null>(null);
  const [refund, setRefund] = useState<OrderRefund | null>(null);
  const lastRef = useRef(0);
  const sinceRef = useRef("");
  const onStateRef = useRef(onState);
  useEffect(() => { onStateRef.current = onState; }, [onState]);

  // ── Bucle de lectura ────────────────────────────────────────
  useEffect(() => {
    let alive = true;
    let ctrl: AbortController | null = null;
    let quick = true; // la próxima consulta no espera (primera carga o al volver a la pestaña)
    const base = `/orders/track/${encodeURIComponent(token)}/messages`;

    (async () => {
      let fails = 0;
      while (alive) {
        ctrl = new AbortController();
        const visible = document.visibilityState === "visible";
        const qs = new URLSearchParams({ after: String(lastRef.current), seen: visible ? "1" : "0" });
        if (!quick) {
          qs.set("wait", "1");
          if (sinceRef.current) qs.set("since", sinceRef.current);
        }
        const { data, status } = await api<ChatResponse>(`${base}?${qs}`, { signal: ctrl.signal, cache: "no-store", timeoutMs: 35_000 }); // el servidor espera hasta 25 s
        if (!alive) return;
        if (data?.success) {
          fails = 0;
          quick = false;
          setOffline(false);
          if (data.messages.length) {
            setMessages((prev) => mergeMessages(prev, data.messages));
            lastRef.current = Math.max(lastRef.current, lastId(data.messages));
          }
          sinceRef.current = data.order.updatedAt;
          setInfo({ seenByAdmin: data.seenByAdmin, canWrite: data.canWrite, canSendAccess: data.canSendAccess, status: data.order.status });
          setDelivery({ received: data.received, review: data.review, deliveryShot: data.deliveryShot });
          setChat(data.chat ?? CHAT_OPEN);
          setOrderNo(String(data.orderId ?? ""));
          setKind(data.kind ?? "access");
          setMode(data.mode ?? null);
          setModes(data.modes ?? []);
          setClub(data.club ?? null);
          setRefund(data.order.refund ?? null);
          onStateRef.current(data.order);
          setLoaded(true);
        } else if (status === 404) {
          setLoaded(true);
          return;
        } else if (ctrl.signal.aborted) {
          quick = true; // se cortó a propósito (volvió a la pestaña): consulta inmediata
        } else {
          fails += 1;
          if (fails >= 2) setOffline(true);
          await sleep(Math.min(20_000, 1500 * fails));
        }
      }
    })();

    // Al volver a la pestaña: marcar como visto enseguida.
    const onVisible = () => { if (document.visibilityState === "visible") ctrl?.abort(); };
    document.addEventListener("visibilitychange", onVisible);
    return () => { alive = false; ctrl?.abort(); document.removeEventListener("visibilitychange", onVisible); };
  }, [token]);

  // ── Aviso en el título si llega un mensaje con la pestaña en segundo plano ──
  const seenCountRef = useRef(0);
  useEffect(() => {
    const fromAdmin = messages.filter((m) => m.from === "admin").length;
    if (document.visibilityState === "visible" || seenCountRef.current === 0) { seenCountRef.current = fromAdmin; return; }
    const unread = fromAdmin - seenCountRef.current;
    if (unread > 0) document.title = `(${unread}) ${EN ? "New message" : "Mensaje nuevo"} — KidStore`;
  }, [messages, EN]);
  useEffect(() => {
    const original = document.title;
    const onVisible = () => {
      if (document.visibilityState !== "visible") return;
      document.title = original;
      seenCountRef.current = 0;
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => { document.removeEventListener("visibilitychange", onVisible); document.title = original; };
  }, []);

  // ── Scroll al final cuando llegan mensajes ──────────────────
  const listRef = useRef<HTMLDivElement>(null);
  const [pending, setPending] = useState<{ key: number; text: string; image?: string }[]>([]);
  useChatScroll(listRef, { count: messages.length + pending.length, mine: pending.length > 0 || messages.at(-1)?.from === "customer", ready: loaded });

  // ── Envío ──────────────────────────────────────────────────
  const [text, setText] = useState("");
  const [error, setError] = useState("");
  const [showAccess, setShowAccess] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const base = `/orders/track/${encodeURIComponent(token)}`;
  // Borradores "Enviando…" que esperan a que su mensaje real llegue por la lectura.
  const pendingIds = useRef(new Map<number, () => void>());

  const post = useCallback(async (body: Record<string, unknown>, preview: { text: string; image?: string }) => {
    const key = Date.now() + Math.random();
    setPending((p) => [...p, { key, ...preview }]);
    setError("");
    const { data, error: err } = await api<{ success: boolean; id: number }>(`${base}/messages`, {
      method: "POST",
      timeoutMs: 90_000, // una captura con mala señal tarda
      body: JSON.stringify(body),
    });
    if (!data?.success) {
      setError(EN ? "Couldn't send. Try again." : (err || "No se pudo enviar. Inténtalo de nuevo."));
      setPending((p) => p.filter((x) => x.key !== key));
      return false;
    }
    // Se quita el borrador cuando el mensaje real aparece en la lista.
    const id = data.id;
    const drop = () => setPending((p) => p.filter((x) => x.key !== key));
    if (lastRef.current >= id) {
      drop();
    } else {
      pendingIds.current.set(id, drop);
      setTimeout(drop, 8000); // por si la lectura tarda: no dejar el borrador para siempre
    }
    return true;
  }, [base, EN]);

  useEffect(() => {
    for (const [id, drop] of pendingIds.current) {
      if (lastRef.current >= id) { drop(); pendingIds.current.delete(id); }
    }
  }, [messages]);

  async function sendText() {
    const t = text.trim();
    if (!t || t.length > CHAT_MAX_TEXT) return;
    setText("");
    const ok = await post({ text: t }, { text: t });
    if (!ok) setText(t);
  }

  async function sendImage(file: File) {
    setError("");
    try {
      const prepared = await prepareProof(file);
      return await post({ image: { data: prepared.data } }, { text: "", image: prepared.preview });
    } catch (e) {
      const code = e instanceof Error ? e.message : "";
      setError(code === "not-image" ? (EN ? "Only images can be sent." : "Solo se pueden enviar imágenes.")
        : code === "too-big" ? (EN ? "The image is too big." : "La imagen es demasiado grande.")
        : (EN ? "We couldn't read that image." : "No pudimos leer esa imagen."));
      return false;
    }
  }

  /** Varias imágenes (elegidas, pegadas con Ctrl+V o arrastradas): se envían una por una, en orden. */
  async function sendImages(files: File[]) {
    const imgs = files.filter((f) => f.type.startsWith("image/")).slice(0, MAX_AT_ONCE);
    if (!imgs.length) {
      if (files.length) setError(EN ? "Only images can be sent." : "Solo se pueden enviar imágenes.");
      return;
    }
    for (const f of imgs) if (!(await sendImage(f))) return;
    if (files.length > MAX_AT_ONCE) setError(EN ? `Up to ${MAX_AT_ONCE} images at a time.` : `Hasta ${MAX_AT_ONCE} imágenes a la vez.`);
  }
  const pastedImages = (dt: DataTransfer | null) => [...(dt?.files ?? [])].filter((f) => f.type.startsWith("image/"));
  const [dragging, setDragging] = useState(false);
  // En la PC se recuerda que se puede pegar una captura con Ctrl+V (el chat solo se dibuja en el navegador).
  const [wide] = useState(() => typeof window !== "undefined" && window.matchMedia("(min-width: 640px)").matches);

  // Los Robux pasaron a «Vía Cuenta»: el acceso que envió antes era de otra cuenta, así que falta el de Roblox.
  const askedAgain = Math.max(0, ...messages.filter((m) => m.auto === "via_account").map((m) => m.id));
  const accesses = messages.filter((m) => m.kind === "access" && m.accessAvailable);
  const accessSent = accesses.some((m) => m.id > askedAgain);
  const accessKind: DeliveryKind = askedAgain > 0 && !accessSent && accesses.length > 0 ? "roblox" : kind;
  const lastCustomer = [...messages].reverse().find((m) => m.from === "customer");
  const status = info.status;
  const hours = useServiceHours();
  const open = hours?.open ?? true;

  // La página muestra el avance (paso "Acceso enviado") con lo que sabe el chat.
  const onAccessRef = useRef(onAccessSent);
  useEffect(() => { onAccessRef.current = onAccessSent; }, [onAccessSent]);
  useEffect(() => { onAccessRef.current?.(accessSent); }, [accessSent]);
  const onClubRef = useRef(onClub);
  useEffect(() => { onClubRef.current = onClub; }, [onClub]);
  useEffect(() => { onClubRef.current?.(club); }, [club]);

  // ── Club de Fortnite Global: ¿lo activa él con un código o lo activamos nosotros? ──
  const clubCode = [...messages].reverse().find((m) => m.clubCode)?.clubCode ?? null;
  // Elige mientras el pedido está en curso y aún no envió el acceso. Si ya le llegó un código, se muestra
  // ese código (salvo que después haya elegido que lo activemos nosotros).
  const clubPick = !!club?.option && status === "processing" && !accessSent;
  const [clubBusy, setClubBusy] = useState(false);
  const [clubError, setClubError] = useState("");
  async function chooseClub(choice: "code" | "access") {
    if (clubBusy) return;
    setClubBusy(true); setClubError("");
    const { data, error: err } = await api<{ success: boolean; choice: "code" | "access" }>(`${base}/club`, {
      method: "POST",
      body: JSON.stringify({ choice }),
    });
    setClubBusy(false);
    if (!data?.success) { setClubError(err || (EN ? "Couldn't save your choice. Try again." : "No se pudo guardar tu elección. Inténtalo de nuevo.")); return; }
    setClub((c) => (c ? { ...c, choice } : c));
    if (choice === "access") setShowAccess(true);
  }

  return (
    <section id="chat" className="relative rounded-2xl overflow-hidden flex flex-col" style={{ background:"var(--card)", border:"1px solid var(--border)" }}
      // Pegar (Ctrl+V) o arrastrar capturas al chat: se envían como imagen.
      onPaste={(e) => {
        if (!info.canWrite) return;
        const files = pastedImages(e.clipboardData);
        if (!files.length) return;
        e.preventDefault();
        sendImages(files);
      }}
      onDragOver={(e) => {
        if (!info.canWrite || ![...e.dataTransfer.types].includes("Files")) return;
        e.preventDefault();
        if (!dragging) setDragging(true);
      }}
      onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setDragging(false); }}
      onDrop={(e) => {
        setDragging(false);
        if (!info.canWrite) return;
        const files = pastedImages(e.dataTransfer);
        if (!files.length) return;
        e.preventDefault();
        sendImages(files);
      }}>
      {dragging && (
        <div className="absolute inset-0 z-20 flex items-center justify-center pointer-events-none rounded-2xl"
          style={{ background:"color-mix(in srgb, var(--card) 88%, transparent)", border:"2px dashed var(--primary)" }}>
          <p className="text-sm font-bold flex items-center gap-2" style={{ color:"var(--text)" }}>
            <ImagePlus size={18} /> {EN ? "Drop the images to send them" : "Suelta las imágenes para enviarlas"}
          </p>
        </div>
      )}
      {/* Cabecera: con quién hablas y cuándo responden */}
      <header className="px-4 sm:px-5 py-3 flex items-center gap-3" style={{ borderBottom:"1px solid var(--border)" }}>
        <span className="relative flex-shrink-0">
          <span className="w-10 h-10 rounded-full flex items-center justify-center text-sm font-black"
            style={{ background:"var(--primary)", color:"var(--on-primary)" }}>KS</span>
          <span className="absolute -bottom-0.5 -right-0.5 w-3.5 h-3.5 rounded-full"
            style={{ background: offline || chat.closed ? "#9CA3AF" : open ? "#22C55E" : "#F59E0B", border:"2px solid var(--card)" }} />
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="text-sm font-bold leading-tight" style={{ color:"var(--text)" }}>{EN ? "KidStore support" : "Soporte KidStore"}</h2>
          <p className="text-[11px] leading-snug" style={{ color:"var(--text-subtle)" }}>
            {offline ? (EN ? "Reconnecting…" : "Reconectando…")
              : chat.closed ? (EN ? "Chat closed · you can still read it" : "Chat cerrado · puedes seguir leyéndolo")
              : open ? (EN ? "Online · we usually reply in a few minutes" : "En línea · solemos responder en minutos")
              : hours ? (EN ? `Closed now · we're back ${openingLabel(hours.next, true)}` : `Fuera de horario · volvemos ${openingLabel(hours.next, false)}`) : ""}
          </p>
        </div>
      </header>

      {/* Lo único que el cliente tiene que mirar: qué pasa ahora y qué debe hacer */}
      {loaded && (showAccess
        ? <AccessForm EN={EN} base={base} kind={accessKind} onClose={() => setShowAccess(false)} />
        : status === "delivered"
          ? <DeliveredStep EN={EN} pass={!modes.includes("pass") ? null : kind === "uid" && mode === "pass" ? "only" : "some"} base={base} token={token} state={delivery} chat={chat} onChange={setDelivery}
              onChat={(c) => { setChat(c); setInfo((i) => ({ ...i, canWrite: !c.closed })); }}
              onProblem={() => {
                setText(EN ? "Hi, I have a problem with my order: " : "Hola, tengo un problema con mi pedido: ");
                requestAnimationFrame(() => { const el = inputRef.current; if (el) { el.focus(); el.setSelectionRange(el.value.length, el.value.length); } });
              }} />
          : clubPick && club?.choice !== "access"
          ? <ClubStep EN={EN} choice={club?.choice ?? null} code={clubCode} busy={clubBusy} error={clubError}
              canSendAccess={info.canSendAccess} onChoose={chooseClub} />
          : <NextStep EN={EN} status={status} kind={accessKind} mode={mode} accessSent={accessSent} canSendAccess={info.canSendAccess}
              refund={refund} onAccess={() => setShowAccess(true)} onImage={() => fileRef.current?.click()}
              onClubCode={clubPick ? () => chooseClub("code") : undefined} />)}

      {loaded && invite && showNetInvite({ invite, codePending: club?.codePending, status, chat, delivery, messages }) && <NetInvite EN={EN} kind={invite} />}

      <div ref={listRef} className="px-3 sm:px-4 py-4 space-y-2.5 overflow-y-auto" style={{ minHeight:200, maxHeight:"min(440px, 58vh)", background:"var(--bg)" }}>
        {!loaded && (
          <div className="h-[168px] flex items-center justify-center"><Loader2 size={20} className="animate-spin" style={{ color:"var(--text-subtle)" }} /></div>
        )}
        {messages.map((m, i) => (
          <Bubble key={m.id} m={m} EN={EN} token={token}
            first={m.from !== messages[i - 1]?.from || messages[i - 1]?.kind === "status"}
            seen={m.id === lastCustomer?.id && info.seenByAdmin >= m.id} />
        ))}
        {pending.map((p) => (
          <div key={p.key} className="flex justify-end">
            <div className="max-w-[80%] rounded-2xl rounded-br-md px-3.5 py-2 text-sm opacity-60"
              style={{ background:"var(--primary)", color:"var(--on-primary)" }}>
              {/* eslint-disable-next-line @next/next/no-img-element -- vista previa local (data URL) */}
              {p.image ? <img src={p.image} alt="" className="max-h-48 rounded-lg" /> : <span className="whitespace-pre-wrap break-words">{p.text}</span>}
              <span className="block text-[10px] mt-0.5 text-right opacity-80">{EN ? "Sending…" : "Enviando…"}</span>
            </div>
          </div>
        ))}
      </div>

      <input ref={fileRef} type="file" accept="image/*" multiple className="hidden"
        onChange={(e) => { const fs = [...(e.target.files ?? [])]; e.target.value = ""; if (fs.length) sendImages(fs); }} />

      {info.canWrite ? (
        <div className="p-3 sm:p-4 space-y-2" style={{ borderTop:"1px solid var(--border)" }}>
          {error && <p className="text-xs" style={{ color:"#DC2626" }}>{error}</p>}
          <div className="flex items-end gap-2">
            <button onClick={() => fileRef.current?.click()} title={EN ? "Send image" : "Enviar imagen"}
              aria-label={EN ? "Send image" : "Enviar imagen"}
              className="w-11 h-11 flex-shrink-0 rounded-xl flex items-center justify-center"
              style={{ border:"1px solid var(--border)", color:"var(--text-muted)", background:"var(--bg)" }}>
              <ImagePlus size={18} />
            </button>
            <textarea ref={inputRef} value={text} rows={1} maxLength={CHAT_MAX_TEXT}
              onChange={(e) => setText(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); sendText(); } }}
              placeholder={wide ? (EN ? "Write your message… (Ctrl+V pastes an image)" : "Escribe tu mensaje… (Ctrl+V pega una imagen)")
                : (EN ? "Write your message…" : "Escribe tu mensaje…")}
              className="flex-1 min-w-0 resize-none rounded-xl px-3.5 py-2.5 text-sm outline-none max-h-32"
              style={{ background:"var(--bg)", border:"1px solid var(--border)", color:"var(--text)", fieldSizing:"content" } as React.CSSProperties} />
            <button onClick={sendText} disabled={!text.trim()} title={EN ? "Send" : "Enviar"} aria-label={EN ? "Send" : "Enviar"}
              className="w-11 h-11 flex-shrink-0 rounded-xl flex items-center justify-center disabled:opacity-40"
              style={{ background:"var(--primary)", color:"var(--on-primary)" }}>
              <SendHorizontal size={18} />
            </button>
          </div>
          {status === "processing" && needsAccess(kind) && !(clubPick && club?.choice !== "access") && (
            <p className="text-[11px] flex items-center gap-1.5" style={{ color:"var(--text-subtle)" }}>
              <Lock size={11} className="flex-shrink-0" />
              {EN ? "Don't type passwords here. Use the green secure button." : "No escribas contraseñas aquí. Usa el botón verde seguro."}
            </p>
          )}
        </div>
      ) : (
        <ClosedFooter EN={EN} reason={chat.closed} orderNo={orderNo} refunded={status === "refunded"} />
      )}
    </section>
  );
}

/** Franja fija bajo la cabecera: en qué va el pedido y la única acción que toca ahora. */
function NextStep({ EN, status, kind, mode, accessSent, canSendAccess, refund, onAccess, onImage, onClubCode }: {
  EN: boolean; status: string; kind: DeliveryKind; mode: DirectMode | null; accessSent: boolean; canSendAccess: boolean;
  refund: OrderRefund | null; onAccess: () => void; onImage: () => void;
  /** Club de Fortnite Global: cambiar de opinión y activarlo él mismo con un código. */
  onClubCode?: () => void;
}) {
  type Step = { icon: React.ReactNode; tone: string; title: string; text: string; action?: { label: string; icon: React.ReactNode; onClick: () => void }; link?: { label: string; onClick: () => void } };
  const green = "#059669";
  let st: Step | null = null;

  if (status === "payment_review") {
    st = { icon: <Clock size={18} />, tone: "#7C3AED",
      title: EN ? "We're verifying your payment" : "Estamos verificando tu pago",
      text: EN ? "You don't need to do anything. We'll let you know here (and by email)." : "No tienes que hacer nada. Te avisamos aquí (y por correo)." };
  } else if (status === "processing" && kind === "gift") {
    // Pases: regalo dentro del juego. Sin contraseña; el cliente agrega a un bot y Epic exige 48 h.
    st = { icon: <UserPlus size={18} />, tone: green,
      title: EN ? "Your turn: add one of our bots" : "Tu turno: agrega a uno de nuestros bots",
      text: EN ? "If you haven't yet, add KIDSTORE0001 (or any bot from the \"Add Bots\" tab) as a friend in Fortnite. After 48 h of friendship (Epic's rule) we send you the gift. If you added us earlier, it's today."
               : "Si aún no lo hiciste, agrega como amigo a KIDSTORE0001 (o a cualquier bot de la pestaña «Agregar Bots») en Fortnite. Tras 48 h de amistad (regla de Epic) te enviamos el regalo. Si ya nos tenías agregados, te llega hoy." };
  } else if (status === "processing" && kind === "uid") {
    // Sin contraseña ni acceso (UID, ID de jugador, usuario, Gamepass o grupo de Roblox, código o servidor de Discord):
    // el cliente no tiene que hacer nada.
    st = { icon: <Gamepad2 size={18} />, tone: "var(--primary)",
      title: mode === "group" ? (EN ? "We're sending your Robux from the group" : "Estamos enviando tus Robux desde el grupo")
        : mode === "user" ? (EN ? "We're sending your Robux to your username" : "Estamos enviando los Robux a tu usuario")
        : mode === "pass" ? (EN ? "We're buying your Gamepass" : "Estamos comprando tu Gamepass")
        : mode === "key" ? (EN ? "We're getting your activation link ready" : "Estamos preparando tu link de activación")
        : mode === "server" ? (EN ? "We're boosting your server" : "Estamos aplicando las mejoras a tu servidor")
        : mode === "mixed" ? (EN ? "We're working on your order" : "Ya estamos con tu pedido")
        : (EN ? "We're loading your top-up to your ID" : "Estamos cargando tu recarga a tu ID"),
      text: mode === "key"
        ? (EN ? "You don't need to send anything. We'll leave the link here to activate your Nitro: it's valid for 24 hours, so activate it as soon as you get it. You'll need an active payment method (Discord charges US$0.99 and refunds it right away)."
              : "No tienes que enviarnos nada. Te dejamos aquí el link para activar tu Nitro: vale 24 horas, así que actívalo apenas lo recibas. Necesitarás un método de pago activo (Discord te cobra 0.99 US$ y te los reembolsa de inmediato).")
        : mode === "pass"
        ? (EN ? "Keep it on sale and don't change its price until we tell you. After the purchase, Roblox credits the Robux in about 5 days."
              : "Déjalo a la venta y no le cambies el precio hasta que te avisemos. Después de la compra, Roblox te acredita los Robux en unos 5 días.")
        : mode === "mixed"
        ? (EN ? "We don't need your password. What to know about each product is in our message below."
              : "No necesitamos tu contraseña. Lo que debes saber de cada producto está en nuestro mensaje, aquí abajo.")
        : (EN ? "You don't need to send anything: no password or access. We'll let you know here when it's done."
              : "No tienes que enviarnos nada: ni contraseña ni acceso. Te avisamos aquí cuando esté listo.") };
  } else if (status === "processing" && !accessSent) {
    st = { icon: <KeyRound size={18} />, tone: green,
      title: accessGameName(kind)
        ? (EN ? `Your turn: send us your ${accessGameName(kind)} account access` : `Tu turno: envíanos el acceso a tu cuenta de ${accessGameName(kind)}`)
        : kind === "multi"
        ? (EN ? "Your turn: send us the access to each account" : "Tu turno: envíanos el acceso de cada cuenta")
        : (EN ? "Your turn: send us your account access" : "Tu turno: envíanos el acceso a tu cuenta"),
      text: kind === "multi"
        ? (EN ? "One for each game in your order: send them one at a time. They're encrypted and deleted when we finish."
              : "Una por cada juego de tu pedido: envíalas una por una. Van cifradas y se borran al terminar.")
        : (EN ? "We need it to load your order. It's encrypted and deleted when we finish." : "Lo necesitamos para cargar tu pedido. Va cifrado y se borra al terminar."),
      action: canSendAccess ? { label: EN ? "Send access securely" : "Enviar acceso de forma segura", icon: <Lock size={15} />, onClick: onAccess } : undefined,
      link: onClubCode ? { label: EN ? "I'd rather activate it myself with a code" : "Mejor lo activo yo con un código", onClick: onClubCode } : undefined };
  } else if (status === "processing") {
    st = { icon: <Gamepad2 size={18} />, tone: "var(--primary)",
      title: EN ? "We're loading your order" : "Estamos cargando tu pedido",
      text: EN ? "Keep your email at hand: if you get a verification code, type it below." : "Ten tu correo a mano: si te llega un código de verificación, escríbelo abajo.",
      link: canSendAccess ? { label: EN ? "Send the access again" : "Volver a enviar el acceso", onClick: onAccess } : undefined };
  } else if (status === "rejected") {
    st = { icon: <XCircle size={18} />, tone: "#DC2626",
      title: EN ? "We couldn't confirm your payment" : "No pudimos confirmar tu pago",
      text: EN ? "Send another screenshot showing the amount, date and transaction number." : "Envía otra captura donde se vean el monto, la fecha y el n.º de operación.",
      action: { label: EN ? "Send another screenshot" : "Enviar otra captura", icon: <ImagePlus size={15} />, onClick: onImage } };
  } else if (status === "cancelled") {
    st = { icon: <XCircle size={18} />, tone: "var(--text-subtle)",
      title: EN ? "Order cancelled" : "Pedido cancelado", text: EN ? "If you have questions, message us on WhatsApp." : "Si tienes dudas, escríbenos por WhatsApp." };
  } else if (status === "refunded") {
    const amount = refund ? refundMoney(refund) : "";
    st = { icon: <Undo2 size={18} />, tone: "#BE185D",
      title: EN ? `We refunded you${amount ? ` ${amount}` : ""}` : `Te devolvimos${amount ? ` ${amount}` : " tu dinero"}`,
      text: EN ? "The refund screenshot is in this chat. Depending on your bank or app, it may take a few minutes to show up in your account."
               : "La captura del reembolso está en este chat. Según tu banco o app, puede tardar unos minutos en verse en tu cuenta." };
  }
  if (!st) return null;

  return (
    <div className="px-4 sm:px-5 py-3.5 space-y-3" style={{ borderBottom:"1px solid var(--border)", background:"var(--card)" }}>
      <div className="flex items-start gap-3">
        <span className="w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0"
          style={{ color: st.tone, background:`color-mix(in srgb, ${st.tone} 14%, transparent)` }}>{st.icon}</span>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-bold leading-snug" style={{ color:"var(--text)" }}>{st.title}</p>
          <p className="text-xs leading-snug mt-0.5" style={{ color:"var(--text-muted)" }}>{st.text}</p>
          {st.link && (
            <button onClick={st.link.onClick} className="text-xs font-semibold underline underline-offset-2 mt-1" style={{ color:"var(--text-muted)" }}>
              {st.link.label}
            </button>
          )}
        </div>
      </div>
      {st.action && (
        <button onClick={st.action.onClick}
          className="w-full inline-flex items-center justify-center gap-2 py-3 rounded-xl text-sm font-bold"
          style={{ background: st.tone, color:"#fff" }}>
          {st.action.icon} {st.action.label}
        </button>
      )}
    </div>
  );
}

/**
 * Club de Fortnite Global, tras verificar el pago: el cliente elige cómo activarlo. Con el código, espera a
 * que se lo enviemos aquí y luego lo canjea en kidstoreperu.net (nuestra otra web).
 */
function ClubStep({ EN, choice, code, busy, error, canSendAccess, onChoose }: {
  EN: boolean; choice: "code" | "access" | null; code: string | null; busy: boolean; error: string; canSendAccess: boolean;
  onChoose: (c: "code" | "access") => void;
}) {
  const green = "#059669";
  const wrap = "px-4 sm:px-5 py-3.5 space-y-3";
  const wrapStyle = { borderBottom:"1px solid var(--border)", background:"var(--card)" };
  const icon = (tone: string, el: React.ReactNode) => (
    <span className="w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0"
      style={{ color: tone, background:`color-mix(in srgb, ${tone} 14%, transparent)` }}>{el}</span>
  );
  const err = error && <p role="alert" className="text-xs" style={{ color:"#DC2626" }}>{error}</p>;

  // Ya tiene su código: lo canjea en la otra web.
  if (code) {
    return (
      <div className={wrap} style={wrapStyle}>
        <div className="flex items-start gap-3">
          {icon(green, <Ticket size={18} />)}
          <div className="min-w-0 flex-1">
            <p className="text-sm font-bold leading-snug" style={{ color:"var(--text)" }}>
              {EN ? "Your Crew code is ready: redeem it" : "Tu código del Club está listo: canjéalo"}
            </p>
            <p className="text-xs leading-snug mt-0.5" style={{ color:"var(--text-muted)" }}>
              {EN ? "Tap the button and follow the steps on kidstoreperu.net. It's valid until it's activated. Don't share it."
                  : "Toca el botón y sigue los pasos en kidstoreperu.net. Vale hasta que se active. No lo compartas."}
            </p>
          </div>
        </div>
        <ClubCodeBox code={code} EN={EN} />
        <p className="text-[11px]" style={{ color:"var(--text-subtle)" }}>
          {EN ? "Any problem redeeming it? Write to us below." : "¿Algún problema al canjearlo? Escríbenos aquí abajo."}
        </p>
      </div>
    );
  }

  // Eligió el código: se lo enviamos aquí.
  if (choice === "code") {
    return (
      <div className={wrap} style={wrapStyle}>
        <div className="flex items-start gap-3">
          {icon("var(--primary)", <Clock size={18} />)}
          <div className="min-w-0 flex-1">
            <p className="text-sm font-bold leading-snug" style={{ color:"var(--text)" }}>
              {EN ? "We'll send your code right here" : "Te enviamos tu código aquí mismo"}
            </p>
            <p className="text-xs leading-snug mt-0.5" style={{ color:"var(--text-muted)" }}>
              {EN ? "You don't need to give us your account. As soon as it arrives, you redeem it at kidstoreperu.net."
                  : "No necesitas darnos tu cuenta. Apenas te llegue, lo canjeas en kidstoreperu.net."}
            </p>
            {canSendAccess && (
              <button onClick={() => onChoose("access")} disabled={busy}
                className="text-xs font-semibold underline underline-offset-2 mt-1 disabled:opacity-50" style={{ color:"var(--text-muted)" }}>
                {EN ? "I'd rather you activate it with my account" : "Mejor actívenlo ustedes con mi cuenta"}
              </button>
            )}
          </div>
        </div>
        {err}
      </div>
    );
  }

  // Aún no elige.
  const option = (c: "code" | "access", el: React.ReactNode, title: string, text: string, tone: string) => (
    <button onClick={() => onChoose(c)} disabled={busy || (c === "access" && !canSendAccess)}
      className="w-full text-left rounded-xl p-3 flex items-start gap-3 transition-all hover:-translate-y-0.5 disabled:opacity-50 disabled:hover:translate-y-0"
      style={{ border:`1.5px solid color-mix(in srgb, ${tone} 45%, var(--border))`, background:`color-mix(in srgb, ${tone} 6%, var(--card))` }}>
      {icon(tone, el)}
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-bold leading-snug" style={{ color:"var(--text)" }}>{title}</span>
        <span className="block text-xs leading-snug mt-0.5" style={{ color:"var(--text-muted)" }}>{text}</span>
      </span>
    </button>
  );
  return (
    <div className={wrap} style={wrapStyle}>
      <div>
        <p className="text-sm font-bold leading-snug" style={{ color:"var(--text)" }}>
          {EN ? "Your turn: choose how to activate your Fortnite Crew" : "Tu turno: elige cómo activar tu Club de Fortnite"}
        </p>
        <p className="text-xs leading-snug mt-0.5" style={{ color:"var(--text-muted)" }}>
          {EN ? "Your payment is confirmed. Pick one option:" : "Tu pago ya está confirmado. Elige una opción:"}
        </p>
      </div>
      <div className="grid gap-2 sm:grid-cols-2">
        {option("code", busy ? <Loader2 size={18} className="animate-spin" /> : <Ticket size={18} />,
          EN ? "I'll activate it myself" : "Lo activo yo mismo",
          EN ? "We send you a code here and you redeem it at kidstoreperu.net. You don't give us your account."
             : "Te enviamos un código aquí y lo canjeas en kidstoreperu.net. No nos das tu cuenta.", green)}
        {option("access", <Lock size={18} />,
          EN ? "You activate it for me" : "Actívenlo ustedes",
          EN ? "You send us your Epic Games account access securely (encrypted, deleted when we finish)."
             : "Nos envías el acceso a tu cuenta de Epic Games de forma segura (cifrado y se borra al terminar).", "var(--primary)")}
      </div>
      {err}
    </div>
  );
}

/** El código del Club con botones para copiarlo y canjearlo en kidstoreperu.net. */
function ClubCodeBox({ code, EN, compact = false }: { code: string; EN: boolean; compact?: boolean }) {
  const [copied, setCopied] = useState(false);
  async function copy() {
    try { await navigator.clipboard.writeText(code); setCopied(true); setTimeout(() => setCopied(false), 1800); } catch { /* sin permiso */ }
  }
  return (
    <div className={compact ? "space-y-2" : "flex flex-col sm:flex-row gap-2"}>
      <div className="flex-1 min-w-0 flex items-center gap-2 rounded-xl px-3 py-2"
        style={{ background:"var(--bg)", border:"1px dashed var(--border)", color:"var(--text)" }}>
        <span className="flex-1 min-w-0 font-mono font-black tracking-wider text-[15px] break-all" translate="no">{code}</span>
        <button type="button" onClick={copy} className="flex-shrink-0 inline-flex items-center gap-1 text-xs font-bold px-2 py-1 rounded-lg"
          style={{ color:"var(--text-muted)", border:"1px solid var(--border)" }} aria-label={EN ? "Copy code" : "Copiar código"}>
          {copied ? <Check size={13} /> : <Copy size={13} />} {copied ? (EN ? "Copied" : "Copiado") : (EN ? "Copy" : "Copiar")}
        </button>
      </div>
      <a href={clubRedeemUrl(code)} target="_blank" rel="noopener noreferrer"
        className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-bold"
        style={{ background:"#059669", color:"#fff" }}>
        <Ticket size={15} /> {EN ? "Redeem my code" : "Canjear mi código"} <ExternalLink size={13} className="opacity-80" />
      </a>
    </div>
  );
}

/** Prueba de Discord Nitro: el link de activación con su botón, «Copiar» y los pasos. */
function NitroLinkCard({ url, EN }: { url: string; EN: boolean }) {
  const [copied, setCopied] = useState(false);
  async function copy() {
    try { await navigator.clipboard.writeText(url); setCopied(true); setTimeout(() => setCopied(false), 1800); } catch { /* sin permiso */ }
  }
  return (
    <span className="block min-w-[220px] space-y-2.5">
      <span className="block text-[13px] font-bold">🔗 {EN ? "Your link to activate Discord Nitro (3 months)" : "Tu link para activar Discord Nitro (3 meses)"}</span>
      <a href={url} target="_blank" rel="noopener noreferrer nofollow"
        className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-bold"
        style={{ background:"#5865F2", color:"#fff" }}>
        <ExternalLink size={15} /> {EN ? "Activate my Nitro" : "Activar mi Nitro"}
      </a>
      <span className="flex items-center gap-2 rounded-xl px-3 py-1.5" style={{ background:"var(--bg)", border:"1px dashed var(--border)" }}>
        <span className="flex-1 min-w-0 font-mono text-[11px] break-all opacity-80" translate="no">{url}</span>
        <button type="button" onClick={copy} className="flex-shrink-0 inline-flex items-center gap-1 text-xs font-bold px-2 py-1 rounded-lg"
          style={{ color:"var(--text-muted)", border:"1px solid var(--border)" }} aria-label={EN ? "Copy link" : "Copiar link"}>
          {copied ? <Check size={13} /> : <Copy size={13} />} {copied ? (EN ? "Copied" : "Copiado") : (EN ? "Copy" : "Copiar")}
        </button>
      </span>
      <span className="block text-[12px] font-bold">{EN ? "How to activate it" : "Cómo activarlo"}</span>
      <ol className="space-y-1.5 text-[12px] leading-snug">
        {NITRO_STEPS[EN ? "EN" : "ES"].map((s, i) => (
          <li key={i} className="flex gap-2">
            <span className="w-5 h-5 flex-shrink-0 rounded-full flex items-center justify-center text-[11px] font-black" style={{ background:"#5865F2", color:"#fff" }}>{i + 1}</span>
            <span className="pt-0.5">{s}</span>
          </li>
        ))}
      </ol>
      <span className="block space-y-0.5 text-[11px] leading-snug opacity-80">
        {NITRO_RULES[EN ? "EN" : "ES"].map((r, i) => <span key={i} className={`block ${i === 0 ? "font-bold" : ""}`}>{r}</span>)}
      </span>
    </span>
  );
}

/**
 * Pedido ya recibido (regalo de la tienda, pavos, paquete o Club): invitación a comprar la próxima vez en la web
 * automática (lib/netInvite.ts decide cuándo).
 * Va debajo de la reseña y con colores suaves, para que «Enviar reseña» siga siendo lo principal.
 */
function NetInvite({ EN, kind }: { EN: boolean; kind: NetInviteKind }) {
  const t = NET_INVITE[EN ? "EN" : "ES"][kind];
  const link = NET_INVITE_LINK[kind];
  const warn = kind === "club"; // si compra otro con uno activo, lo pierde: es un aviso, no una ventaja
  return (
    <aside className="px-4 sm:px-5 py-3.5 flex items-start gap-3"
      style={{ borderBottom:"1px solid var(--border)", background:"var(--card)" }}>
      <span className="w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0"
        style={{ color:"var(--primary)", background:"color-mix(in srgb, var(--primary) 14%, transparent)" }}><Zap size={18} /></span>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-bold leading-snug" style={{ color:"var(--text)" }}>{t.title}</p>
        <p className="text-xs leading-relaxed mt-0.5" style={{ color:"var(--text-muted)" }}>{t.text}</p>
        <p className="text-xs leading-relaxed mt-1.5 font-semibold flex items-start gap-1.5" style={{ color:"var(--text)" }}>
          {warn ? <AlertTriangle size={14} className="mt-[3px] flex-shrink-0" style={{ color:"#D97706" }} />
            : <Check size={14} className="mt-[3px] flex-shrink-0" style={{ color:"#059669" }} />} {t.point}
        </p>
        <a href={netUrl(link.path, link.campaign)} target="_blank" rel="noopener"
          className="mt-2.5 w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl text-sm font-bold"
          style={{ border:"1px solid var(--border)", color:"var(--primary)" }}>
          {t.cta} <ExternalLink size={14} />
        </a>
        <p className="text-[11px] leading-snug mt-2" style={{ color:"var(--text-muted)" }}>{t.note}</p>
      </div>
    </aside>
  );
}

/**
 * Pedido entregado: 1) el cliente confirma que lo recibió (o avisa de un problema), 2) deja una
 * reseña con estrellas, comentario opcional y la captura de la entrega, 3) gracias.
 */
function DeliveredStep({ EN, pass, base, token, state, chat, onChange, onChat, onProblem }: {
  EN: boolean;
  /** Robux por Gamepass (solos o con otros productos): al entregar quedan pendientes; llegan en unos 5 días. */
  pass: "only" | "some" | null;
  base: string; token: string; state: ChatDeliveryState; chat: ChatInfo;
  onChange: (s: ChatDeliveryState) => void; onChat: (c: ChatInfo) => void; onProblem: () => void;
}) {
  const green = "#059669";
  const laterKey = `ks-review-later:${token}`;
  // "Ahora no" se recuerda en este navegador (el chat solo se muestra en el cliente).
  const [later, setLater] = useState(() => { try { return localStorage.getItem(laterKey) === "1"; } catch { return false; } });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function markReceived() {
    setBusy(true); setError("");
    const { data, error: err } = await api<{ success: boolean }>(`${base}/received`, { method: "POST" });
    setBusy(false);
    if (data?.success) {
      onChange({ ...state, received: true });
      // Confirmar la recepción cierra el chat (salvo que el equipo lo haya reabierto).
      if (chat.state !== "open" || chat.problem) onChat({ ...chat, closed: "received", state: "auto", problem: false });
    } else setError(EN ? "Couldn't save. Try again." : (err || "No se pudo guardar. Inténtalo de nuevo."));
  }

  // "Tengo un problema": el chat queda abierto hasta que el equipo lo resuelva.
  async function reportProblem() {
    setBusy(true); setError("");
    const { data, error: err } = await api<{ success: boolean }>(`${base}/problem`, { method: "POST" });
    setBusy(false);
    if (data?.success) { onChat({ closed: null, state: "open", problem: true }); onProblem(); }
    else setError(EN ? "Couldn't save. Try again." : (err || "No se pudo guardar. Inténtalo de nuevo."));
  }

  const wrap = (children: React.ReactNode) => (
    <div className="px-4 sm:px-5 py-3.5 space-y-3" style={{ borderBottom:"1px solid var(--border)", background:"var(--card)" }}>{children}</div>
  );
  const head = (icon: React.ReactNode, tone: string, title: string, text?: React.ReactNode) => (
    <div className="flex items-start gap-3">
      <span className="w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0"
        style={{ color: tone, background:`color-mix(in srgb, ${tone} 14%, transparent)` }}>{icon}</span>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-bold leading-snug" style={{ color:"var(--text)" }}>{title}</p>
        {text && <div className="text-xs leading-snug mt-0.5" style={{ color:"var(--text-muted)" }}>{text}</div>}
      </div>
    </div>
  );

  // 3) Ya dejó su reseña (si se lo volvimos a entregar después, primero se le pregunta si ahora sí lo recibió)
  if (state.review && (state.received || chat.closed)) {
    const r = state.review;
    return wrap(head(<CheckCircle2 size={18} />, green, EN ? "Thanks for your review! 💜" : "¡Gracias por tu reseña! 💜", (
      <>
        <Stars value={r.rating} size={14} />
        <span className="block mt-1">
          {r.status === "approved" ? (EN ? "It's already published on our website." : "Ya está publicada en nuestra web.")
            : !r.consent ? (EN ? "Only our team will see it." : "Solo la verá nuestro equipo.")
            : r.status === "hidden" ? (EN ? "Our team read it. Thanks!" : "Nuestro equipo ya la leyó. ¡Gracias!")
            : (EN ? "We'll review it before publishing it." : "La revisamos antes de publicarla.")}
        </span>
      </>
    )));
  }

  // 1b) Avisó de un problema: lo atendemos por el chat; cuando esté resuelto, confirma.
  if (!state.received && chat.problem) {
    return wrap(<>
      {head(<MessageCircleWarning size={18} />, "#D97706", EN ? "We're on it 🛠️" : "Te estamos ayudando 🛠️",
        EN ? "Tell us below what happened and we'll reply right here." : "Cuéntanos abajo qué pasó y te respondemos aquí mismo.")}
      {error && <p className="text-xs" style={{ color:"#DC2626" }}>{error}</p>}
      <button onClick={markReceived} disabled={busy}
        className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-xl text-sm font-semibold disabled:opacity-60"
        style={{ border:`1px solid ${green}`, color: green, background:"transparent" }}>
        {busy ? <Loader2 size={15} className="animate-spin" /> : <CheckCircle2 size={15} />}
        {EN ? "All good now, I got it" : "Ya está todo bien, lo recibí"}
      </button>
    </>);
  }

  // 1) ¿Lo recibió? (si el chat ya se cerró por tiempo, se pasa directo a la reseña)
  if (!state.received && !chat.closed) {
    return wrap(<>
      {pass === "only"
        ? head(<PartyPopper size={18} />, green, EN ? "We bought your Gamepass! Can you see it?" : "¡Compramos tu Gamepass! ¿Ya lo ves?",
            EN ? "The Robux show as pending on Roblox (Transactions) and are credited in about 5 days." : "En Roblox (Transacciones) los Robux aparecen como pendientes y se acreditan en unos 5 días.")
        : head(<PartyPopper size={18} />, green, EN ? "Order delivered! Did you get it?" : "¡Pedido entregado! ¿Ya lo recibiste?",
            (EN ? "Check your account and confirm it here." : "Revisa tu cuenta y confírmanoslo aquí.")
            + (pass ? (EN ? " The Robux from your Gamepass are credited in about 5 days." : " Los Robux de tu Gamepass se acreditan en unos 5 días.") : ""))}
      {error && <p className="text-xs" style={{ color:"#DC2626" }}>{error}</p>}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        <button onClick={markReceived} disabled={busy}
          className="inline-flex items-center justify-center gap-2 py-3 rounded-xl text-sm font-bold disabled:opacity-60"
          style={{ background: green, color:"#fff" }}>
          {busy ? <Loader2 size={15} className="animate-spin" /> : <CheckCircle2 size={15} />}
          {pass === "only" ? (EN ? "Yes, I see it" : "Sí, ya lo veo") : EN ? "Yes, I got it" : "Sí, ya lo recibí"}
        </button>
        <button onClick={reportProblem} disabled={busy}
          className="inline-flex items-center justify-center gap-2 py-3 rounded-xl text-sm font-semibold disabled:opacity-60"
          style={{ border:"1px solid var(--border)", color:"var(--text-muted)", background:"var(--bg)" }}>
          <MessageCircleWarning size={15} /> {EN ? "I have a problem" : "Tengo un problema"}
        </button>
      </div>
    </>);
  }

  // 2) Reseña (o la pospuso)
  if (later) {
    return wrap(<div className="flex items-center gap-3">
      <span className="flex-1 min-w-0">{head(<CheckCircle2 size={18} />, green, EN ? "Order completed ✅" : "Pedido completado ✅")}</span>
      <button onClick={() => { setLater(false); try { localStorage.removeItem(laterKey); } catch { /* */ } }}
        className="flex-shrink-0 inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold"
        style={{ border:"1px solid var(--border)", color:"var(--text)" }}>
        <Star size={13} style={{ color:"#F59E0B" }} /> {EN ? "Leave a review" : "Dejar reseña"}
      </button>
    </div>);
  }
  return wrap(<ReviewForm EN={EN} base={base} token={token} shot={state.deliveryShot}
    onDone={(review) => onChange({ ...state, received: true, review })}
    onLater={() => { setLater(true); try { localStorage.setItem(laterKey, "1"); } catch { /* */ } }} />);
}

function ReviewForm({ EN, base, token, shot, onDone, onLater }: {
  EN: boolean; base: string; token: string; shot: number | null;
  onDone: (r: NonNullable<ChatDeliveryState["review"]>) => void; onLater: () => void;
}) {
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState("");
  const [withImage, setWithImage] = useState(true);
  const [consent, setConsent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const shotUrl = shot ? `${API_URL}/orders/track/${encodeURIComponent(token)}/messages/${shot}/image` : null;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!rating) { setError(EN ? "Choose from 1 to 5 stars." : "Elige de 1 a 5 estrellas."); return; }
    setBusy(true); setError("");
    const body = { rating, comment: comment.trim(), includeImage: !!shotUrl && withImage, consent };
    const { data, error: err } = await api<{ success: boolean; status?: string }>(`${base}/review`, { method: "POST", body: JSON.stringify(body) });
    setBusy(false);
    // Si aceptó publicarla sale sola en la web (salvo que se retenga para revisarla).
    if (data?.success) onDone({ rating, comment: body.comment, consent, status: (data.status as OrderReview["status"] | undefined) ?? (consent ? "approved" : "private"), withImage: body.includeImage });
    else setError(EN ? "Couldn't send your review. Try again." : (err || "No se pudo enviar tu reseña. Inténtalo de nuevo."));
  }

  return (
    <form onSubmit={submit} className="space-y-3">
      <div>
        <p className="text-sm font-bold leading-snug" style={{ color:"var(--text)" }}>
          {EN ? "How was your purchase? ⭐" : "¿Qué tal tu compra? ⭐"}
        </p>
        <p className="text-xs leading-snug mt-0.5" style={{ color:"var(--text-muted)" }}>
          {EN ? "Your review helps other gamers buy with confidence." : "Tu reseña ayuda a otros gamers a comprar con confianza."}
        </p>
      </div>

      <Stars value={rating} onChange={setRating} size={30} EN={EN} />

      <div>
        <textarea value={comment} onChange={(e) => setComment(e.target.value)} maxLength={REVIEW_MAX_COMMENT} rows={2}
          placeholder={EN ? "Tell us how it went (optional)" : "Cuéntanos cómo te fue (opcional)"}
          className="w-full resize-none rounded-xl px-3.5 py-2.5 text-sm outline-none"
          style={{ background:"var(--bg)", border:"1px solid var(--border)", color:"var(--text)" }} />
        {comment.length > REVIEW_MAX_COMMENT - 80 && (
          <p className="text-[10px] text-right" style={{ color:"var(--text-subtle)" }}>{comment.length}/{REVIEW_MAX_COMMENT}</p>
        )}
      </div>

      {shotUrl && (
        <label className="flex items-center gap-3 p-2 rounded-xl cursor-pointer" style={{ border:"1px solid var(--border)", background:"var(--bg)" }}>
          {/* eslint-disable-next-line @next/next/no-img-element -- imagen privada del pedido */}
          <img src={shotUrl} alt="" className={`w-16 h-16 object-cover rounded-lg flex-shrink-0 transition-opacity ${withImage ? "" : "opacity-40"}`} />
          <span className="flex-1 min-w-0 text-xs leading-snug" style={{ color:"var(--text)" }}>
            <strong className="block">{EN ? "Add the delivery screenshot" : "Agregar la captura de la entrega"}</strong>
            <span style={{ color:"var(--text-muted)" }}>{EN ? "The one we sent you when we delivered." : "La que te enviamos al entregar tu pedido."}</span>
          </span>
          <input type="checkbox" checked={withImage} onChange={(e) => setWithImage(e.target.checked)} className="w-4 h-4 flex-shrink-0 accent-[var(--primary)]" />
        </label>
      )}

      <label className="flex items-start gap-2 text-xs leading-snug cursor-pointer" style={{ color:"var(--text-muted)" }}>
        <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} className="w-4 h-4 mt-px flex-shrink-0 accent-[var(--primary)]" />
        <span>
          {EN ? "KidStore may publish my review on its website, showing only my first name and last initial."
              : "Acepto que KidStore publique mi reseña en su web, mostrando solo mi nombre y la inicial de mi apellido."}
        </span>
      </label>

      {error && <p className="text-xs" style={{ color:"#DC2626" }}>{error}</p>}
      <div className="flex items-center gap-2">
        <button type="submit" disabled={busy || !rating}
          className="flex-1 inline-flex items-center justify-center gap-2 py-3 rounded-xl text-sm font-bold disabled:opacity-50"
          style={{ background:"var(--primary)", color:"var(--on-primary)" }}>
          {busy ? <Loader2 size={15} className="animate-spin" /> : <Star size={15} />}
          {EN ? "Send review" : "Enviar reseña"}
        </button>
        <button type="button" onClick={onLater} className="px-3 py-3 rounded-xl text-xs font-semibold" style={{ color:"var(--text-subtle)" }}>
          {EN ? "Not now" : "Ahora no"}
        </button>
      </div>
    </form>
  );
}

/** Chat cerrado: se puede leer todo; para algo nuevo, WhatsApp con el número de pedido. */
function ClosedFooter({ EN, reason, orderNo, refunded }: { EN: boolean; reason: ChatInfo["closed"]; orderNo: string; refunded?: boolean }) {
  const done = reason !== "cancelled";
  const msg = EN ? `Hi! I have a question about my KidStore order${orderNo ? ` #${orderNo}` : ""}.`
                 : `¡Hola! Tengo una consulta sobre mi pedido${orderNo ? ` #${orderNo}` : ""} de KidStore.`;
  return (
    <div className="p-4 space-y-2.5 text-center" style={{ borderTop:"1px solid var(--border)" }}>
      <p className="text-xs flex items-center justify-center gap-1.5" style={{ color:"var(--text-muted)" }}>
        <Lock size={12} />
        {refunded ? (EN ? "Refund sent ✅ · This chat is closed." : "Reembolso hecho ✅ · Este chat se cerró.")
          : done ? (EN ? "Order completed ✅ · This chat is closed." : "Pedido completado ✅ · Este chat se cerró.")
              : (EN ? "This order was cancelled. This chat is closed." : "Este pedido fue cancelado. Este chat está cerrado.")}
      </p>
      <a href={whatsappLink(msg)} target="_blank" rel="noopener noreferrer"
        className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold"
        style={{ border:"1px solid rgba(37,211,102,0.5)", color:"#16A34A", background:"rgba(37,211,102,0.08)" }}>
        <MessageCircleWarning size={15} /> {EN ? "Any problem? Message us on WhatsApp" : "¿Algún problema? Escríbenos por WhatsApp"}
      </a>
    </div>
  );
}

function Bubble({ m, EN, token, seen, first }: { m: ChatMessage; EN: boolean; token: string; seen: boolean; first: boolean }) {
  // "Comprobante recibido" ya lo dicen la franja de arriba y el saludo automático.
  if (m.kind === "status" && m.status === "payment_review") return null;
  if (m.kind === "status") {
    const s = statusLine(m.status, EN, m.rating);
    if (m.status === "received") s.text = EN ? "You confirmed you received it" : "Confirmaste que lo recibiste";
    if (m.status === "problem") s.text = EN ? "You reported a problem" : "Reportaste un problema";
    if (m.status === "club_code") s.text = EN ? "You chose to activate it yourself with a code" : "Elegiste activarlo tú mismo con un código";
    if (m.status === "club_access") s.text = EN ? "You chose that we activate it with your account" : "Elegiste que lo activemos con tu cuenta";
    const color = m.status === "refunded" ? "#BE185D" : s.tone === "ok" ? "#047857" : s.tone === "bad" ? "#B91C1C" : "var(--text-muted)";
    return (
      <div className="flex items-center gap-2 py-1.5" role="separator">
        <span className="flex-1 h-px" style={{ background:"var(--border)" }} />
        <span className="max-w-[85%] text-center text-[11px] font-semibold" style={{ color }}>
          {s.icon} {s.text}{m.amount != null ? ` · ${refundMoney({ amount: m.amount, currency: m.currency })}` : ""}{m.note ? ` — ${m.note}` : ""} <span className="font-normal opacity-70">· {chatTime(m.at, EN)}</span>
        </span>
        <span className="flex-1 h-px" style={{ background:"var(--border)" }} />
      </div>
    );
  }

  const mine = m.from === "customer";
  const imgUrl = `${API_URL}/orders/track/${encodeURIComponent(token)}/messages/${m.id}/image`;
  return (
    <div className={`flex items-end gap-2 ${mine ? "justify-end" : "justify-start"} ${first ? "pt-1" : ""}`}>
      {!mine && (
        <span className="w-7 h-7 rounded-full flex-shrink-0 flex items-center justify-center text-[10px] font-black"
          style={first ? { background:"var(--primary)", color:"var(--on-primary)" } : { visibility:"hidden" }}>KS</span>
      )}
      <div className={`max-w-[80%] rounded-2xl px-3.5 py-2 text-sm leading-relaxed ${mine ? "rounded-br-md" : "rounded-bl-md"}`}
        style={mine ? { background:"var(--primary)", color:"var(--on-primary)" }
                    : { background:"var(--card)", color:"var(--text)", border:"1px solid var(--border)" }}>
        {!mine && first && <span className="block text-[11px] font-bold mb-0.5" style={{ color:"var(--primary)" }}>KidStore</span>}
        {m.kind === "access" ? (
          <span className="flex items-start gap-2">
            <Lock size={15} className="mt-0.5 flex-shrink-0" />
            <span>
              <strong className="block">{EN ? "Account access sent" : "Acceso a tu cuenta enviado"}</strong>
              <span className="text-xs opacity-85">
                {m.accessAvailable ? (EN ? "Encrypted. It's deleted automatically when your order ends." : "Cifrado. Se borra solo al terminar tu pedido.")
                                   : (EN ? "Already deleted." : "Ya se borró.")}
              </span>
            </span>
          </span>
        ) : m.kind === "image" ? (
          <a href={imgUrl} target="_blank" rel="noopener noreferrer" className="block">
            {m.proof && <span className="block text-[11px] font-semibold mb-1 opacity-90">🧾 {EN ? "Your payment proof" : "Tu comprobante de pago"}</span>}
            {m.delivery && <span className="block text-[11px] font-semibold mb-1" style={{ color:"#059669" }}>📸 {EN ? "Your delivery" : "Captura de tu entrega"}</span>}
            {m.refund && <span className="block text-[11px] font-semibold mb-1" style={{ color:"#BE185D" }}>💸 {EN ? "Your refund" : "Captura de tu reembolso"}</span>}
            {/* eslint-disable-next-line @next/next/no-img-element -- imagen privada del pedido */}
            <img src={imgUrl} alt={EN ? "Image" : "Imagen"} loading="lazy" className="max-h-60 max-w-full h-auto rounded-lg" />
            {m.text && <span className="block mt-1 whitespace-pre-wrap break-words">{m.text}</span>}
          </a>
        ) : m.activationLink && !mine ? (
          <NitroLinkCard url={m.activationLink} EN={EN} />
        ) : m.clubCode && !mine ? (
          <span className="block min-w-[220px] space-y-2">
            <span className="block text-[13px] font-bold">🎟️ {EN ? "Your Fortnite Crew code" : "Tu código del Club de Fortnite"}</span>
            <ClubCodeBox code={m.clubCode} EN={EN} compact />
            <span className="block text-[11px] opacity-80">{EN ? "It's valid until it's activated. Don't share it." : "Vale hasta que se active. No lo compartas."}</span>
          </span>
        ) : (
          <span className="whitespace-pre-wrap break-words">{mine ? m.text : <TeamText text={m.text ?? ""} />}</span>
        )}
        <span className="block text-[10px] mt-0.5 text-right opacity-70">
          {chatTime(m.at, EN)}{seen ? ` · ${EN ? "Seen" : "Visto"} ✓✓` : ""}
        </span>
      </div>
    </div>
  );
}

/** Mensaje del equipo: los enlaces (p. ej. el link de activación del Nitro) se pueden tocar. */
function TeamText({ text }: { text: string }) {
  const parts = text.split(/(https?:\/\/[^\s<>"]+|\bkidstoreperu\.net\/[a-z]+)/g);
  return <>{parts.map((part, i) => {
    if (i % 2 === 0) return part;
    const [, url, tail] = part.match(/^(.*?)([.,;:!?)\]]*)$/) ?? [part, part, ""];
    const own = !url.startsWith("http"); // nuestra otra web se escribe sin https para que se lea mejor
    const href = own ? `https://www.${url}?utm_source=chat` : url;
    return <span key={i}><a href={href} target="_blank" rel="noopener noreferrer nofollow"
      className={`font-semibold underline underline-offset-2 ${own ? "whitespace-nowrap" : "break-all"}`} style={{ color: "var(--primary)" }}>{url}</a>{tail}</span>;
  })}</>;
}

function AccessForm({ EN, base, kind, onClose }: { EN: boolean; base: string; kind: DeliveryKind; onClose: () => void }) {
  const [login, setLogin] = useState("");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!login.trim() || !password) return;
    setBusy(true);
    setError("");
    const { data, error: err } = await api<{ success: boolean }>(`${base}/access`, {
      method: "POST",
      body: JSON.stringify({ login: login.trim(), password }),
    });
    setBusy(false);
    if (!data?.success) { setError(EN ? "Couldn't send. Try again." : (err || "No se pudo enviar. Inténtalo de nuevo.")); return; }
    setPassword("");
    onClose();
  }

  const field = { background:"var(--bg)", border:"1px solid var(--border)", color:"var(--text)" };
  return (
    <form onSubmit={submit} autoComplete="off" className="m-3 sm:m-4 rounded-xl p-4 space-y-3"
      style={{ background:"var(--card)", border:"1.5px solid rgba(5,150,105,0.45)" }}>
      <div className="flex items-start gap-2">
        <Lock size={16} className="mt-0.5 flex-shrink-0" style={{ color:"#059669" }} />
        <div className="flex-1">
          <p className="text-sm font-bold" style={{ color:"var(--text)" }}>
            {accessGameName(kind)
              ? (EN ? `Access to your ${accessGameName(kind)} account` : `Acceso a tu cuenta de ${accessGameName(kind)}`)
              : (EN ? "Access to your account" : "Acceso a tu cuenta")}
          </p>
          <p className="text-[11px] leading-snug mt-0.5" style={{ color:"var(--text-muted)" }}>
            {EN ? "It's stored encrypted, only our team sees it and it's deleted automatically when your order ends (max. 24 h). If you get a verification code, send it in the chat."
                : "Se guarda cifrado, solo lo ve nuestro equipo y se borra solo al terminar tu pedido (máx. 24 h). Si te llega un código de verificación, mándalo por el chat."}
          </p>
        </div>
        <button type="button" onClick={onClose} title={EN ? "Close" : "Cerrar"} style={{ color:"var(--text-subtle)" }}><X size={16} /></button>
      </div>
      <label className="block">
        <span className="text-[11px] font-semibold" style={{ color:"var(--text-muted)" }}>{EN ? "Email or username" : "Correo o usuario"}</span>
        <input value={login} onChange={(e) => setLogin(e.target.value)} maxLength={200} autoComplete="off" spellCheck={false}
          name="ks-account-login" className="mt-1 w-full rounded-lg px-3 py-2.5 text-sm outline-none" style={field} />
      </label>
      <label className="block">
        <span className="text-[11px] font-semibold" style={{ color:"var(--text-muted)" }}>{EN ? "Password" : "Contraseña"}</span>
        <span className="mt-1 flex items-center rounded-lg" style={field}>
          <input value={password} onChange={(e) => setPassword(e.target.value)} maxLength={200}
            type={show ? "text" : "password"} autoComplete="new-password" name="ks-account-secret" data-1p-ignore data-lpignore="true"
            className="flex-1 min-w-0 bg-transparent px-3 py-2.5 text-sm outline-none" style={{ color:"var(--text)" }} />
          <button type="button" onClick={() => setShow((v) => !v)} className="px-3" style={{ color:"var(--text-subtle)" }}
            title={show ? (EN ? "Hide" : "Ocultar") : (EN ? "Show" : "Mostrar")}>
            {show ? <EyeOff size={16} /> : <Eye size={16} />}
          </button>
        </span>
      </label>
      {error && <p className="text-xs" style={{ color:"#DC2626" }}>{error}</p>}
      <button type="submit" disabled={busy || !login.trim() || !password}
        className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-xl text-sm font-bold disabled:opacity-50"
        style={{ background:"#059669", color:"#fff" }}>
        {busy ? <Loader2 size={15} className="animate-spin" /> : <Lock size={15} />} {EN ? "Send securely" : "Enviar de forma segura"}
      </button>
    </form>
  );
}
