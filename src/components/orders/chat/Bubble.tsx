"use client";
import { useState, type ReactNode } from "react";
import { CircleAlert, HandCoins, ImageOff, Lock, PackageCheck, ReceiptText, RotateCw, Trash2 } from "lucide-react";
import type { ChatMessage } from "@/lib/orderChat";
import type { OutItem } from "./useOutbox";
import { ClubCard, NitroCard } from "./CodeCards";
import styles from "./chat.module.css";

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "";
export const imageUrl = (token: string, id: number) => `${API_URL}/orders/track/${encodeURIComponent(token)}/messages/${id}/image`;

/** Cómo se llama una imagen del chat: comprobante, entrega, reembolso o imagen suelta. */
export function imageLabel(m: Pick<ChatMessage, "proof" | "newProof" | "delivery" | "refund">, EN: boolean) {
  return m.proof ? (EN ? "Your payment proof" : "Tu comprobante de pago")
    : m.newProof ? (EN ? "Your new screenshot" : "Tu nueva captura del pago")
    : m.delivery ? (EN ? "Your delivery" : "Captura de tu entrega")
    : m.refund ? (EN ? "Your refund" : "Captura de tu reembolso")
    : (EN ? "Image" : "Imagen");
}

export default function Bubble({ m, out, mine, first, fresh, EN, token, onOpen, onRetry, onDiscard, action }: {
  /** Mensaje del servidor… */
  m?: ChatMessage;
  /** …o uno que aún está saliendo de este aparato. */
  out?: OutItem;
  mine: boolean;
  first: boolean;
  fresh: boolean;
  EN: boolean;
  token: string;
  onOpen: (id: number) => void;
  onRetry: (clientId: string) => void;
  onDiscard: (clientId: string) => void;
  /** Botón dentro del mensaje (p. ej. «Enviar acceso» en el que lo pide). */
  action?: ReactNode;
}) {
  const failed = out?.state === "failed";
  const image = m ? m.kind === "image" : out?.kind === "image";
  const special = image && !!m && (m.proof || m.newProof || m.delivery || m.refund);
  const who = <span className="sr-only">{mine ? (EN ? "You: " : "Tú: ") : "KidStore: "}</span>;
  // Esquinas unidas dentro del grupo; la del último hace de «cola».
  const shape = mine
    ? `${first ? "" : "rounded-tr-md"} rounded-br-md`
    : `${first ? "" : "rounded-tl-md"} rounded-bl-md`;
  const color = mine ? styles.mine : "border border-line bg-card text-ink";

  let body: ReactNode;
  if (image) {
    const Icon = m?.delivery ? PackageCheck : m?.refund ? HandCoins : ReceiptText;
    body = (
      <div className={`overflow-hidden rounded-2xl ${shape} ${color}`}>
        {who}
        {special && <span className="flex items-center gap-1.5 px-3 py-2 text-[13px] font-semibold"><Icon size={15} aria-hidden /> {imageLabel(m!, EN)}</span>}
        <Picture src={m ? imageUrl(token, m.id) : out?.preview ?? ""} dim={!!out && out.state !== "sent"} EN={EN}
          label={m ? imageLabel(m, EN) : (EN ? "Image" : "Imagen")} onOpen={m ? () => onOpen(m.id) : undefined} />
        {m?.text && <span className="block whitespace-pre-wrap px-3 py-2 text-[15px] [overflow-wrap:anywhere]">{m.text}</span>}
      </div>
    );
  } else {
    body = (
      <div className={`rounded-2xl px-3.5 py-2.5 text-[15px] leading-relaxed ${shape} ${color}`}>
        {m?.kind === "access" ? (
          <span className="flex items-start gap-2.5">
            <Lock size={17} aria-hidden className="mt-1 flex-shrink-0" />
            <span>
              {who}
              <strong className="block">{EN ? "Account access sent" : "Acceso a tu cuenta enviado"}</strong>
              {m.item && <span className="block [overflow-wrap:anywhere]">{m.item}</span>}
              <span className="text-[13px]">
                {m.accessAvailable ? (EN ? "Encrypted. It's deleted automatically when your order ends." : "Cifrado. Se borra solo al terminar tu pedido.")
                                   : (EN ? "Already deleted." : "Ya se borró.")}
              </span>
            </span>
          </span>
        ) : m?.activationLink && !mine ? <>{who}<NitroCard url={m.activationLink} at={m.at} EN={EN} /></>
          : m?.clubCode && !mine ? <>{who}<ClubCard code={m.clubCode} EN={EN} /></>
          : <span className="whitespace-pre-wrap [overflow-wrap:anywhere]">{who}{mine ? (m?.text ?? out?.text) : <TeamText text={m?.text ?? ""} />}</span>}
        {/* En la computadora la misma acción ya está a la vista, en la columna de al lado. */}
        {action && <span className="mt-3 block lg:hidden">{action}</span>}
      </div>
    );
  }

  return (
    <div className={`flex max-w-full flex-col ${mine ? "items-end" : "items-start"} ${fresh ? styles.enter : ""}`}>
      {body}
      {failed && (
        <div role="alert" className="mt-1 flex max-w-[300px] flex-wrap items-center justify-end gap-x-1 text-[13px]">
          <span className="flex items-center gap-1 font-semibold text-danger">
            <CircleAlert size={14} aria-hidden className="flex-shrink-0" /> {out!.error ?? (EN ? "Not sent" : "No se envió")}
          </span>
          <button type="button" onClick={() => onRetry(out!.clientId)} className="btn btn-ghost btn-sm px-2 text-ink"><RotateCw size={14} aria-hidden /> {EN ? "Retry" : "Reintentar"}</button>
          <button type="button" onClick={() => onDiscard(out!.clientId)} aria-label={EN ? "Delete unsent message" : "Borrar mensaje no enviado"} className="btn btn-ghost btn-sm px-2"><Trash2 size={14} aria-hidden /></button>
        </div>
      )}
    </div>
  );
}

/** Miniatura con su sitio reservado: al cargar no empuja el chat. Si no carga, se puede volver a pedir. */
function Picture({ src, label, dim, onOpen, EN }: { src: string; label: string; dim: boolean; onOpen?: () => void; EN: boolean }) {
  const [tries, setTries] = useState(0);
  const [broken, setBroken] = useState(false);
  const box = "relative block h-[250px] w-[220px] max-w-full overflow-hidden bg-sunken sm:w-[240px]";
  if (broken) {
    return (
      <button type="button" onClick={() => { setBroken(false); setTries((t) => t + 1); }} className={`${box} text-muted`}>
        <span className="flex h-full flex-col items-center justify-center gap-2 px-4 text-[13px]">
          <ImageOff size={24} aria-hidden /> {EN ? "Couldn't load. Tap to try again." : "No cargó. Toca para intentarlo de nuevo."}
        </span>
      </button>
    );
  }
  // eslint-disable-next-line @next/next/no-img-element -- imagen privada del pedido (o vista previa local)
  const img = <img src={tries ? `${src}?r=${tries}` : src} alt={label} loading="lazy" decoding="async" onError={() => setBroken(true)}
    className={`h-full w-full object-cover object-top transition-opacity ${dim ? "opacity-60" : ""}`} />;
  return onOpen
    ? <button type="button" onClick={onOpen} aria-label={EN ? `Open: ${label}` : `Ver: ${label}`} className={`${box} cursor-zoom-in`}>{img}</button>
    : <span className={box}>{img}</span>;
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
      className={`font-semibold text-primary underline underline-offset-2 ${own ? "whitespace-nowrap" : "[overflow-wrap:anywhere]"}`}>{url}</a>{tail}</span>;
  })}</>;
}
