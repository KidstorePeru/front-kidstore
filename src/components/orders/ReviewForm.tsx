"use client";
import { type ReactNode, useId, useRef, useState } from "react";
import { Loader2, MessageCircle, MessageCircleWarning } from "lucide-react";
import Stars from "@/components/reviews/Stars";
import { api } from "@/lib/api";
import type { OrderReview } from "@/lib/orderChat";
import { REVIEW_MAX_TEXT, reviewComment, reviewWords } from "@/lib/reviewWords";
import { toneBox } from "@/lib/tones";
import { imageUrl } from "./chat/Bubble";

/**
 * Reseña: primero solo las estrellas; al elegirlas salen las frases para tocar, el comentario y los dos botones
 * (publicarla o que solo la vea el equipo). Con 1 o 2 estrellas se ofrece ayuda antes, y la puede publicar igual.
 */
export default function ReviewForm({ EN, base, token, shot, name, ask, rating, onRating, closes, onHelp, helpHref, helpBusy, onDone, children }: {
  EN: boolean; base: string; token: string;
  /** Captura de la entrega (id del mensaje) que puede acompañar la reseña. */
  shot: number | null;
  /** Con qué nombre saldría en la web («Ana P.»). */
  name: string;
  /** Lo que se dice encima de las estrellas. */
  ask?: string;
  rating: number; onRating: (n: number) => void;
  /** Enviarla cierra el chat (con 1 o 2 estrellas sigue abierto). */
  closes: boolean;
  /** Pedir ayuda por el chat, con lo que ya había escrito; null = ya no se puede desde aquí y va por WhatsApp (`helpHref`). */
  onHelp: ((said: string) => void) | null; helpHref: string; helpBusy: boolean;
  onDone: (r: OrderReview) => void;
  /** Lo que va debajo mientras no elige estrellas («Tengo un problema», «Ahora no»…). */
  children?: ReactNode;
}) {
  const id = useId();
  const [picked, setPicked] = useState<string[]>([]);
  const [text, setText] = useState("");
  const [withImage, setWithImage] = useState(true);
  const [busy, setBusy] = useState<"web" | "team" | null>(null);
  const [error, setError] = useState("");
  const sending = useRef(false); // dos toques seguidos dejaban dos «Reseña enviada» en el chat

  const options = reviewWords(rating, EN), bad = rating > 0 && rating <= 2;
  const words = options.filter((w) => picked.includes(w)); // al cambiar de estrellas, las que ya no tocan no se envían

  async function send(consent: boolean) {
    if (sending.current || !rating) return;
    sending.current = true;
    setBusy(consent ? "web" : "team"); setError("");
    const body = { rating, comment: reviewComment(words, text, EN), includeImage: !!shot && withImage, consent };
    const { data, error: err } = await api<{ success: boolean; status?: string }>(`${base}/review`, { method: "POST", body: JSON.stringify(body) });
    sending.current = false;
    setBusy(null);
    // Si eligió publicarla sale sola en la web (salvo que se retenga para revisarla).
    if (data?.success) onDone({ rating, comment: body.comment, consent, status: (data.status as OrderReview["status"] | undefined) ?? (consent ? "approved" : "private"), withImage: body.includeImage });
    else setError(EN ? "Couldn't send your review. Try again." : (err || "No se pudo enviar tu reseña. Inténtalo de nuevo."));
  }

  const spin = <Loader2 size={17} aria-hidden className="animate-spin" />;
  return (
    <form onSubmit={(e) => e.preventDefault() /* Enter en la casilla no publica: solo el botón */} className="space-y-3.5">
      <div>
        {ask && <p className="mb-1 text-sm font-semibold text-ink">{ask}</p>}
        <Stars value={rating} onChange={onRating} size={36} EN={EN} />
      </div>

      {bad && (
        <div className="space-y-2.5 rounded-xl p-3" style={toneBox("warn")}>
          <p className="text-[13px] leading-snug text-ink"><strong className="block text-sm">{EN ? "Did something go wrong?" : "¿Algo salió mal?"}</strong>
            {EN ? "Tell us and we'll sort it out." : "Cuéntanos y lo resolvemos."}</p>
          {onHelp ? (
            <button type="button" onClick={() => onHelp(reviewComment(words, text, EN))} disabled={helpBusy || !!busy} className="btn btn-secondary w-full">
              {helpBusy ? spin : <MessageCircleWarning size={17} aria-hidden />} {EN ? "Ask for help in the chat" : "Pedir ayuda por el chat"}
            </button>
          ) : (
            <a href={helpHref} target="_blank" rel="noopener noreferrer" className="btn btn-secondary w-full"><MessageCircle size={17} aria-hidden className="text-ok" /> {EN ? "Ask for help on WhatsApp" : "Pedir ayuda por WhatsApp"}</a>
          )}
        </div>
      )}

      {rating > 0 && <>
        <fieldset className="min-w-0">
          <legend className="field-label">{rating >= 4 ? (EN ? "What did you like?" : "¿Qué te gustó?") : bad ? (EN ? "What went wrong?" : "¿Qué falló?") : (EN ? "How did it go?" : "¿Cómo te fue?")}</legend>
          <div className="flex flex-wrap gap-2">
            {options.map((w) => {
              const on = picked.includes(w);
              return (
                <button key={w} type="button" aria-pressed={on} onClick={() => setPicked((p) => (on ? p.filter((x) => x !== w) : [...p, w]))}
                  className={`min-h-10 rounded-full border px-3.5 text-[13px] font-semibold transition-colors ${on ? "border-primary bg-primary-soft text-primary" : "border-line bg-card text-ink hover:border-primary"}`}>
                  {w}
                </button>
              );
            })}
          </div>
        </fieldset>
        <div>
          <label htmlFor={`${id}-c`} className="field-label">{EN ? "Anything else? (optional)" : "¿Algo más? (opcional)"}</label>
          <textarea id={`${id}-c`} value={text} onChange={(e) => setText(e.target.value)} maxLength={REVIEW_MAX_TEXT} rows={2} className="field resize-none" />
          {text.length > REVIEW_MAX_TEXT - 80 && <p className="mt-1 text-right text-xs text-subtle">{text.length}/{REVIEW_MAX_TEXT}</p>}
        </div>

        {shot && (
          <label className="flex cursor-pointer items-center gap-3 rounded-xl border border-line bg-page p-2 pr-3.5">
            {/* eslint-disable-next-line @next/next/no-img-element -- imagen privada del pedido */}
            <img src={imageUrl(token, shot)} alt="" className={`h-14 w-14 flex-shrink-0 rounded-lg object-cover transition-opacity ${withImage ? "" : "opacity-40"}`} />
            <span className="min-w-0 flex-1 text-[13px] leading-snug text-muted">
              <strong className="block text-ink">{EN ? "Add the delivery screenshot" : "Agregar la captura de la entrega"}</strong>
              {EN ? "The one we sent you when we delivered." : "La que te enviamos al entregar tu pedido."}
            </span>
            <input type="checkbox" checked={withImage} onChange={(e) => setWithImage(e.target.checked)} className="h-5 w-5 flex-shrink-0 accent-[var(--primary)]" />
          </label>
        )}

        {error && <p role="alert" className="text-[13px] font-semibold text-danger">{error}</p>}
        <div className="space-y-2">
          {/* Lo que pasa al tocar el botón se dice antes de tocarlo: publicarla es su decisión. */}
          <p className="text-[13px] leading-snug text-muted">
            {EN ? <>It will show on our website as <b className="text-ink">“{name}”</b>{shot && withImage ? ", with the screenshot" : ""}.</> : <>Se verá en nuestra web como <b className="text-ink">«{name}»</b>{shot && withImage ? ", con la captura" : ""}.</>}
            {closes && !bad && (EN ? " When you send it, this chat closes." : " Al enviarla, este chat se cierra.")}
          </p>
          <button type="button" onClick={() => void send(true)} disabled={!!busy || helpBusy} className="btn btn-primary w-full">{busy === "web" && spin} {EN ? "Publish my review" : "Publicar mi reseña"}</button>
          <button type="button" onClick={() => void send(false)} disabled={!!busy || helpBusy} className="btn btn-ghost w-full">{busy === "team" && spin} {EN ? "Send only to KidStore" : "Enviar solo a KidStore"}</button>
        </div>
      </>}
      {!rating && children}
    </form>
  );
}
