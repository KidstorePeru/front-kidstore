"use client";
// Un pedido: en qué va, qué toca hacer, el chat y los datos. En la computadora el chat va a la izquierda y se queda a la
// vista; en el celular va justo debajo de «qué sigue» y los datos quedan plegados.
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { BellRing, Bookmark, CircleHelp, ImagePlus, Lock, MessageCircle, ShoppingBag, Store, Ticket } from "lucide-react";
import { whatsappLink } from "@/config/site";
import { useAuth } from "@/context/AuthContext";
import { api } from "@/lib/api";
import { showNetInvite } from "@/lib/netInvite";
import type { OrderRefund } from "@/lib/orderChat";
import { deliveryKind, directMode, needsAccess, netInviteKind } from "@/lib/paymentProof";
import { customerReplies } from "./chat/quickReplies";
import type { OrderChatData } from "./chat/useOrderChat";
import AccessDialog from "./AccessDialog";
import ClubStep from "./ClubStep";
import DeliveredStep from "./DeliveredStep";
import NetInvite from "./NetInvite";
import NextStep, { buildStep, NoChatStep, type StepDo } from "./NextStep";
import OrderChat, { type ChatHandle } from "./OrderChat";
import { CopyLink, Fold, SaveLink } from "./OrderExtras";
import OrderItems, { money } from "./OrderItems";
import { ProgressBar, ProgressLine, progressSteps } from "./OrderProgress";
import { canAskPush, PushAsk, PushSettings, useOrderPush } from "./OrderPushOptIn";
import StatusPill from "./StatusPill";

export interface TrackedOrder {
  orderId: number;
  total: number;
  currency: string;
  paymentMethod: string;
  status: string;
  statusNote: string | null;
  /** Reembolsado: cuánto y cuándo (la captura está en el chat). */
  refund?: OrderRefund | null;
  hasProof: boolean;
  name: string;
  platform: string | null;
  createdAt: string;
  updatedAt: string;
  items: {
    id: string; name: string; price: number; quantity: number; image: string;
    /** A qué cuenta va (usuario, UID, servidor), si el servidor lo manda. */
    details?: Record<string, string>;
  }[];
}

export default function OrderView({ order, chat, token, isNew, EN, full, onFull }: {
  order: TrackedOrder;
  /** null = pedido sin chat (hecho antes o por WhatsApp). */
  chat: OrderChatData | null;
  token: string; isNew: boolean; EN: boolean; full: boolean; onFull: (full: boolean) => void;
}) {
  const { user, loading: authLoading } = useAuth();
  const guest = !authLoading && !user;
  const push = useOrderPush(token, EN);
  const chatRef = useRef<ChatHandle>(null);
  const stepRef = useRef<HTMLDivElement>(null);
  const base = `/orders/track/${encodeURIComponent(token)}`;

  // El chat sabe el estado al instante; hasta que carga vale el del pedido.
  const status = chat?.order?.status ?? order.status;
  const note = chat?.order ? chat.order.statusNote : order.statusNote;
  const refund = (chat?.order ? chat.order.refund : order.refund) ?? null;
  const loaded = chat?.loaded ?? false;

  const ids = order.items.map((i) => i.id);
  const kind = chat && loaded ? chat.accessKind : deliveryKind(ids);
  const mode = chat && loaded ? chat.mode : directMode(ids);
  const club = chat?.club ?? null;
  const accessSent = chat?.accessSent ?? false;
  const newProof = !!chat?.newProof;
  // Club de Fortnite Global: elige mientras el pedido está en curso y aún no envió el acceso.
  const clubPick = !!club?.option && status === "processing" && !accessSent;

  // ── Acciones ──────────────────────────────────────────────
  const [access, setAccess] = useState(false);
  const [clubBusy, setClubBusy] = useState(false);
  const [clubError, setClubError] = useState("");
  async function chooseClub(choice: "code" | "access") {
    if (clubBusy) return;
    setClubBusy(true); setClubError("");
    const { data, error } = await api<{ success: boolean }>(`${base}/club`, { method: "POST", body: JSON.stringify({ choice }) });
    setClubBusy(false);
    if (!data?.success) { setClubError((!EN && error) || (EN ? "Couldn't save your choice. Try again." : "No se pudo guardar tu elección. Inténtalo de nuevo.")); return; }
    if (club) chat?.patch({ club: { ...club, choice } });
    if (choice === "access") setAccess(true);
  }

  // «Tengo un problema» y «Reabrir el chat»: queda abierto hasta que el equipo lo resuelva.
  const [problemBusy, setProblemBusy] = useState(false);
  const [problemError, setProblemError] = useState("");
  async function reportProblem() {
    setProblemBusy(true); setProblemError("");
    const { data, error } = await api<{ success: boolean }>(`${base}/problem`, { method: "POST" });
    setProblemBusy(false);
    if (!data?.success) { setProblemError(EN ? "Couldn't save. Try again." : (error || "No se pudo guardar. Inténtalo de nuevo.")); return; }
    chat?.patch({ info: { closed: null, state: "open", problem: true }, canWrite: true, canReopen: false, received: false });
    // La caja de escribir aparece al reabrirse: se espera a que esté.
    requestAnimationFrame(() => chatRef.current?.write(EN ? "Hi, I have a problem with my order: " : "Hola, tengo un problema con mi pedido: "));
  }

  const onDo = (what: StepDo) => { if (what === "access") setAccess(true); else if (what === "image") chatRef.current?.pickImage(); else chooseClub("code"); };

  // "Ahora no" a la reseña se recuerda en este navegador (esto solo se pinta en el cliente).
  const laterKey = `ks-review-later:${token}`;
  const [later, setLater] = useState(() => { try { return localStorage.getItem(laterKey) === "1"; } catch { return false; } });
  const onLater = (v: boolean) => {
    try { if (v) localStorage.setItem(laterKey, "1"); else localStorage.removeItem(laterKey); } catch { /* sin almacenamiento */ }
    setLater(v);
  };

  function toStep() {
    onFull(false);
    setTimeout(() => stepRef.current?.scrollIntoView({ block: "center", behavior: "smooth" }), 120);
  }

  // ── Avance ────────────────────────────────────────────────
  const clubByCode = clubPick && club?.choice !== "access";
  const middle = !chat ? null
    : clubByCode ? (club?.choice === "code" || club?.codeSent ? (EN ? "Your Crew code" : "Tu código del Club") : (EN ? "Choose how to activate it" : "Elige cómo activarlo"))
    : kind === "gift" ? (EN ? "Epic friendship" : "Amistad en Epic")
    : kind === "uid" ? (mode === "group" ? (EN ? "Sent from the group" : "Envío desde el grupo")
      : mode === "user" ? (EN ? "Sent to your username" : "Envío a tu usuario")
      : mode === "pass" ? (EN ? "We buy your Gamepass" : "Compra de tu Gamepass")
      : mode === "key" ? (EN ? "Your activation link" : "Tu link de activación")
      : mode === "server" ? (EN ? "Server boosts" : "Mejoras al servidor")
      : mode === "mixed" ? (EN ? "We prepare your order" : "Preparamos tu pedido")
      : (EN ? "Top-up to your ID" : "Recarga a tu ID"))
    : (EN ? "Account access" : "Acceso a tu cuenta");
  const steps = progressSteps({
    EN, status, createdAt: order.createdAt, refund, newProof, middle,
    middleDone: accessSent || (clubByCode && !!club?.codeSent), middleAt: chat?.accessAt,
    redeem: clubByCode && !!club?.codeSent,
    confirmedAt: chat?.confirmedAt, deliveredAt: chat?.deliveredAt, rejectedAt: chat?.rejectedAt, cancelledAt: chat?.cancelledAt,
  });

  // ── Qué sigue ─────────────────────────────────────────────
  const step = chat ? buildStep({
    EN, isNew, status, note, kind, mode, accessSent, canSendAccess: chat.canSendAccess, refund, refundShot: chat.messages.some((m) => m.refund), newProof, clubCode: clubPick,
  }) : null;
  const turn = clubByCode ? !!chat?.clubCode || !club?.choice : !!step?.turn;
  const waiting = !!step && !step.turn && ["payment_review", "processing", "rejected"].includes(status);
  const saveNow = isNew && guest;
  const askPush = waiting && canAskPush(push) && !push.later;

  const card = !chat ? <NoChatStep EN={EN} status={status} note={note} orderId={order.orderId} refund={refund} />
    : !loaded ? <StepSkeleton EN={EN} />
    : status === "delivered" ? (
      <DeliveredStep EN={EN} base={base} token={token} chat={chat} later={later} onLater={onLater} onProblem={reportProblem} problemBusy={problemBusy} problemError={problemError}
        pass={!chat.modes.includes("pass") ? null : chat.kind === "uid" && chat.mode === "pass" ? "only" : "some"} />
    ) : clubByCode ? (
      <ClubStep EN={EN} choice={club?.choice ?? null} code={chat.clubCode} busy={clubBusy} error={clubError} canSendAccess={chat.canSendAccess} onChoose={chooseClub} />
    ) : step ? (
      <NextStep step={step} EN={EN} onDo={onDo}>
        {askPush && <PushAsk push={push} EN={EN} />}
        {saveNow && (
          <div className="space-y-2 border-t border-line pt-3">
            <p className="text-[13px] leading-snug text-muted">{EN ? "You bought without an account: this page's link is your access to the order." : "Compraste sin cuenta: el enlace de esta página es tu acceso al pedido."}</p>
            <CopyLink token={token} EN={EN} />
          </div>
        )}
        {clubError && <p role="alert" className="text-[13px] font-semibold text-danger">{clubError}</p>}
      </NextStep>
    ) : null;

  // La misma acción, a mano dentro del chat: en el mensaje que la pide y arriba con el chat a pantalla completa.
  const needs = status === "processing" && !clubByCode && !accessSent && needsAccess(kind) && !!chat?.canSendAccess;
  const lastAuto = (...kinds: string[]) => chat?.messages.findLast((m) => m.auto && kinds.includes(m.auto))?.id;
  const inChat = (id: number | undefined, node: React.ReactNode) => (id ? { id, node } : null);
  const bubble = needs
    ? inChat(lastAuto("confirmed", "via_account", "club_access"), <button type="button" onClick={() => setAccess(true)} className="btn btn-success w-full gap-1.5 whitespace-nowrap px-2 text-sm"><Lock size={15} aria-hidden /> {EN ? "Send access securely" : "Enviar acceso de forma segura"}</button>)
    : clubByCode && !club?.choice && !chat?.clubCode
      ? inChat(lastAuto("confirmed"), <button type="button" onClick={toStep} className="btn btn-success w-full"><Ticket size={16} aria-hidden /> {EN ? "Choose my option" : "Elegir mi opción"}</button>)
      : status === "rejected" && !newProof && chat?.canWrite
        ? inChat(lastAuto("rejected"), <button type="button" onClick={() => chatRef.current?.pickImage()} className="btn btn-primary w-full"><ImagePlus size={16} aria-hidden /> {EN ? "Send another screenshot" : "Enviar otra captura"}</button>)
        : null;
  const pin = needs && step ? { title: step.title, label: EN ? "Send access" : "Enviar acceso", onClick: () => setAccess(true) }
    : clubByCode && !club?.choice && !chat?.clubCode ? { title: EN ? "Choose how to activate your Crew" : "Elige cómo activar tu Club", label: EN ? "Choose" : "Elegir", onClick: toStep }
    : status === "delivered" && loaded && !chat?.received && !chat?.info.closed && !chat?.info.problem ? { title: EN ? "Did you get your order?" : "¿Ya recibiste tu pedido?", label: EN ? "Answer" : "Responder", onClick: toStep }
    : null;

  const invite = netInviteKind(ids);
  // Después de enviar o posponer la reseña, para que no compitan.
  const showInvite = !!chat && !!invite && (!!chat.review || later) && showNetInvite({ invite, codePending: club?.codePending, status, chat: chat.info, delivery: chat, messages: chat.messages });
  const done = ["delivered", "cancelled", "refunded"].includes(status);
  const count = order.items.reduce((n, i) => n + i.quantity, 0);
  const waText = EN ? `Hi! About my KidStore order #${order.orderId}.` : `Hola! Sobre mi pedido #${order.orderId} de KidStore.`;
  const date = new Date(order.createdAt).toLocaleString(EN ? "en-US" : "es-PE", { dateStyle: "medium", timeStyle: "short" });

  // Alto de la cabecera de la web (cambia con los avisos de arriba): el chat ocupa justo lo que queda.
  const grid = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const nav = document.querySelector<HTMLElement>("header.season-header"), el = grid.current;
    if (!nav || !el) return;
    const size = new ResizeObserver(() => el.style.setProperty("--nav", `${Math.round(nav.getBoundingClientRect().height)}px`));
    size.observe(nav);
    return () => size.disconnect();
  }, []);

  return (
    <div ref={grid} className={`mx-auto grid w-full max-w-[720px] grid-cols-1 items-start gap-3 lg:gap-5 ${chat ? "lg:max-w-[1160px] lg:grid-cols-[minmax(0,1fr)_360px] lg:grid-rows-[auto_auto_1fr]" : "lg:max-w-[960px] lg:grid-cols-[minmax(0,1fr)_360px] lg:grid-rows-[auto_1fr]"}`}
      style={{ "--nav": "108px" } as React.CSSProperties}>
      {/* En qué va */}
      <section inert={full} aria-label={EN ? "Order status" : "Estado del pedido"} className={`panel p-4 lg:p-5 ${chat ? "lg:col-start-2 lg:row-start-1" : ""}`}>
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
          <h1 className="text-xl font-bold leading-tight text-ink">{EN ? "Order" : "Pedido"} #{order.orderId}</h1>
          <StatusPill status={newProof ? "payment_review" : status} EN={EN} />
        </div>
        <p className="mt-0.5 hidden text-[13px] text-muted lg:block">{date}</p>
        <div className="mt-3 lg:hidden"><ProgressBar steps={steps} EN={EN} /></div>
        <div className="mt-5 hidden lg:block" role="group" aria-label={EN ? "Order progress" : "Avance del pedido"}><ProgressLine steps={steps} EN={EN} turn={chat ? loaded && turn : status === "pending"} /></div>
      </section>

      {/* Qué toca hacer */}
      <div ref={stepRef} inert={full} className={chat ? "lg:col-start-2 lg:row-start-2" : "lg:col-start-1"}>{card}</div>

      {chat && (
        <div className="min-w-0 lg:sticky lg:top-[calc(var(--nav)+20px)] lg:col-start-1 lg:row-span-3 lg:row-start-1">
          <OrderChat ref={chatRef} token={token} orderNo={order.orderId} EN={EN} chat={chat} full={full} onFull={onFull} action={bubble} pin={pin} onReopen={reportProblem} reopening={problemBusy}
            replies={loaded ? customerReplies({ EN, status, kind, mode, accessSent, club, problem: chat.info.problem, newProof, slugs: ids }) : []} />
        </div>
      )}

      {/* Datos del pedido */}
      <div inert={full} className={`space-y-3 lg:col-start-2 lg:space-y-5 ${chat ? "lg:row-start-3" : "lg:row-span-2 lg:row-start-1"}`}>
        {showInvite && <NetInvite EN={EN} kind={invite!} />}
        <div className="panel">
          <Fold icon={ShoppingBag} title={EN ? "Your purchase" : "Tu compra"} startOpen={!chat}
            hint={`${count} ${count === 1 ? (EN ? "product" : "producto") : (EN ? "products" : "productos")} · ${money(order.total, order.currency)}`}>
            <OrderItems order={order} EN={EN} />
          </Fold>
        </div>
        <div className="panel divide-y divide-line">
          {!done && !askPush && push.state !== "unsupported" && push.state !== "loading" && (
            <Fold icon={BellRing} title={EN ? "Notifications" : "Avisos de tu pedido"}><PushSettings push={push} EN={EN} /></Fold>
          )}
          <Fold icon={Bookmark} title={EN ? "Save this page's link" : "Guarda el enlace de esta página"}><SaveLink token={token} EN={EN} guest={guest} chat={!!chat} /></Fold>
          <Fold icon={CircleHelp} title={EN ? "Need help?" : "¿Necesitas ayuda?"}>
            <p className="mb-3 text-sm leading-relaxed text-muted">
              {chat ? (EN ? "The fastest way is the chat of this order. If it doesn't work for you, message us on WhatsApp." : "Lo más rápido es el chat de este pedido. Si no te funciona, escríbenos por WhatsApp.")
                : (EN ? "Message us on WhatsApp with your order number." : "Escríbenos por WhatsApp con tu número de pedido.")}
            </p>
            <a href={whatsappLink(waText)} target="_blank" rel="noopener noreferrer" className="btn btn-secondary w-full"><MessageCircle size={17} aria-hidden className="text-ok" /> {EN ? "Message us on WhatsApp" : "Escribir por WhatsApp"}</a>
          </Fold>
        </div>
        <Link href="/games" className="btn btn-ghost w-full"><Store size={17} aria-hidden /> {EN ? "Back to the store" : "Volver a la tienda"}</Link>
      </div>

      {chat && <AccessDialog open={access} onClose={() => setAccess(false)} EN={EN} base={base} kind={kind} />}
    </div>
  );
}

function StepSkeleton({ EN }: { EN: boolean }) {
  return (
    <div className="panel animate-pulse p-4 lg:p-5" role="status">
      <span className="sr-only">{EN ? "Loading…" : "Cargando…"}</span>
      <div className="flex gap-3"><span className="h-11 w-11 flex-shrink-0 rounded-xl bg-line-soft" /><span className="flex-1 space-y-2 pt-1"><span className="block h-4 w-2/3 rounded bg-line-soft" /><span className="block h-3.5 w-full rounded bg-line-soft" /></span></div>
    </div>
  );
}
