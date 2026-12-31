"use client";
// Chat del pedido en "Mi pedido" (solo pedidos con comprobante). Aquí va el marco: cabecera, lista, caja de escribir y la
// pantalla completa del celular. La lectura está en chat/useOrderChat.ts y el envío en chat/useOutbox.ts.
import { type MouseEvent, type ReactNode, type Ref, useCallback, useImperativeHandle, useMemo, useRef, useState } from "react";
import { ArrowDown, ArrowLeft, ImagePlus, Lock, Maximize2, MessageCircle, MessagesSquare, RotateCcw, WifiOff } from "lucide-react";
import { whatsappLink } from "@/config/site";
import { codeLogin, needsAccess } from "@/lib/paymentProof";
import { lastId } from "@/lib/orderChat";
import { useChatScroll } from "@/lib/useChatScroll";
import { useMinute, useServiceHours } from "@/lib/useServiceHours";
import { HOURS, limaClock, openingLabel } from "@/lib/serviceHours";
import { type OrderChatData } from "./chat/useOrderChat";
import type { Outbox } from "./chat/useOutbox";
import { useTabAlert } from "./chat/useTabAlert";
import { isTouchScreen, useFullChat } from "./chat/useFullChat";
import MessageList, { TeamAvatar, unsaid } from "./chat/MessageList";
import Composer, { type ComposerHandle, type Outgoing } from "./chat/Composer";
import ImageViewer from "./chat/ImageViewer";
import { imageLabel, imageUrl } from "./chat/Bubble";
import type { QuickReply } from "./chat/quickReplies";
import { ChatBones } from "./OrderSkeleton";
import styles from "./chat/chat.module.css";

export interface ChatHandle {
  /** Pone un texto en la caja para completarlo (y en el celular abre el chat grande). */
  write: (text: string) => void;
}

export default function OrderChat({ ref, token, orderNo, EN, chat, out, full, onFull, replies, pin, action, codeBox = false, onReopen, reopening }: {
  ref: Ref<ChatHandle>;
  token: string;
  orderNo: number;
  EN: boolean;
  chat: OrderChatData;
  /** Lo que está saliendo de este aparato (la tarjeta de «qué sigue» también manda por aquí). */
  out: Outbox;
  /** Celular: el chat ocupa toda la pantalla. */
  full: boolean;
  onFull: (full: boolean) => void;
  replies: QuickReply[];
  /** Lo que toca hacer, a la vista también con el chat a pantalla completa. */
  pin: { title: string; label: string; onClick: () => void } | null;
  /** TikTok: tiene a la vista la casilla de su código. */
  codeBox?: boolean;
  /** Botón dentro del mensaje que lo pide. */
  action: { id: number; node: ReactNode } | null;
  onReopen: () => void;
  reopening: boolean;
}) {
  const { messages, loaded, offline, info, seenByAdmin, openedAt } = chat;
  const { pending, keyOf, send, retry, discard } = out;
  useTabAlert({ count: messages.filter((m) => m.from !== "customer").length, loaded, EN, title: `${EN ? "Order" : "Pedido"} #${orderNo} — KidStore` });

  const box = useRef<HTMLElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const composer = useRef<ComposerHandle>(null);
  const shown = messages.filter((m) => !unsaid(m)).length + pending.length;
  // Un envío que falla crece (aparece «Reintentar»): cuenta como novedad para que no quede tapado por la caja de escribir.
  const failed = pending.filter((p) => p.state === "failed").length;
  const { away, unseen, toBottom } = useChatScroll(list, {
    count: shown + failed, mine: pending.length > failed || (!failed && messages.at(-1)?.from === "customer"), ready: loaded,
  });
  useFullChat(full, () => onFull(false), box);

  useImperativeHandle(ref, () => ({
    write: (t) => { if (isTouchScreen()) onFull(true); composer.current?.write(t); },
  }));

  const after = lastId(messages);
  const submit = (l: Outgoing[]) => { send(l, after); if (isTouchScreen() && l.some((m) => m.image)) onFull(true); };
  const addFiles = (dt: DataTransfer | null) => {
    const files = [...(dt?.files ?? [])].filter((f) => f.type.startsWith("image/"));
    if (files.length) composer.current?.add(files);
    return files.length > 0;
  };
  const [dragging, setDragging] = useState(false);
  // Celular: tocar la conversación la abre a pantalla completa (no al tocar un enlace, un botón o una foto, ni al copiar un texto).
  const openFull = (e: MouseEvent<HTMLElement>) => {
    if (!full && isTouchScreen() && !(e.target as Element).closest("a, button, input, textarea, img, video") && !window.getSelection()?.toString()) onFull(true);
  };

  const images = useMemo(() => messages.filter((m) => m.kind === "image"), [messages]);
  const gallery = useMemo(() => images.map((m) => ({ src: imageUrl(token, m.id), label: imageLabel(m, EN) })), [images, token, EN]);
  const [viewing, setViewing] = useState<number | null>(null);
  const openImage = useCallback((id: number) => setViewing(images.findIndex((m) => m.id === id)), [images]);

  const hours = useServiceHours(), now = useMinute();
  const open = hours?.open ?? false;
  const canWrite = !loaded || chat.canWrite;
  const status = offline ? (EN ? "Reconnecting…" : "Reconectando…")
    : info.closed ? (EN ? "Chat closed · read only" : "Chat cerrado · solo lectura")
    : !hours || now === null ? ""
    : (open ? closingText(now, EN) : EN ? `We're back ${openingLabel(hours.next, true)}` : `Volvemos ${openingLabel(hours.next, false)}`)
      + (new Date(now).getTimezoneOffset() === 300 ? "" : EN ? " (Peru time)" : " (hora de Perú)"); // desde otro país, esa hora no es la suya

  return (
    <section id="chat" ref={box} aria-label={EN ? "Order chat" : "Chat del pedido"}
      className={full ? "screen-h fixed inset-x-0 top-0 z-[70] flex flex-col overflow-hidden bg-card pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)]"
        : "panel relative flex h-[clamp(420px,calc(100svh-230px),620px)] flex-col overflow-hidden lg:h-[max(460px,calc(100dvh-var(--nav)-40px))]"}
      // Pegar (Ctrl+V) o arrastrar capturas al chat: pasan a la bandeja para enviarlas.
      onPaste={(e) => { if (canWrite && addFiles(e.clipboardData)) e.preventDefault(); }}
      onDragOver={(e) => {
        if (!canWrite || ![...e.dataTransfer.types].includes("Files")) return;
        e.preventDefault();
        if (!dragging) setDragging(true);
      }}
      onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setDragging(false); }}
      onDrop={(e) => { setDragging(false); if (canWrite && addFiles(e.dataTransfer)) e.preventDefault(); }}>
      {dragging && (
        <div className="pointer-events-none absolute inset-2 z-20 flex items-center justify-center rounded-2xl border-2 border-dashed border-primary bg-card/95">
          <p className="flex items-center gap-2 text-[15px] font-bold text-ink"><ImagePlus size={20} aria-hidden /> {EN ? "Drop your images here" : "Suelta aquí tus imágenes"}</p>
        </div>
      )}

      {/* Con quién hablas y cuándo responden (por el horario: no se dice «en línea» porque no se sabe). */}
      <header className={`flex flex-shrink-0 items-center gap-3 border-b border-line bg-card py-2.5 ${full ? "sticky top-0 z-10 pl-1.5 pr-4" : "px-3 sm:px-4"}`}>
        {full && (
          <button type="button" onClick={() => onFull(false)} className="btn btn-ghost min-h-11 gap-1 px-2 text-sm"><ArrowLeft size={20} aria-hidden /> {EN ? "Back" : "Volver"}</button>
        )}
        <span className="relative flex-shrink-0">
          <TeamAvatar size={42} />
          <span aria-hidden className="absolute -bottom-0.5 -right-0.5 h-3.5 w-3.5 rounded-full border-2 border-card"
            style={{ background: offline || info.closed || !hours ? "var(--text-subtle)" : open ? "#16A34A" : "#F59E0B" }} />
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="text-base font-bold leading-tight text-ink">{full ? `KidStore · #${orderNo}` : (EN ? "Chat with KidStore" : "Chat con KidStore")}</h2>
          <p className={`text-[13px] leading-snug ${offline ? "font-semibold text-warn" : "text-muted"}`} role={offline ? "status" : undefined}>
            {offline && <WifiOff size={13} aria-hidden className="mr-1 inline align-[-2px]" />}{status}
          </p>
        </div>
        {!full && (
          <button type="button" onClick={() => onFull(true)} aria-label={EN ? "Open the chat full screen" : "Abrir el chat a pantalla completa"} className="btn btn-ghost btn-icon lg:hidden"><Maximize2 size={18} aria-hidden /></button>
        )}
      </header>

      {full && pin && (
        <div className="flex flex-shrink-0 items-center gap-3 border-b border-line bg-ok-soft px-4 py-2">
          <p className="min-w-0 flex-1 text-[13px] font-semibold leading-snug text-ink">{pin.title}</p>
          <button type="button" onClick={pin.onClick} className="btn btn-success btn-sm min-h-10 flex-shrink-0">{pin.label}</button>
        </div>
      )}

      <div className={`min-h-0 flex-1 ${styles.paper}`} onClick={openFull}>
        <div ref={list} role="log" aria-live="polite" aria-relevant="additions" aria-label={EN ? "Messages" : "Mensajes"} tabIndex={0}
          className={`relative h-full overflow-y-auto px-3 pt-3 focus-visible:outline-offset-[-3px] sm:px-5 ${full ? "overscroll-contain" : ""}`}>
          {!loaded ? <><span role="status" className="sr-only">{EN ? "Loading the chat…" : "Cargando el chat…"}</span><ChatBones /></> : shown === 0 ? (
            <div className="flex h-full flex-col items-center justify-center gap-2 px-6 text-center">
              <MessagesSquare size={30} aria-hidden className="text-primary" />
              <p className="text-[15px] font-bold text-ink">{EN ? "Write to us here" : "Escríbenos por aquí"}</p>
              <p className="text-sm text-muted">{chat.mode === "qr" ? (EN ? "Questions about this order or screenshots: everything stays in this chat." : "Dudas de este pedido o capturas: todo queda en este chat.")
                : EN ? "Questions about this order, screenshots or verification codes: everything stays in this chat." : "Dudas de este pedido, capturas o códigos de verificación: todo queda en este chat."}</p>
            </div>
          ) : (
            <MessageList messages={messages} pending={pending} keyOf={keyOf} seen={seenByAdmin} openedAt={openedAt} token={token} EN={EN} today={now === null ? undefined : new Date(now).toDateString()}
              onOpen={openImage} onRetry={retry} onDiscard={discard} action={action} />
          )}
        </div>
        {away && (
          <button type="button" onClick={toBottom}
            className="absolute bottom-3 right-3 z-20 inline-flex min-h-11 items-center gap-1.5 rounded-full border border-line bg-card px-3.5 text-[13px] font-bold text-ink shadow-float">
            <ArrowDown size={18} aria-hidden className="text-primary" />
            {unseen > 0 ? (EN ? `${unseen} new message${unseen > 1 ? "s" : ""}` : `${unseen} ${unseen > 1 ? "mensajes nuevos" : "mensaje nuevo"}`)
              : <span className="sr-only">{EN ? "Go to the last message" : "Ir al último mensaje"}</span>}
          </button>
        )}
      </div>

      {canWrite ? (
        <Composer ref={composer} token={token} EN={EN} full={full} replies={replies} onSend={submit} onFocus={() => { if (isTouchScreen()) onFull(true); }}
          secure={chat.mode === "qr" ? codeBox ? "box" : "qr" : chat.order?.status !== "processing" || !needsAccess(chat.kind) || (chat.access.accounts.length > 0 && chat.access.accounts.every((a) => codeLogin(a.game))) || (chat.club?.option && chat.club.choice !== "access" && !chat.accessSent) ? null : chat.accessSent ? "sent" : "button"} />
      ) : (
        <Closed EN={EN} chat={chat} orderNo={orderNo} onReopen={onReopen} busy={reopening} />
      )}

      <ImageViewer images={gallery} index={viewing} onIndex={setViewing} EN={EN} fileName={`kidstore-${orderNo}`} />
    </section>
  );
}

function closingText(now: number, EN: boolean) {
  const [, close] = HOURS[limaClock(now).day];
  const hour = `${close % 12 || 12} ${EN ? (close < 12 ? "AM" : "PM") : (close < 12 ? "a. m." : "p. m.")}`.replaceAll(" ", "\u00a0"); // que no se parta «p. m.»
  return EN ? `Open now · until ${hour}` : `Atendiendo ahora · hasta las ${hour}`;
}

/** Chat cerrado: se puede leer todo. Si acaba de decir que lo recibió, puede reabrirlo; si no, WhatsApp. */
function Closed({ EN, chat, orderNo, onReopen, busy }: { EN: boolean; chat: OrderChatData; orderNo: number; onReopen: () => void; busy: boolean }) {
  const msg = EN ? `Hi! I have a question about my KidStore order #${orderNo}.` : `¡Hola! Tengo una consulta sobre mi pedido #${orderNo} de KidStore.`;
  const { info, order, canReopen } = chat;
  return (
    <div className="flex flex-shrink-0 flex-col items-center gap-2.5 border-t border-line bg-card p-3.5 pb-[max(0.875rem,env(safe-area-inset-bottom))] text-center">
      <p className="flex items-center justify-center gap-1.5 text-[13px] text-muted">
        <Lock size={14} aria-hidden className="flex-shrink-0" />
        {order?.status === "refunded" ? (EN ? "Refund sent. This chat is closed." : "Reembolso hecho. Este chat se cerró.")
          : info.closed === "cancelled" ? (EN ? "This order was cancelled. This chat is closed." : "Este pedido fue cancelado. Este chat está cerrado.")
          : (EN ? "Order completed. This chat is closed." : "Pedido completado. Este chat se cerró.")}
      </p>
      {canReopen ? (
        <button type="button" onClick={onReopen} disabled={busy} className="btn btn-secondary btn-sm min-h-11"><RotateCcw size={16} aria-hidden /> {EN ? "Something went wrong? Reopen the chat" : "¿Algo salió mal? Reabrir el chat"}</button>
      ) : (
        <a href={whatsappLink(msg)} target="_blank" rel="noopener noreferrer" className="btn btn-secondary btn-sm min-h-11"><MessageCircle size={16} aria-hidden className="text-ok" /> {EN ? "Any problem? WhatsApp" : "¿Algún problema? WhatsApp"}</a>
      )}
    </div>
  );
}
