"use client";
import { useId, useRef, useState } from "react";
import { CircleCheck, ExternalLink, Link2, Loader2, MessageCircleWarning, PartyPopper, Star, Ticket } from "lucide-react";
import Stars from "@/components/reviews/Stars";
import { linkExpired } from "@/lib/activationLink";
import { api } from "@/lib/api";
import { type OrderReview, REVIEW_MAX_COMMENT } from "@/lib/orderChat";
import { useMinute } from "@/lib/useServiceHours";
import { imageUrl } from "./chat/Bubble";
import { ClubCodes, clubReady } from "./chat/CodeCards";
import type { OrderChatData } from "./chat/useOrderChat";
import StepCard, { TAGS, TextLink } from "./StepCard";

/**
 * Pedido entregado: 1) el cliente confirma que lo recibió (o avisa de un problema), 2) deja una reseña con estrellas,
 * comentario opcional y la captura de la entrega, 3) gracias.
 */
export default function DeliveredStep({ EN, pass, club, base, token, chat, later, onLater, onProblem, problemBusy, problemError }: {
  EN: boolean;
  /** Robux por Gamepass (solos o con otros productos): al entregar quedan pendientes; llegan en unos 5 días. */
  pass: "only" | "some" | null;
  /** Club con código: lo canjea él, así que el código va antes que confirmar. «some»: el pedido lleva también otras cosas. */
  club: "only" | "some" | null;
  base: string; token: string; chat: OrderChatData;
  /** Dijo «Ahora no» a la reseña. */
  later: boolean; onLater: (later: boolean) => void;
  /** Avisar de un problema (también después de decir «lo recibí», durante unas horas). */
  onProblem: () => void; problemBusy: boolean; problemError: string;
}) {
  const { info, received, review, canReopen, deliveryShot, activationLink, activationAt, clubCodes, patch } = chat;
  const now = useMinute() ?? 0;
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState("");
  const busy = saving || problemBusy, error = failed || problemError;

  async function markReceived() {
    setSaving(true); setFailed("");
    const { data, error: err } = await api<{ success: boolean }>(`${base}/received`, { method: "POST" });
    setSaving(false);
    if (data?.success) {
      // Confirmar la recepción cierra el chat (salvo que el equipo lo haya reabierto).
      patch({ received: true, ...(info.state !== "open" || info.problem ? { info: { closed: "received", state: "auto", problem: false }, canWrite: false } : {}) });
    } else setFailed(EN ? "Couldn't save. Try again." : (err || "No se pudo guardar. Inténtalo de nuevo."));
  }

  const err = error && <p role="alert" className="text-[13px] font-semibold text-danger">{error}</p>;
  const reopen = received && canReopen && !!info.closed && (
    <TextLink onClick={onProblem} disabled={busy}>{EN ? "Something went wrong? Reopen the chat" : "¿Algo salió mal? Reabrir el chat"}</TextLink>
  );
  const doneTag = EN ? "Order completed" : "Pedido completado";

  // 3) Ya dejó su reseña (si se lo volvimos a entregar después, primero se le pregunta si ahora sí lo recibió)
  if (review && (received || info.closed)) {
    return (
      <StepCard icon={CircleCheck} tone="ok" tag={doneTag} title={EN ? "Thanks for your review!" : "¡Gracias por tu reseña!"} text={<>
        <Stars value={review.rating} size={16} EN={EN} />
        <span className="mt-1 block">
          {review.status === "approved" ? (EN ? "It's already published on our website." : "Ya está publicada en nuestra web.")
            : !review.consent ? (EN ? "Only our team will see it." : "Solo la verá nuestro equipo.")
            : review.status === "hidden" ? (EN ? "Our team read it. Thanks!" : "Nuestro equipo ya la leyó. ¡Gracias!")
            : (EN ? "We'll review it before publishing it." : "La revisamos antes de publicarla.")}
        </span>
      </>}>{(reopen || err) && <>{reopen}{err}</>}</StepCard>
    );
  }

  // 1b) Avisó de un problema: lo atendemos por el chat; cuando esté resuelto, confirma.
  if (!received && info.problem) {
    return (
      <StepCard icon={MessageCircleWarning} tone="warn" tag={EN ? TAGS.turn.en : TAGS.turn.es} title={EN ? "Tell us what happened" : "Cuéntanos qué pasó"}
        text={EN ? "Write it in the chat and we'll help you right there. If you can, add a screenshot." : "Escríbelo en el chat y te ayudamos ahí mismo. Si puedes, agrega una captura."}>
        <button type="button" onClick={markReceived} disabled={busy} className="btn btn-secondary w-full">
          {saving ? <Loader2 size={17} aria-hidden className="animate-spin" /> : <CircleCheck size={17} aria-hidden className="text-ok" />} {EN ? "All good now, I got it" : "Ya está todo bien, lo recibí"}
        </button>
        {err}
      </StepCard>
    );
  }

  // 1) Prueba de Nitro: el link vence en 24 h, así que activarlo va antes que confirmar.
  if (!received && !info.closed && activationLink) {
    const expired = linkExpired(activationAt, now);
    return (
      <StepCard icon={Link2} tone="ok" tag={EN ? TAGS.turn.en : TAGS.turn.es}
        title={expired ? (EN ? "Did you activate your Nitro?" : "¿Llegaste a activar tu Nitro?") : (EN ? "Your Nitro link is ready: activate it now" : "Tu link de Nitro está listo: actívalo ya")}
        text={expired ? (EN ? "Your link was valid for 24 hours and they've passed. If you didn't make it, let us know." : "Tu link valía 24 horas y ya pasaron. Si no alcanzaste, avísanos.")
          : (EN ? "It's valid for 24 hours. The steps are in the chat." : "Vale 24 horas. Los pasos están en el chat.")}>
        {!expired && <a href={activationLink} target="_blank" rel="noopener noreferrer nofollow" className="btn btn-success w-full">{EN ? "Activate my Nitro" : "Activar mi Nitro"} <ExternalLink size={16} aria-hidden /></a>}
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-1">
          <button type="button" onClick={markReceived} disabled={busy} className="btn btn-secondary">
            {saving ? <Loader2 size={17} aria-hidden className="animate-spin" /> : <CircleCheck size={17} aria-hidden className="text-ok" />} {EN ? "Done, it's active" : "Listo, ya lo activé"}
          </button>
          <button type="button" onClick={onProblem} disabled={busy} className="btn btn-secondary">
            {problemBusy ? <Loader2 size={17} aria-hidden className="animate-spin" /> : <MessageCircleWarning size={17} aria-hidden />} {EN ? "I have a problem" : "Tengo un problema"}
          </button>
        </div>
        {err}
      </StepCard>
    );
  }

  // 1) Club con código: el pedido ya está entregado, pero falta que lo canjee.
  if (!received && !info.closed && club && clubCodes.length) {
    return (
      <StepCard icon={Ticket} tone="ok" tag={EN ? TAGS.turn.en : TAGS.turn.es} title={clubReady(EN, clubCodes.length)}
        text={(EN ? "Tap the button and follow the steps on kidstoreperu.net. It's valid until it's activated. Don't share it." : "Toca el botón y sigue los pasos en kidstoreperu.net. Vale hasta que se active. No lo compartas.")
          + (club === "only" ? "" : pass ? (EN ? " The Robux from your Gamepass are credited in about 5 days." : " Los Robux de tu Gamepass se acreditan en unos 5 días.") : EN ? " The rest of your order is already delivered." : " Lo demás de tu pedido ya está entregado.")}>
        <ClubCodes codes={clubCodes} EN={EN} />
        <p className="border-t border-line pt-3 text-[13px] text-muted">{EN ? "Once it's active, let us know. When you confirm, this chat closes." : "Cuando ya esté activo, avísanos. Al confirmar, este chat se cierra."}</p>
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-1">
          <button type="button" onClick={markReceived} disabled={busy} className="btn btn-secondary">
            {saving ? <Loader2 size={17} aria-hidden className="animate-spin" /> : <CircleCheck size={17} aria-hidden className="text-ok" />} {club === "only" ? (EN ? "Done, it's active" : "Listo, ya está activo") : EN ? "Yes, I got everything" : "Sí, ya recibí todo"}
          </button>
          <button type="button" onClick={onProblem} disabled={busy} className="btn btn-secondary">
            {problemBusy ? <Loader2 size={17} aria-hidden className="animate-spin" /> : <MessageCircleWarning size={17} aria-hidden />} {EN ? "I have a problem" : "Tengo un problema"}
          </button>
        </div>
        {err}
      </StepCard>
    );
  }

  // 1) ¿Lo recibió? (si el chat ya se cerró por tiempo, se pasa directo a la reseña)
  if (!received && !info.closed) {
    return (
      <StepCard icon={PartyPopper} tone="ok" tag={EN ? TAGS.turn.en : TAGS.turn.es}
        title={pass === "only" ? (EN ? "We bought your Gamepass! Can you see it?" : "¡Compramos tu Gamepass! ¿Ya lo ves?") : (EN ? "Order delivered! Did you get it?" : "¡Pedido entregado! ¿Ya lo recibiste?")}
        text={pass === "only"
          ? (EN ? "The Robux show as pending on Roblox (Transactions) and are credited in about 5 days." : "En Roblox (Transacciones) los Robux aparecen como pendientes y se acreditan en unos 5 días.")
          : (EN ? "Check your account first: when you confirm, this chat closes." : "Revisa tu cuenta antes de confirmar: al hacerlo, este chat se cierra.")
            + (pass ? (EN ? " The Robux from your Gamepass are credited in about 5 days." : " Los Robux de tu Gamepass se acreditan en unos 5 días.") : "")}>
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-1">
          <button type="button" onClick={markReceived} disabled={busy} className="btn btn-success">
            {saving ? <Loader2 size={17} aria-hidden className="animate-spin" /> : <CircleCheck size={17} aria-hidden />}
            {pass === "only" ? (EN ? "Yes, I see it" : "Sí, ya lo veo") : EN ? "Yes, I got it" : "Sí, ya lo recibí"}
          </button>
          <button type="button" onClick={onProblem} disabled={busy} className="btn btn-secondary">
            {problemBusy ? <Loader2 size={17} aria-hidden className="animate-spin" /> : <MessageCircleWarning size={17} aria-hidden />} {EN ? "I have a problem" : "Tengo un problema"}
          </button>
        </div>
        {err}
      </StepCard>
    );
  }

  // 2) Reseña (o la pospuso)
  if (later) {
    return (
      <StepCard icon={CircleCheck} tone="ok" tag={doneTag} title={EN ? "Enjoy your purchase!" : "¡Que lo disfrutes!"}>
        <button type="button" onClick={() => onLater(false)} className="btn btn-secondary w-full"><Star size={17} aria-hidden className="text-star" /> {EN ? "Leave a review" : "Dejar una reseña"}</button>
        {reopen}{err}
      </StepCard>
    );
  }
  return (
    <StepCard icon={Star} tone="ok" tag={doneTag} title={EN ? "How was your purchase?" : "¿Qué tal tu compra?"}
      text={EN ? "Your review helps other gamers buy with confidence." : "Tu reseña ayuda a otros gamers a comprar con confianza."}>
      <ReviewForm EN={EN} base={base} token={token} shot={deliveryShot} onLater={() => onLater(true)} onDone={(r) => patch({ received: true, review: r })} />
      {reopen}{err}
    </StepCard>
  );
}

/** Primero solo las estrellas; al elegirlas aparece el resto. */
function ReviewForm({ EN, base, token, shot, onDone, onLater }: {
  EN: boolean; base: string; token: string; shot: number | null; onDone: (r: OrderReview) => void; onLater: () => void;
}) {
  const id = useId();
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState("");
  const [withImage, setWithImage] = useState(true);
  const [consent, setConsent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const sending = useRef(false); // dos toques seguidos dejaban dos «Reseña enviada» en el chat

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (sending.current) return;
    if (!rating) { setError(EN ? "Choose from 1 to 5 stars." : "Elige de 1 a 5 estrellas."); return; }
    sending.current = true;
    setBusy(true); setError("");
    const body = { rating, comment: comment.trim(), includeImage: !!shot && withImage, consent };
    const { data, error: err } = await api<{ success: boolean; status?: string }>(`${base}/review`, { method: "POST", body: JSON.stringify(body) });
    sending.current = false;
    setBusy(false);
    // Si aceptó publicarla sale sola en la web (salvo que se retenga para revisarla).
    if (data?.success) onDone({ rating, comment: body.comment, consent, status: (data.status as OrderReview["status"] | undefined) ?? (consent ? "approved" : "private"), withImage: body.includeImage });
    else setError(EN ? "Couldn't send your review. Try again." : (err || "No se pudo enviar tu reseña. Inténtalo de nuevo."));
  }

  return (
    <form onSubmit={submit} className="space-y-3.5">
      <Stars value={rating} onChange={setRating} size={34} EN={EN} />
      {rating > 0 && <>
        <div>
          <label htmlFor={`${id}-c`} className="field-label">{EN ? "Tell us how it went (optional)" : "Cuéntanos cómo te fue (opcional)"}</label>
          <textarea id={`${id}-c`} value={comment} onChange={(e) => setComment(e.target.value)} maxLength={REVIEW_MAX_COMMENT} rows={3} className="field resize-none" />
          {comment.length > REVIEW_MAX_COMMENT - 80 && <p className="mt-1 text-right text-xs text-subtle">{comment.length}/{REVIEW_MAX_COMMENT}</p>}
        </div>

        {shot && (
          <label className="flex cursor-pointer items-center gap-3 rounded-xl border border-line bg-page p-2 pr-3.5">
            {/* eslint-disable-next-line @next/next/no-img-element -- imagen privada del pedido */}
            <img src={imageUrl(token, shot)} alt="" className={`h-16 w-16 flex-shrink-0 rounded-lg object-cover transition-opacity ${withImage ? "" : "opacity-40"}`} />
            <span className="min-w-0 flex-1 text-[13px] leading-snug text-muted">
              <strong className="block text-ink">{EN ? "Add the delivery screenshot" : "Agregar la captura de la entrega"}</strong>
              {EN ? "The one we sent you when we delivered." : "La que te enviamos al entregar tu pedido."}
            </span>
            <input type="checkbox" checked={withImage} onChange={(e) => setWithImage(e.target.checked)} className="h-5 w-5 flex-shrink-0 accent-[var(--primary)]" />
          </label>
        )}

        <label className="flex cursor-pointer items-start gap-2.5 text-[13px] leading-snug text-muted">
          <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} className="mt-px h-5 w-5 flex-shrink-0 accent-[var(--primary)]" />
          {EN ? "KidStore may publish my review on its website, showing only my first name and last initial."
              : "Acepto que KidStore publique mi reseña en su web, mostrando solo mi nombre y la inicial de mi apellido."}
        </label>
      </>}

      {error && <p role="alert" className="text-[13px] font-semibold text-danger">{error}</p>}
      <div className="flex items-center gap-2">
        {rating > 0 && (
          <button type="submit" disabled={busy} className="btn btn-primary flex-1">
            {busy && <Loader2 size={17} aria-hidden className="animate-spin" />} {EN ? "Send review" : "Enviar reseña"}
          </button>
        )}
        <button type="button" onClick={onLater} className={`btn btn-ghost ${rating ? "" : "btn-sm -ml-3.5 -mt-2 min-h-11"}`}>{EN ? "Not now" : "Ahora no"}</button>
      </div>
    </form>
  );
}
