"use client";
import { type Ref, useEffect, useImperativeHandle, useRef, useState } from "react";
import { ImagePlus, Loader2, Lock, SendHorizontal, ShieldAlert, X } from "lucide-react";
import { CHAT_MAX_TEXT, hasCode, isBlank, looksLikeCode, looksLikePassword } from "@/lib/orderChat";
import { prepareProof } from "@/lib/paymentProof";
import { needsMore, type QuickReply } from "./quickReplies";
import styles from "./chat.module.css";

/** Imágenes que se envían de una vez (pegadas, arrastradas o elegidas). */
const MAX_AT_ONCE = 6;

export interface ComposerHandle {
  /** Pone un texto para completar y deja el cursor al final. */
  write: (text: string) => void;
  add: (files: File[]) => void;
}
interface Draft { id: string; data?: string; preview?: string }
export type Outgoing = { text?: string; image?: { data: string; preview: string } };

export default function Composer({ ref, token, EN, full, secure, replies, onSend, onFocus }: {
  ref: Ref<ComposerHandle>;
  token: string;
  EN: boolean;
  /** Celular: el chat ocupa toda la pantalla. */
  full: boolean;
  /** El pedido pide el acceso a la cuenta: se recuerda que la contraseña no va por aquí («button»: aún falta enviarlo).
   *  «qr»: TikTok, que tampoco lleva códigos. */
  secure: "button" | "sent" | "qr" | "box" | null;
  replies: QuickReply[];
  onSend: (list: Outgoing[]) => void;
  onFocus: () => void;
}) {
  // Lo escrito no se pierde al recargar o al salir un momento de la página.
  const draftKey = `ks-chat-draft:${token.slice(0, 20)}`;
  const [text, setText] = useState(() => { try { return sessionStorage.getItem(draftKey) ?? ""; } catch { return ""; } });
  const [tray, setTray] = useState<Draft[]>([]);
  const [error, setError] = useState("");
  const [used, setUsed] = useState<string[]>([]);
  // En la PC se recuerda que se puede pegar una captura con Ctrl+V (el chat solo se dibuja en el navegador).
  const [wide] = useState(() => window.matchMedia("(min-width: 1024px) and (pointer: fine)").matches);
  const input = useRef<HTMLTextAreaElement>(null);
  const file = useRef<HTMLInputElement>(null);

  const code = (secure === "qr" || secure === "box") && hasCode(text); // no se guarda en el navegador
  useEffect(() => {
    try { if (text && !code) sessionStorage.setItem(draftKey, text); else sessionStorage.removeItem(draftKey); } catch { /* sin almacenamiento */ }
    const el = input.current;
    if (el && !CSS.supports("field-sizing", "content")) { el.style.height = "auto"; el.style.height = `${Math.min(el.scrollHeight + 2, 132)}px`; }
  }, [text, draftKey, code]);

  function write(value: string) {
    setText(value);
    requestAnimationFrame(() => { const el = input.current; if (el) { el.focus(); el.setSelectionRange(el.value.length, el.value.length); } });
  }

  // Las imágenes pasan primero por la bandeja: se ven y se quitan antes de enviarlas.
  async function add(files: File[]) {
    const images = files.filter((f) => f.type.startsWith("image/"));
    const room = MAX_AT_ONCE - tray.length;
    const taken = images.slice(0, Math.max(0, room)).map((f) => ({ f, id: `${Date.now()}-${Math.random()}` }));
    setError(images.length < files.length ? (EN ? "Only images can be sent." : "Solo se pueden enviar imágenes.")
      : images.length > room ? (EN ? `Up to ${MAX_AT_ONCE} images at a time.` : `Hasta ${MAX_AT_ONCE} imágenes a la vez.`) : "");
    setTray((l) => [...l, ...taken.map(({ id }) => ({ id }))]);
    for (const { f, id } of taken) {
      try {
        const p = await prepareProof(f);
        setTray((l) => l.map((d) => (d.id === id ? { ...d, data: p.data, preview: p.preview } : d)));
      } catch (e) {
        setTray((l) => l.filter((d) => d.id !== id));
        setError(e instanceof Error && e.message === "too-big" ? (EN ? `“${f.name}” is too big.` : `«${f.name}» es demasiado grande.`)
          : e instanceof Error && e.message === "blank" ? (EN ? `“${f.name}” came out blank or cut off. Take another screenshot and send that one.` : `«${f.name}» salió en blanco o cortada. Haz otra captura y envía esa.`)
          : (EN ? `We couldn't read “${f.name}”.` : `No pudimos leer «${f.name}».`));
      }
    }
  }
  useImperativeHandle(ref, () => ({ write, add }));

  const clean = isBlank(text) ? "" : text.trim();
  const over = clean.length > CHAT_MAX_TEXT;
  const preparing = tray.some((d) => !d.data);
  const ready = !preparing && !over && (!!clean || tray.length > 0);
  function send() {
    if (!ready) return;
    onSend([...tray.map((d) => ({ image: { data: d.data!, preview: d.preview! } })), ...(clean ? [{ text: clean }] : [])]);
    setText(""); setTray([]); setError("");
  }
  function quick(r: QuickReply) {
    if (needsMore(r)) { write(r.text); return; }
    setUsed((u) => [...u, r.label]);
    onSend([{ text: r.text }]);
  }

  const chips = clean || tray.length ? [] : replies.filter((r) => !used.includes(r.label));
  const secret = (code && (looksLikeCode(text) || looksLikePassword(text))) || (!!secure && /contrase|password|clave/i.test(text));

  return (
    <div className={`flex-shrink-0 border-t border-line bg-card p-2.5 sm:p-3 ${full ? "pb-[max(0.625rem,var(--safe-b))] sm:pb-[max(0.75rem,var(--safe-b))]" : ""}`}>
      {error && <p role="alert" className="mb-2 px-1 text-[13px] font-semibold text-danger">{error}</p>}

      {chips.length > 0 && (
        <div className={`-mx-2.5 mb-2 flex gap-2 overflow-x-auto px-2.5 sm:mx-0 sm:flex-wrap sm:px-0 ${styles.chips}`} aria-label={EN ? "Quick replies" : "Respuestas rápidas"} role="group">
          {chips.map((r) => (
            <button key={r.label} type="button" onClick={() => quick(r)}
              className="min-h-10 flex-shrink-0 rounded-full border border-line bg-page px-3.5 text-[13px] font-semibold text-ink transition-colors hover:border-primary hover:text-primary">
              {r.label}
            </button>
          ))}
        </div>
      )}

      {tray.length > 0 && (
        <div className="mb-2 rounded-xl border border-line bg-page p-2.5">
          <p className="mb-2 text-[13px] font-semibold text-ink">{EN ? "Ready to send. Check that they look right:" : "Listas para enviar. Revisa que se vean bien:"}</p>
          <ul className="flex flex-wrap gap-2.5">
            {tray.map((d, i) => (
              <li key={d.id} className="relative h-20 w-16">
                {d.preview
                  // eslint-disable-next-line @next/next/no-img-element -- vista previa local (data URL)
                  ? <img src={d.preview} alt={EN ? `Image ${i + 1}` : `Imagen ${i + 1}`} className="h-full w-full rounded-lg border border-line object-cover object-top" />
                  : <span className="flex h-full w-full items-center justify-center rounded-lg bg-sunken"><Loader2 size={18} aria-hidden className="animate-spin text-subtle" /></span>}
                <button type="button" onClick={() => setTray((l) => l.filter((x) => x.id !== d.id))} aria-label={EN ? `Remove image ${i + 1}` : `Quitar imagen ${i + 1}`}
                  className="absolute -right-3 -top-3 flex h-9 w-9 items-center justify-center">
                  <span className="flex h-6 w-6 items-center justify-center rounded-full border border-line bg-card text-ink shadow-soft"><X size={14} aria-hidden /></span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="flex items-end gap-2">
        <button type="button" onClick={() => file.current?.click()} aria-label={EN ? "Attach images" : "Adjuntar imágenes"} title={EN ? "Attach images" : "Adjuntar imágenes"}
          className="btn btn-ghost btn-icon min-h-[46px]">
          <ImagePlus size={21} aria-hidden />
        </button>
        <textarea ref={input} value={text} rows={1} maxLength={CHAT_MAX_TEXT * 5} enterKeyHint="send" aria-label={EN ? "Message to KidStore" : "Mensaje para KidStore"} aria-invalid={over}
          onFocus={onFocus}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); send(); } }}
          placeholder={tray.length ? (EN ? "Message…" : "Mensaje…") : wide ? (EN ? "Write your message… (Ctrl+V pastes an image)" : "Escribe tu mensaje… (Ctrl+V pega una imagen)") : (EN ? "Write your message…" : "Escribe tu mensaje…")}
          className="field max-h-[132px] min-w-0 flex-1 resize-none bg-page [field-sizing:content]" />
        {/* Al tocar enviar no se cierra el teclado: el foco sigue en la caja. */}
        <button type="button" onPointerDown={(e) => e.preventDefault()} onClick={send} disabled={!ready} aria-label={tray.length ? (EN ? "Send images" : "Enviar imágenes") : (EN ? "Send message" : "Enviar mensaje")}
          className={`btn btn-primary min-h-[46px] ${tray.length ? "" : "btn-icon"}`}>
          {preparing ? <Loader2 size={20} aria-hidden className="animate-spin" /> : <SendHorizontal size={20} aria-hidden />}
          {tray.length > 0 && <span>{EN ? "Send" : "Enviar"}</span>}
        </button>
      </div>
      <input ref={file} type="file" accept="image/*" multiple hidden aria-label={EN ? "Images" : "Imágenes"}
        onChange={(e) => { const fs = [...(e.target.files ?? [])]; e.target.value = ""; if (fs.length) add(fs); }} />

      {/* Lo que pega de más no se corta en silencio: se le dice, y no pierde nada. */}
      {over ? <p role="alert" className="mt-1.5 px-1 text-[13px] font-semibold text-danger">{EN ? `Too long: ${clean.length} of ${CHAT_MAX_TEXT} characters. Split it into two messages.` : `Muy largo: ${clean.length} de ${CHAT_MAX_TEXT} caracteres. Divídelo en dos mensajes.`}</p>
        : clean.length > CHAT_MAX_TEXT - 100 && <p className="mt-1 text-right text-xs text-subtle">{clean.length}/{CHAT_MAX_TEXT}</p>}
      {secure && (
        // En el celular se escribe a pantalla completa: ahí sale siempre. En la vista pequeña le quitaba sitio a los mensajes.
        <p role={secret ? "alert" : undefined} className={`mt-2 flex items-center gap-1.5 px-1 text-xs ${secret ? "font-semibold text-warn" : `text-subtle ${full ? "" : "max-lg:pointer-coarse:hidden"}`}`}>
          {secret ? <ShieldAlert size={14} aria-hidden className="flex-shrink-0" /> : <Lock size={13} aria-hidden className="flex-shrink-0" />}
          {secure === "box" ? (EN ? "Your code goes in the “TikTok code” box, not in the chat." : "Tu código va en la casilla «Código de TikTok», no en el chat.")
            : secure === "qr" ? (EN ? "Never type codes or passwords in the chat." : "Nunca escribas códigos ni contraseñas en el chat.")
            : secure === "button" ? (EN ? "Don't type your password here: use the green button." : "No escribas tu contraseña aquí: usa el botón verde.")
            : (EN ? "Never type passwords here." : "Nunca escribas contraseñas aquí.")}
        </p>
      )}
    </div>
  );
}
