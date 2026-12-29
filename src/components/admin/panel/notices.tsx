"use client";
// Avisos de lo que acaba de llegar: una línea, se van solos y nunca tapan la cabecera ni el nombre del cliente.
import { useEffect } from "react";
import { MessageCircle, MessageCircleWarning, QrCode, ShoppingBag, X, type LucideIcon } from "lucide-react";
import { tone, type Tone } from "@/lib/tones";

export type NoticeKind = "pedido" | "mensaje" | "problema" | "tiktok";
export interface Notice { key: number; kind: NoticeKind; dbId: string; hasProof: boolean; title: string; detail: string; at: string }
export const NOTICE: Record<NoticeKind, { Icon: LucideIcon; tone: Tone; go: string }> = {
  pedido:   { Icon: ShoppingBag, tone: "primary", go: "Ver" },
  mensaje:  { Icon: MessageCircle, tone: "ok", go: "Abrir" },
  problema: { Icon: MessageCircleWarning, tone: "danger", go: "Atender" },
  tiktok:   { Icon: QrCode, tone: "warn", go: "Atender" },
};
/** 8 segundos; un problema se queda un poco más (y además sigue en Inicio y en Chats hasta resolverse). */
const LIFE = 8_000;

function Toast({ n, narrow = false, onOpen, onClose }: { n: Notice; narrow?: boolean; onOpen: (n: Notice) => void; onClose: (key: number) => void }) {
  const { Icon, tone: t, go } = NOTICE[n.kind];
  useEffect(() => {
    const timer = setTimeout(() => onClose(n.key), LIFE);
    return () => clearTimeout(timer);
  }, [n.key, onClose]);
  const icon = <span className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-lg" style={tone(t)}><Icon size={18} aria-hidden /></span>;
  const close = <button type="button" onClick={() => onClose(n.key)} aria-label="Cerrar aviso" className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-lg text-muted hover:bg-card-hover hover:text-ink"><X size={17} aria-hidden /></button>;
  const role = n.kind === "problema" ? "alert" : "status", box = "pointer-events-auto flex w-full items-center rounded-xl border border-line bg-card text-ink shadow-float";
  // En la columna de datos del chat no cabe un botón aparte: se toca el aviso entero.
  if (narrow) return (
    <div role={role} className={`${box} pr-1`}>
      <button type="button" onClick={() => onOpen(n)} className="flex min-w-0 flex-1 items-center gap-2.5 rounded-l-xl py-2 pl-2.5 text-left text-[13px] leading-snug hover:bg-card-hover">
        {icon}<span className="min-w-0"><b className="block truncate">{n.title}</b><span className="line-clamp-2 text-muted">{n.detail}</span><span className="sr-only">. {go}</span></span>
      </button>
      {close}
    </div>
  );
  return (
    <div role={role} className={`${box} h-14 gap-2.5 pl-2.5 pr-1.5`}>
      {icon}
      <p className="min-w-0 flex-1 line-clamp-2 text-[13px]"><b>{n.title}</b> <span className="text-muted">· {n.detail}</span></p>
      <button type="button" onClick={() => onOpen(n)} className="btn btn-soft btn-sm min-h-10 flex-shrink-0">{go}</button>
      {close}
    </div>
  );
}

/** En la PC, abajo a la derecha (hasta 3). En el celular, solo el último, sobre la barra de abajo. En Chats (`inline`) nunca
 *  tapan la conversación ni la caja de escribir: van encima de la columna de datos o, si no hay (menos de 1280 px), en su
 *  propia franja arriba. */
export function NoticeToasts({ items, inline, onOpen, onClose }: { items: Notice[]; inline: boolean; onOpen: (n: Notice) => void; onClose: (key: number) => void }) {
  if (!items.length) return null;
  const last = items.find((n) => n.kind === "problema") ?? items[0];
  return (
    <>
      <div className={`pointer-events-none fixed z-[80] hidden flex-col gap-2 ${inline ? "bottom-6 right-6 w-[288px] xl:flex 2xl:w-[364px]" : "bottom-5 right-5 w-[400px] lg:flex"}`}>
        {items.slice(0, inline ? 2 : 3).map((n) => <Toast key={n.key} n={n} narrow={inline} onOpen={onOpen} onClose={onClose} />)}
      </div>
      <div className={inline ? "flex-shrink-0 px-2 pt-2 lg:px-4 xl:hidden" : "pointer-events-none fixed inset-x-3 bottom-[calc(68px+env(safe-area-inset-bottom))] z-[80] lg:hidden"}>
        <Toast key={last.key} n={last} onOpen={onOpen} onClose={onClose} />
      </div>
    </>
  );
}
