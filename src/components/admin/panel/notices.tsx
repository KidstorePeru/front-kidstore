"use client";
// Avisos de lo que acaba de llegar: una línea, se van solos y nunca tapan la cabecera ni el nombre del cliente.
import { useEffect } from "react";
import { MessageCircle, MessageCircleWarning, ShoppingBag, X, type LucideIcon } from "lucide-react";
import { tone, type Tone } from "@/lib/tones";

export type NoticeKind = "pedido" | "mensaje" | "problema";
export interface Notice { key: number; kind: NoticeKind; dbId: string; hasProof: boolean; title: string; detail: string; at: string }
export const NOTICE: Record<NoticeKind, { Icon: LucideIcon; tone: Tone; go: string }> = {
  pedido:   { Icon: ShoppingBag, tone: "primary", go: "Ver" },
  mensaje:  { Icon: MessageCircle, tone: "ok", go: "Abrir" },
  problema: { Icon: MessageCircleWarning, tone: "danger", go: "Atender" },
};
/** 8 segundos; un problema se queda un poco más (y además sigue en Inicio y en Chats hasta resolverse). */
const LIFE = 8_000;

function Toast({ n, onOpen, onClose }: { n: Notice; onOpen: (n: Notice) => void; onClose: (key: number) => void }) {
  const { Icon, tone: t, go } = NOTICE[n.kind];
  useEffect(() => {
    const timer = setTimeout(() => onClose(n.key), LIFE);
    return () => clearTimeout(timer);
  }, [n.key, onClose]);
  return (
    <div role={n.kind === "problema" ? "alert" : "status"} className="pointer-events-auto flex h-14 w-full items-center gap-2.5 rounded-xl border border-line bg-card pl-2.5 pr-1.5 text-ink shadow-float">
      <span className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-lg" style={tone(t)}><Icon size={18} aria-hidden /></span>
      <p className="min-w-0 flex-1 line-clamp-2 text-[13px]"><b>{n.title}</b> <span className="text-muted">· {n.detail}</span></p>
      <button type="button" onClick={() => onOpen(n)} className="btn btn-soft btn-sm min-h-10 flex-shrink-0">{go}</button>
      <button type="button" onClick={() => onClose(n.key)} aria-label="Cerrar aviso" className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-lg text-muted hover:bg-card-hover hover:text-ink"><X size={17} aria-hidden /></button>
    </div>
  );
}

/** En la PC, abajo a la derecha (hasta 3). En el celular, solo el último: sobre la barra de abajo o, en Chats (`inline`),
 *  en su propia franja para no tapar ni la conversación ni la caja de escribir. */
export function NoticeToasts({ items, inline, onOpen, onClose }: { items: Notice[]; inline: boolean; onOpen: (n: Notice) => void; onClose: (key: number) => void }) {
  if (!items.length) return null;
  const last = items.find((n) => n.kind === "problema") ?? items[0];
  return (
    <>
      <div className="pointer-events-none fixed bottom-5 right-5 z-[80] hidden w-[400px] flex-col gap-2 lg:flex">
        {items.slice(0, 3).map((n) => <Toast key={n.key} n={n} onOpen={onOpen} onClose={onClose} />)}
      </div>
      <div className={inline ? "flex-shrink-0 px-2 pt-2 lg:hidden" : "pointer-events-none fixed inset-x-3 bottom-[calc(68px+env(safe-area-inset-bottom))] z-[80] lg:hidden"}>
        <Toast key={last.key} n={last} onOpen={onOpen} onClose={onClose} />
      </div>
    </>
  );
}
