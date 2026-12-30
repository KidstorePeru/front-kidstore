"use client";
// Un pedido: en qué va, qué toca hacer, el chat y los datos. En la computadora el chat va a la izquierda y se queda a la
// vista; en el celular va justo debajo de «qué sigue» y los datos quedan plegados.
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { BellRing, Bookmark, CircleHelp, ImagePlus, Loader2, Lock, MessageCircle, ShoppingBag, Store, Ticket } from "lucide-react";
import { whatsappLink } from "@/config/site";
import { BuyAgainButton, useBuyAgain } from "@/components/purchase/BuyAgain";
import Stars from "@/components/reviews/Stars";
import { useAuth } from "@/context/AuthContext";
import { suggestedBot } from "@/data/fortniteBots";
import { api } from "@/lib/api";
import { showNetInvite } from "@/lib/netInvite";
import { lastId, type OrderRefund } from "@/lib/orderChat";
import { whyNow } from "@/lib/tiktok";
import { CLUB_CODE_PRODUCT, deliveryKind, directMode, needsAccess, netInviteKind, productGroup } from "@/lib/paymentProof";
import { useServiceHours } from "@/lib/useServiceHours";
import { customerReplies } from "./chat/quickReplies";
import type { OrderChatData } from "./chat/useOrderChat";
import { useOutbox } from "./chat/useOutbox";
import { accessState, stillOpen } from "./access";
import AccessDialog from "./AccessDialog";
import ClubStep from "./ClubStep";
import DeliveredStep from "./DeliveredStep";
import NetInvite from "./NetInvite";
import GiftCard, { GiftPlayers, useOrderGift } from "./GiftCard";
import NextStep, { buildStep, NoChatStep, type StepDo } from "./NextStep";
import OrderChat, { type ChatHandle } from "./OrderChat";
import { CopyLink, Fold, SaveLink } from "./OrderExtras";
import OrderItems, { money, orderDate } from "./OrderItems";
import { ProgressBar, ProgressLine, progressSteps } from "./OrderProgress";
import { canAskPush, PushAsk, PushSettings, useOrderPush } from "./OrderPushOptIn";
import { StepBones } from "./OrderSkeleton";
import StatusPill from "./StatusPill";
import TiktokStep, { InsideApp, useTiktokStep } from "./TiktokStep";
import { readNow, tiktokCall } from "./tiktokQr";
import { useNewProof } from "./useNewProof";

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
    details?: Record<string, string> | null;
    /** En curso: este ya se lo entregamos y falta el resto. */
    done?: boolean;
  }[];
}

const NONE: never[] = [];
const calm = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const glide = (el: HTMLElement | null, block: ScrollLogicalPosition) => el?.scrollIntoView({ block, behavior: calm() ? "auto" : "smooth" });
/** El error crece dentro del mensaje: en un celular bajo dejaba su botón a medias debajo de la caja de escribir. */
const showRetry = (error: HTMLElement | null) => { error?.nextElementSibling?.scrollIntoView({ block: "nearest" }); };

export default function OrderView({ order, chat, token, isNew, fromMail, EN, full, onFull }: {
  order: TrackedOrder;
  /** null = pedido sin chat (hecho antes o por WhatsApp). */
  chat: OrderChatData | null;
  token: string; isNew: boolean;
  /** Estrellas que tocó en el correo (0 = ninguna). */
  fromMail: number;
  EN: boolean; full: boolean; onFull: (full: boolean) => void;
}) {
  const { user, loading: authLoading } = useAuth();
  const guest = !authLoading && !user;
  const push = useOrderPush(token, EN);
  const again = useBuyAgain(EN);
  const chatRef = useRef<ChatHandle>(null);
  const stepRef = useRef<HTMLDivElement>(null);
  const base = `/orders/track/${encodeURIComponent(token)}`;

  // El chat sabe el estado al instante; hasta que carga vale el del pedido.
  const status = chat?.order?.status ?? order.status;
  const note = chat?.order ? chat.order.statusNote : order.statusNote;
  const refund = (chat?.order ? chat.order.refund : order.refund) ?? null;
  const loaded = chat?.loaded ?? false;

  const ids = stillOpen(order.items, status).map((i) => i.id); // lo ya entregado no pide nada
  const kind = chat && loaded ? chat.accessKind : deliveryKind(ids);
  const mode = chat && loaded ? chat.mode : directMode(ids);
  const club = chat?.club ?? null;
  const accessSent = chat?.accessSent ?? false;
  const accounts = chat?.access ?? accessState([], []);
  const newProof = chat?.newProof ?? false;
  // Club de Fortnite Global: elige mientras el pedido está en curso y aún no envió el acceso.
  const clubPick = !!club?.option && status === "processing" && !accessSent;
  // Monedas de TikTok: aprueba desde su app. `ttCall`: lo que le toca a él (null = espera) · `ttIn`: ya estamos en su cuenta.
  const tiktok = status === "processing" ? chat?.tiktok ?? null : null, ttStep = useTiktokStep(tiktok), ttCall = tiktok && ttStep && tiktokCall(ttStep, EN, { ...tiktok, why: whyNow(tiktok, ttStep) });
  const ttIn = ttStep === "open" || !!tiktok?.inside;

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
  async function reportProblem(said = "") {
    setProblemBusy(true); setProblemError("");
    const { data, error } = await api<{ success: boolean }>(`${base}/problem`, { method: "POST" });
    setProblemBusy(false);
    if (!data?.success) { setProblemError(EN ? "Couldn't save. Try again." : (error || "No se pudo guardar. Inténtalo de nuevo.")); return; }
    chat?.patch({ info: { closed: null, state: "open", problem: true }, canWrite: true, canReopen: false, received: false });
    setStars(0); // resuelto el problema, que no le quede puesta la mala nota
    // La caja de escribir aparece al reabrirse: se espera a que esté.
    requestAnimationFrame(() => chatRef.current?.write((EN ? "Hi, I have a problem with my order: " : "Hola, tengo un problema con mi pedido: ") + said));
  }

  // «Enviar otra captura» sale apenas elige la foto, sin pasar por la caja del chat (lo que se adjunta ahí sí se revisa antes).
  const out = useOutbox({ token, EN, messages: chat?.messages ?? NONE, online: !!chat && loaded && !chat.offline, noCodes: mode === "qr" });
  const proof = useNewProof(out, lastId(chat?.messages ?? NONE), EN);
  const proofFile = useRef<HTMLInputElement>(null);
  const pickProof = () => proofFile.current?.click();

  const onDo = (what: StepDo) => { if (what === "access") setAccess(true); else if (what === "image") pickProof(); else chooseClub("code"); };

  // Reseña: las estrellas se eligen en la tarjeta, en el mensaje de la entrega o en el correo. «Ahora no» lo recuerda el
  // servidor (tampoco se le escribe después), pero puede cambiar de idea.
  const [stars, setStars] = useState(fromMail);
  const [reviewing, setReviewing] = useState(fromMail > 0);
  const later = !!chat?.noReview && !reviewing;

  /** Deja a la vista la tarjeta del paso (al tocar un botón suyo cambia de alto y podía quedar arriba, fuera de la pantalla). */
  function toStep(block: ScrollLogicalPosition = "center") {
    onFull(false);
    setTimeout(() => glide(stepRef.current, block), 120);
  }
  // Viene del correo con las estrellas puestas: que se vea también el botón de publicar (en computadora quedaba abajo).
  useEffect(() => {
    if (fromMail && loaded) glide(stepRef.current, "nearest");
  }, [fromMail, loaded]);
  // Cuando le toca otra vez a él (aprobar en TikTok, escribir su código o repetirlo) la tarjeta queda a la vista, y el celular vibra
  // si puede. Con el chat a pantalla completa lo dice el aviso de arriba.
  const hurry = ttStep && ["qr", "code", "again"].includes(ttStep) ? tiktok!.id : 0;
  useEffect(() => { if (hurry) { glide(stepRef.current, "start"); if (!calm()) navigator.vibrate?.(200); } }, [hurry]);

  // ── Avance ────────────────────────────────────────────────
  const clubByCode = clubPick && club?.choice !== "access";
  const middle = !chat ? null
    : clubByCode ? (club?.choice === "code" || club?.codeSent ? (EN ? "Your Crew code" : "Tu código del Club") : (EN ? "Choose how to activate it" : "Elige cómo activarlo"))
    : status === "delivered" && club?.byCode && ids.every((id) => id === CLUB_CODE_PRODUCT) ? (EN ? "Your Crew code" : "Tu código del Club")
    : kind === "gift" ? (EN ? "Epic friendship" : "Amistad en Epic")
    : mode === "qr" ? (ttIn || status === "delivered" ? (EN ? "Approved on TikTok" : "Aprobado en TikTok") : (EN ? "Approve on TikTok" : "Aprobar en TikTok"))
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
    middleDone: accessSent || (clubByCode && !!club?.codeSent) || ttIn, middleAt: chat?.accessAt ?? chat?.tiktokAt,
    redeem: clubByCode && !!club?.codeSent,
    confirmedAt: chat?.confirmedAt, deliveredAt: chat?.deliveredAt, rejectedAt: chat?.rejectedAt, cancelledAt: chat?.cancelledAt,
  });

  const waText = EN ? `Hi! About my KidStore order #${order.orderId}.` : `Hola! Sobre mi pedido #${order.orderId} de KidStore.`;

  // ── Qué sigue ─────────────────────────────────────────────
  const gift = useOrderGift(token, chat), giftPaid = status === "processing";
  // Con un pase en el mismo pedido (también es un regalo, pero va a mano), lo que toca es agregar al bot: los objetos de la
  // tienda van en su propia tarjeta.
  const giftsAlone = !ids.some((id) => productGroup(id) === "pases");
  const giftApart = (status === "payment_review" || (giftPaid && (kind !== "gift" || !giftsAlone))) && !!gift.gifts?.length;
  const closed = useServiceHours()?.open === false;
  const step = chat ? buildStep({
    EN, isNew, closed, status, note, kind, mode, access: accounts, accessSent, canSendAccess: chat.canSendAccess, refund, refundShot: chat.messages.some((m) => m.refund), newProof, clubCode: clubPick, clubSent: !!club?.byCode,
    gifts: giftsAlone ? gift.gifts : null, giftNode: <GiftPlayers gift={gift} EN={EN} paid />, bot: suggestedBot(order.orderId),
  }) : null;
  const turn = clubByCode ? !!chat?.clubCodes.length || !club?.choice : ttStep ? !!ttCall : !!step?.turn;
  const waiting = !!step && !step.turn && !ttStep && ["payment_review", "processing", "rejected"].includes(status);
  const saveNow = isNew && guest;
  const askPush = waiting && canAskPush(push) && !push.later;

  const card = !chat ? <NoChatStep EN={EN} status={status} note={note} orderId={order.orderId} refund={refund} qr={mode === "qr"} />
    : !loaded ? <StepBones />
    : status === "delivered" ? (
      <DeliveredStep EN={EN} tiktok={mode === "qr"} base={base} token={token} chat={chat} later={later} onLater={(v) => { setReviewing(!v); if (v) setStars(0); }} stars={stars} onStars={setStars} onSent={() => toStep("start")}
        onProblem={reportProblem} problemBusy={problemBusy} problemError={problemError} helpHref={whatsappLink(waText)}
        pass={!chat.modes.includes("pass") ? null : chat.kind === "uid" && chat.mode === "pass" ? "only" : "some"}
        club={!club?.byCode ? null : ids.every((id) => id === CLUB_CODE_PRODUCT) ? "only" : "some"} />
    ) : tiktok && ttStep ? (
      <TiktokStep EN={EN} base={base} token={token} state={tiktok} step={ttStep} onState={(t) => { chat.patch({ tiktok: readNow(t) }); toStep("nearest"); }}
        unsent={out.pending.filter((i) => i.state === "failed").map((i) => i.text)}
        onSay={(text) => { const bad = out.pending.find((i) => i.text === text && i.state === "failed"); if (bad) out.retry(bad.clientId); else out.send([{ text }], lastId(chat.messages)); }} onWrongUser={() => chatRef.current?.write(EN ? "I got my username wrong. The right one is: " : "Me equivoqué de usuario. El correcto es: ")}>
        {canAskPush(push) && !push.later && <PushAsk push={push} EN={EN} />}
      </TiktokStep>
    ) : clubByCode ? (
      <ClubStep EN={EN} choice={club?.choice ?? null} codes={chat.clubCodes} units={chat.clubUnits} busy={clubBusy} error={clubError} canSendAccess={chat.canSendAccess} onChoose={chooseClub} />
    ) : step ? (
      <NextStep step={step} EN={EN} proof={proof} onDo={onDo}>
        {mode === "qr" && status === "payment_review" && <InsideApp token={token} EN={EN} />}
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

  const askStars = status === "delivered" && loaded && !!chat && !chat.review && !chat.info.problem && !later;
  // La misma acción, a mano dentro del chat: en el mensaje que la pide y arriba con el chat a pantalla completa.
  const needs = status === "processing" && !clubByCode && !accessSent && needsAccess(kind) && !!chat?.canSendAccess;
  const lastAuto = (...kinds: string[]) => chat?.messages.findLast((m) => m.auto && kinds.includes(m.auto))?.id;
  const inChat = (id: number | undefined, node: React.ReactNode) => (id ? { id, node } : null);
  const bubble = needs
    ? inChat(lastAuto("confirmed", "via_account", "club_access", "access"), <button type="button" onClick={() => setAccess(true)} className="btn btn-success w-full gap-1.5 px-2 text-sm min-[360px]:whitespace-nowrap"><Lock size={15} aria-hidden /> {EN ? "Send access securely" : "Enviar acceso de forma segura"}</button>)
    : clubByCode && !club?.choice && !chat?.clubCodes.length
      ? inChat(lastAuto("confirmed"), <button type="button" onClick={() => toStep()} className="btn btn-success w-full"><Ticket size={16} aria-hidden /> {EN ? "Choose my option" : "Elegir mi opción"}</button>)
      : status === "rejected" && !newProof && chat?.canWrite
        ? inChat(lastAuto("rejected"), <>
          {/* La que no salió ya se ve aquí abajo con «Reintentar»; esto es para el archivo que no sirve. */}
          {proof.error && !proof.failed && <p ref={full ? showRetry : undefined} role={full ? "alert" : undefined} className="mb-2 text-sm font-semibold leading-snug text-danger">{proof.error}</p>}
          <button type="button" onClick={pickProof} disabled={proof.busy} className={`btn w-full disabled:opacity-100 ${proof.busy ? "btn-secondary" : "btn-primary"}`}>
            {proof.busy ? <><Loader2 size={16} aria-hidden className="animate-spin" /> {EN ? "Sending your screenshot…" : "Enviando tu captura…"}</> : <><ImagePlus size={16} aria-hidden /> {EN ? "Send another screenshot" : "Enviar otra captura"}</>}
          </button>
        </>)
        : askStars
          ? inChat(lastAuto("delivered"), <span className="block border-t border-line-soft pt-2.5">
            <span className="block text-sm font-semibold text-ink">{club?.byCode || chat?.activationLink ? (EN ? "Once it's active, tap the stars:" : "Cuando ya esté activo, toca las estrellas:") : EN ? "How did it go? Tap the stars:" : "¿Qué tal te fue? Toca las estrellas:"}</span>
            <Stars value={stars} onChange={(n) => { setStars(n); toStep("start"); }} size={30} EN={EN} />
          </span>)
          : null;
  const pin = needs && step ? { title: step.title, label: EN ? "Send access" : "Enviar acceso", onClick: () => setAccess(true) }
    : clubByCode && !club?.choice && !chat?.clubCodes.length ? { title: EN ? "Choose how to activate your Crew" : "Elige cómo activar tu Club", label: EN ? "Choose" : "Elegir", onClick: () => toStep() }
    : ttCall ? { ...ttCall, onClick: () => toStep("start") }
    : status === "delivered" && loaded && !chat?.received && !chat?.info.closed && !chat?.info.problem ? (club?.byCode
      ? { title: EN ? "Is your Crew active yet?" : "¿Ya activaste tu Club?", label: EN ? "Answer" : "Responder", onClick: () => toStep() }
      : chat?.activationLink && !chat.review ? { title: EN ? "Is your Nitro active yet?" : "¿Ya activaste tu Nitro?", label: EN ? "Answer" : "Responder", onClick: () => toStep() }
      : chat?.review ? { title: EN ? "Did you get your order?" : "¿Ya recibiste tu pedido?", label: EN ? "Answer" : "Responder", onClick: () => toStep() }
      : { title: EN ? "Order delivered! How did it go?" : "¡Pedido entregado! ¿Qué tal te fue?", label: EN ? "Rate" : "Calificar", onClick: () => toStep() })
    : null;

  const invite = netInviteKind(ids);
  // Después de enviar o posponer la reseña, para que no compitan.
  const showInvite = !!chat && !!invite && (!!chat.review || later) && showNetInvite({ invite, codePending: club?.codePending, status, chat: chat.info, delivery: chat, messages: chat.messages });
  const done = ["delivered", "cancelled", "refunded"].includes(status);
  const count = order.items.reduce((n, i) => n + i.quantity, 0);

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
        <p className="mt-0.5 hidden text-[13px] text-muted lg:block">{orderDate(order.createdAt, EN)}</p>
        <div className="mt-3 lg:hidden"><ProgressBar steps={steps} EN={EN} /></div>
        <div className="mt-5 hidden lg:block" role="group" aria-label={EN ? "Order progress" : "Avance del pedido"}><ProgressLine steps={steps} EN={EN} turn={chat ? loaded && turn : status === "pending"} /></div>
        {/* Cuando ya está todo listo; antes, lo que toca es confirmar que lo recibió. */}
        {status === "delivered" && (!chat || (loaded && (chat.received || !!chat.info.closed))) && <BuyAgainButton items={order.items} again={again} EN={EN} className="btn-soft mt-4 w-full" />}
      </section>

      {/* Qué toca hacer */}
      <div ref={stepRef} inert={full} className={`scroll-mt-20 space-y-3 lg:scroll-mt-28 ${chat ? "lg:col-start-2 lg:row-start-2" : "lg:col-start-1"}`}>{card}{giftApart && <GiftCard gift={gift} EN={EN} paid={giftPaid} />}</div>

      {chat && (
        <div className="min-w-0 lg:sticky lg:top-[calc(var(--nav)+20px)] lg:col-start-1 lg:row-span-3 lg:row-start-1">
          <OrderChat ref={chatRef} token={token} orderNo={order.orderId} EN={EN} chat={chat} out={out} full={full} onFull={onFull} action={bubble} pin={pin} codeBox={ttStep === "code"} onReopen={() => reportProblem()} reopening={problemBusy}
            replies={loaded ? customerReplies({ EN, auto: giftsAlone && !!gift.gifts?.length, status, kind, mode, accessSent: accessSent || accounts.left < accounts.accounts.length || ttIn, codeBox: ttStep === "code", club, problem: chat.info.problem, newProof, reason: !!note, slugs: ids }) : []} />
        </div>
      )}

      {/* Datos del pedido */}
      <div inert={full} className={`space-y-3 lg:col-start-2 lg:space-y-5 ${chat ? "lg:row-start-3" : "lg:row-span-2 lg:row-start-1"}`}>
        {showInvite && <NetInvite EN={EN} kind={invite!} />}
        <div className="panel">
          <Fold icon={ShoppingBag} title={EN ? "Your purchase" : "Tu compra"} startOpen={!chat}
            hint={`${count} ${count === 1 ? (EN ? "product" : "producto") : (EN ? "products" : "productos")} · ${money(order.total, order.currency)}`}>
            <OrderItems order={order} status={status} EN={EN} />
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

      <input ref={proofFile} type="file" accept="image/*" hidden aria-label={EN ? "Payment screenshot" : "Captura del pago"}
        onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) proof.take(f); }} />
      {again.dialog}
      {chat && <AccessDialog open={access} onClose={() => setAccess(false)} EN={EN} base={base} state={accounts} />}
    </div>
  );
}
