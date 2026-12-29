"use client";
import { type ReactNode, useState } from "react";
import { CircleCheck, ExternalLink, Link2, Loader2, type LucideIcon, MessageCircleWarning, PartyPopper, Star, Ticket } from "lucide-react";
import Stars from "@/components/reviews/Stars";
import { linkExpired } from "@/lib/activationLink";
import { api } from "@/lib/api";
import type { OrderReview } from "@/lib/orderChat";
import { useMinute } from "@/lib/useServiceHours";
import { ClubCodes, clubReady } from "./chat/CodeCards";
import type { OrderChatData } from "./chat/useOrderChat";
import ReviewForm from "./ReviewForm";
import StepCard, { TAGS, TextLink } from "./StepCard";
import { SessionCheck } from "./TiktokStep";

/** Hasta cuándo puede avisar de un problema desde aquí si nunca confirmó que lo recibió (back: lib/chat.js → PROBLEM_DAYS). */
const PROBLEM_MS = 7 * 24 * 3600_000;

/**
 * Pedido entregado. Las estrellas salen de una vez, junto con lo que tenga que activar: enviarlas confirma que lo recibió
 * (con 1 o 2 no: puede que no le haya llegado). Si no quiere dejar reseña, solo confirma; o avisa de un problema.
 */
export default function DeliveredStep({ EN, tiktok = false, pass, club, base, token, chat, later, onLater, stars, onStars, onSent, onProblem, problemBusy, problemError, helpHref }: {
  EN: boolean;
  /** Monedas de TikTok: se le dice cómo comprobar que la sesión que abrimos ya no está. */
  tiktok?: boolean;
  /** Robux por Gamepass (solos o con otros productos): al entregar quedan pendientes; llegan en unos 5 días. */
  pass: "only" | "some" | null;
  /** Club con código: lo canjea él, así que el código va antes que las estrellas. «some»: el pedido lleva también otras cosas. */
  club: "only" | "some" | null;
  base: string; token: string; chat: OrderChatData;
  /** Dijo «Ahora no» a la reseña. */
  later: boolean; onLater: (later: boolean) => void;
  /** Estrellas que eligió (aquí, en el chat o en el correo). 0 = ninguna. */
  stars: number; onStars: (n: number) => void;
  /** Reseña enviada: la tarjeta se encoge y hay que volver a mostrarla. */
  onSent: () => void;
  /** Avisar de un problema (también después de decir «lo recibí», durante unas horas). */
  onProblem: (said?: string) => void; problemBusy: boolean; problemError: string;
  /** WhatsApp, para cuando ya no se puede reabrir el chat. */
  helpHref: string;
}) {
  const { info, received, review, canReopen, deliveryShot, deliveredAt, activationLink, activationAt, clubCodes, patch } = chat;
  const now = useMinute() ?? 0;
  const [saving, setSaving] = useState<"received" | "skip" | null>(null);
  const [failed, setFailed] = useState("");
  const busy = !!saving || problemBusy, error = failed || problemError;

  // Confirmar la recepción cierra el chat (si ya la había confirmado y el equipo lo reabrió, sigue abierto).
  const closed = info.closed || received ? {} : { info: { closed: "received", state: "auto", problem: false } as const, canWrite: false };
  /** «Sí, ya lo recibí». Sin reseña: además, no se le vuelve a pedir. */
  async function markReceived(noReview = false) {
    setSaving(noReview ? "skip" : "received"); setFailed("");
    const { data, error: err } = await api<{ success: boolean }>(`${base}/received`, { method: "POST", body: JSON.stringify({ noReview }) });
    setSaving(null);
    if (!data?.success) { setFailed(EN ? "Couldn't save. Try again." : (err || "No se pudo guardar. Inténtalo de nuevo.")); return; }
    patch({ received: true, ...(noReview ? { noReview } : {}), ...closed });
    if (noReview) onLater(true);
  }
  /** «Ahora no»: se guarda para no recordárselo. */
  async function notNow() {
    setSaving("skip"); setFailed("");
    const { data, error: err } = await api<{ success: boolean }>(`${base}/no-review`, { method: "POST" });
    setSaving(null);
    if (!data?.success) { setFailed(EN ? "Couldn't save. Try again." : (err || "No se pudo guardar. Inténtalo de nuevo.")); return; }
    patch({ noReview: true }); onLater(true);
  }
  const done = (r: OrderReview) => { patch({ review: r, ...(r.rating > 2 ? { received: true, ...closed } : {}) }); onSent(); };

  const err = error && <p role="alert" className="text-[13px] font-semibold text-danger">{error}</p>;
  const canHelp = !info.closed || canReopen || (info.closed === "timeout" && !!deliveredAt && now - Date.parse(deliveredAt) < PROBLEM_MS);
  const reopen = !!info.closed && canHelp && (
    <TextLink onClick={() => onProblem()} disabled={busy}>{EN ? "Something went wrong? Reopen the chat" : "¿Algo salió mal? Reabrir el chat"}</TextLink>
  );
  const doneTag = EN ? "Order completed" : "Pedido completado", turn = EN ? TAGS.turn.en : TAGS.turn.es;
  const spin = <Loader2 size={17} aria-hidden className="animate-spin" />;
  const check = tiktok && <SessionCheck EN={EN} />;
  const problem = (
    <button type="button" onClick={() => onProblem()} disabled={busy} className="btn btn-secondary">
      {problemBusy ? spin : <MessageCircleWarning size={17} aria-hidden />} {EN ? "I have a problem" : "Tengo un problema"}
    </button>
  );
  const form = (o: { ask?: string; children: ReactNode }) => (
    <ReviewForm EN={EN} base={base} token={token} shot={deliveryShot} name={chat.reviewName || (EN ? "Customer" : "Cliente")} rating={stars} onRating={onStars}
      closes={!info.closed && !received} onHelp={canHelp ? onProblem : null} helpHref={helpHref} helpBusy={problemBusy} onDone={done} {...o} />
  );

  // 3) Ya dejó su reseña (si se lo volvimos a entregar después, primero se le pregunta si ahora sí lo recibió)
  if (review && (received || info.closed)) {
    return (
      <StepCard icon={CircleCheck} tone="ok" tag={doneTag} title={EN ? "Thanks for your review!" : "¡Gracias por tu reseña!"} text={<>
        <Stars value={review.rating} size={16} EN={EN} />
        <span className="mt-1 block">{reviewState(review, EN)}</span>
      </>}>{(check || reopen || err) && <>{check}{reopen}{err}</>}</StepCard>
    );
  }

  // 1b) Avisó de un problema: lo atendemos por el chat; cuando esté resuelto, confirma.
  if (!received && info.problem) {
    return (
      <StepCard icon={MessageCircleWarning} tone="warn" tag={turn} title={EN ? "Tell us what happened" : "Cuéntanos qué pasó"}
        text={EN ? "Write it in the chat and we'll help you right there. If you can, add a screenshot." : "Escríbelo en el chat y te ayudamos ahí mismo. Si puedes, agrega una captura."}>
        <button type="button" onClick={() => markReceived()} disabled={busy} className="btn btn-secondary w-full">
          {saving ? spin : <CircleCheck size={17} aria-hidden className="text-ok" />} {EN ? "All good now, I got it" : "Ya está todo bien, lo recibí"}
        </button>
        {err}
      </StepCard>
    );
  }

  const step = askStep({ EN, tiktok, pass, club: club && clubCodes.length ? club : null, codes: clubCodes, link: activationLink, expired: linkExpired(activationAt, now) });

  // 1c) Dejó 1 o 2 estrellas, o se lo entregamos otra vez: falta saber si lo recibió (con su código o su link a la mano).
  if (review && !received) {
    return (
      <StepCard icon={step.icon} tone="ok" tag={turn} title={step.again ?? step.title} text={<>
        <span className="flex items-center gap-2">{EN ? "Your review:" : "Tu reseña:"} <Stars value={review.rating} size={15} EN={EN} /></span>
        {step.note && <span className="mt-1 block">{step.note}</span>}
        <span className="mt-1 block">{EN ? "If something is wrong, tell us and we'll fix it. When you confirm, this chat closes." : "Si algo está mal, avísanos y lo resolvemos. Al confirmar, este chat se cierra."}</span>
      </>}>
        {step.top}
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-1">
          <button type="button" onClick={() => markReceived()} disabled={busy} className={`btn ${step.top ? "btn-secondary" : "btn-success"}`}>{saving ? spin : <CircleCheck size={17} aria-hidden />} {step.yes}</button>
          {problem}
        </div>
        {check}{err}
      </StepCard>
    );
  }

  // 1) Recién entregado: lo que tenga que activar y, con eso, las estrellas (si el chat ya se cerró por tiempo, van solas).
  if (!received && !info.closed) {
    return (
      <StepCard icon={step.icon} tone="ok" tag={turn} title={step.title} text={step.text}>
        {step.top}
        <div className={step.top ? "border-t border-line pt-3" : ""}>
          {form({ ask: step.ask, children: (
            <div className="space-y-2">
              <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-1">
                {problem}
                <button type="button" onClick={() => markReceived(true)} disabled={busy} className="btn btn-ghost">
                  {saving === "skip" ? spin : <CircleCheck size={17} aria-hidden className="text-ok" />} {step.skip}
                </button>
              </div>
              <p className="text-[13px] text-subtle">{EN ? "When you confirm, this chat closes." : "Al confirmar, este chat se cierra."}</p>
            </div>
          ) })}
        </div>
        {/* Con las estrellas puestas, lo demás sigue a la mano (el problema, con 1 o 2, ya lo ofrece el formulario). */}
        {stars > 0 && <div className="flex flex-wrap gap-x-5">
          <TextLink onClick={() => markReceived(true)} disabled={busy}>{step.skip}</TextLink>
          {stars > 2 && <TextLink onClick={() => onProblem()} disabled={busy}>{EN ? "I have a problem" : "Tengo un problema"}</TextLink>}
        </div>}
        {check}{err}
      </StepCard>
    );
  }

  // 2) Lo recibió y aún no hay reseña (o no quiso dejarla)
  if (later) {
    return (
      <StepCard icon={CircleCheck} tone="ok" tag={doneTag} title={EN ? "Enjoy your purchase!" : "¡Que lo disfrutes!"}>
        <button type="button" onClick={() => onLater(false)} className="btn btn-secondary w-full"><Star size={17} aria-hidden className="text-star" /> {EN ? "Leave a review" : "Dejar una reseña"}</button>
        {check}{reopen}{err}
      </StepCard>
    );
  }
  return (
    <StepCard icon={Star} tone="ok" tag={doneTag} title={EN ? "How was your purchase?" : "¿Qué tal tu compra?"}
      text={EN ? "Your review helps other gamers buy with confidence." : "Tu reseña ayuda a otros gamers a comprar con confianza."}>
      {form({ children: <button type="button" onClick={notNow} disabled={busy} className="btn btn-ghost btn-sm -ml-3.5 -mt-2 min-h-11">{EN ? "Not now" : "Ahora no"}</button> })}
      {stars > 0 && <div><TextLink onClick={notNow} disabled={busy}>{EN ? "Not now" : "Ahora no"}</TextLink></div>}
      {check}{reopen}{err}
    </StepCard>
  );
}

const reviewState = (r: OrderReview, EN: boolean) =>
  r.status === "approved" ? (EN ? "It's already published on our website." : "Ya está publicada en nuestra web.")
    : !r.consent ? (EN ? "Only our team will see it." : "Solo la verá nuestro equipo.")
    : r.status === "hidden" ? (EN ? "Our team read it. Thanks!" : "Nuestro equipo ya la leyó. ¡Gracias!")
    : (EN ? "We'll review it before publishing it." : "La revisamos antes de publicarla.");

/** Qué se dice encima de las estrellas según lo que compró: a veces antes tiene que activar algo. */
function askStep({ EN, tiktok, pass, club, codes, link, expired }: {
  EN: boolean; tiktok: boolean; pass: "only" | "some" | null; club: "only" | "some" | null; codes: string[]; link: string | null; expired: boolean;
}): { icon: LucideIcon; title: string; text: string; top?: ReactNode; ask?: string; skip: string;
  /** Si ya dejó su reseña y falta confirmar: el título (si cambia), el botón y lo que aún está en camino. */
  again?: string; yes: string; note?: string } {
  const robux = !pass || pass === "only" ? "" : EN ? " The Robux from your Gamepass are credited in about 5 days." : " Los Robux de tu Gamepass se acreditan en unos 5 días.";
  // Prueba de Nitro: el link vence en 24 h, así que activarlo va primero.
  if (link) return {
    icon: Link2,
    title: expired ? (EN ? "Did you activate your Nitro?" : "¿Llegaste a activar tu Nitro?") : (EN ? "Your Nitro link is ready: activate it now" : "Tu link de Nitro está listo: actívalo ya"),
    text: expired ? (EN ? "Your link was valid for 24 hours and they've passed. If you didn't make it, let us know." : "Tu link valía 24 horas y ya pasaron. Si no alcanzaste, avísanos.")
      : (EN ? "It's valid for 24 hours. The steps are in the chat." : "Vale 24 horas. Los pasos están en el chat."),
    top: expired ? undefined : <a href={link} target="_blank" rel="noopener noreferrer nofollow" className="btn btn-success w-full">{EN ? "Activate my Nitro" : "Activar mi Nitro"} <ExternalLink size={16} aria-hidden /></a>,
    ask: expired ? (EN ? "If it's active, tap the stars:" : "Si ya está activo, toca las estrellas:") : (EN ? "Once it's active, tap the stars:" : "Cuando ya esté activo, toca las estrellas:"),
    skip: EN ? "It's active, no review" : "Ya lo activé, sin reseña", yes: EN ? "Yes, it's active" : "Sí, ya lo activé",
  };
  // Club con código: el pedido ya está entregado, pero falta que lo canjee.
  if (club) return {
    icon: Ticket, title: clubReady(EN, codes.length),
    text: (EN ? "Tap the button and follow the steps on kidstoreperu.net. It's valid until it's activated. Don't share it." : "Toca el botón y sigue los pasos en kidstoreperu.net. Vale hasta que se active. No lo compartas.")
      + (club === "only" ? "" : robux || (EN ? " The rest of your order is already delivered." : " Lo demás de tu pedido ya está entregado.")),
    top: <ClubCodes codes={codes} EN={EN} />,
    ask: club === "only" ? (EN ? "Once it's active, tap the stars:" : "Cuando ya esté activo, toca las estrellas:") : (EN ? "Once you have everything, tap the stars:" : "Cuando ya tengas todo, toca las estrellas:"),
    skip: club === "only" ? (EN ? "It's active, no review" : "Ya está activo, sin reseña") : (EN ? "I got everything, no review" : "Recibí todo, sin reseña"),
    yes: club === "only" ? (EN ? "Yes, it's active" : "Sí, ya está activo") : (EN ? "Yes, I got everything" : "Sí, recibí todo"),
  };
  if (pass === "only") return {
    icon: PartyPopper, title: EN ? "We bought your Gamepass! How did it go?" : "¡Compramos tu Gamepass! ¿Qué tal te fue?",
    text: EN ? "The Robux show as pending on Roblox (Transactions) and are credited in about 5 days. If you see them there, tap the stars." : "En Roblox (Transacciones) los Robux aparecen como pendientes y se acreditan en unos 5 días. Si ya los ves ahí, toca las estrellas.",
    skip: EN ? "I see them, no review" : "Ya los veo, sin reseña",
    again: EN ? "Can you see your pending Robux?" : "¿Ya ves tus Robux pendientes?", yes: EN ? "Yes, I see them" : "Sí, ya los veo",
    note: EN ? "They show on Roblox (Transactions) and are credited in about 5 days." : "Salen en Roblox (Transacciones) y se acreditan en unos 5 días.",
  };
  if (tiktok) return {
    icon: PartyPopper, title: EN ? "Coins loaded! How did it go?" : "¡Monedas cargadas! ¿Qué tal te fue?",
    text: EN ? "Check your balance on TikTok and tap the stars." : "Revisa tu saldo en TikTok y toca las estrellas.",
    skip: EN ? "I got them, no review" : "Ya las tengo, sin reseña",
    again: EN ? "Did you get your coins?" : "¿Ya tienes tus monedas?", yes: EN ? "Yes, I got them" : "Sí, ya las tengo",
  };
  return {
    icon: PartyPopper, title: EN ? "Order delivered! How did it go?" : "¡Pedido entregado! ¿Qué tal te fue?",
    text: (EN ? "Check your account and tap the stars." : "Revisa tu cuenta y toca las estrellas.") + robux,
    skip: EN ? "I got it, no review" : "Lo recibí, sin reseña",
    again: EN ? "Order delivered! Did you get it?" : "¡Pedido entregado! ¿Ya lo recibiste?", yes: EN ? "Yes, I got it" : "Sí, ya lo recibí", note: robux.trim(),
  };
}
