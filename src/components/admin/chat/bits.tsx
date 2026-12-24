"use client";
// Piezas pequeñas del chat del panel.
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Check, Copy, TriangleAlert, type LucideIcon } from "lucide-react";
import { tone, type Tone } from "@/lib/tones";
import { copyText } from "../panel/ui";

/** Copiar: solo dice «Copiado» si de verdad copió. */
export function CopyButton({ text, what, label, className = "" }: { text: string; what?: string; label?: string; className?: string }) {
  const [state, setState] = useState<"idle" | "ok" | "fail">("idle");
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  const said = state === "ok" ? "Copiado" : state === "fail" ? "No se copió: cópialo a mano" : "";
  const Icon = state === "ok" ? Check : state === "fail" ? TriangleAlert : Copy;
  return (
    <button type="button" title={said || `Copiar ${what ?? ""}`.trim()} aria-label={label ? undefined : `Copiar ${what ?? "dato"}`}
      onClick={async () => {
        const ok = await copyText(text);
        setState(ok ? "ok" : "fail");
        clearTimeout(timer.current);
        timer.current = setTimeout(() => setState("idle"), ok ? 1800 : 4000);
      }}
      className={label ? `btn btn-secondary btn-sm min-h-10 lg:min-h-9 ${className}`
        : `flex h-10 min-w-10 flex-shrink-0 items-center justify-center gap-1 rounded-[10px] px-2 text-xs font-bold transition-colors hover:bg-card-hover lg:h-9 lg:min-w-9 ${state === "ok" ? "text-ok" : state === "fail" ? "text-danger" : "text-muted hover:text-ink"} ${className}`}>
      <Icon size={16} aria-hidden className={label && state === "ok" ? "text-ok" : label && state === "fail" ? "text-danger" : ""} />
      {label ? <span aria-hidden={!!said}>{state === "ok" ? "Copiado" : state === "fail" ? "No se copió" : label}</span> : state === "ok" ? <span aria-hidden>Copiado</span> : null}
      <span role="status" className="sr-only">{said}</span>
    </button>
  );
}

/** `act`: pide hacer algo (en el celular se ve sin abrir «Datos del pedido»). */
export interface NoteInfo { id: string; tone: Tone; Icon: LucideIcon; text: ReactNode; act?: boolean }

/** Aviso con su icono y su color. `compact`: dos líneas como mucho (en el celular se lee entero en «Datos del pedido»). */
export function Note({ note, compact = false, children }: { note: NoteInfo; compact?: boolean; children?: ReactNode }) {
  return (
    <div className="flex items-start gap-2 rounded-[10px] px-2.5 py-2 text-[13px] font-semibold leading-snug" style={tone(note.tone)}>
      <note.Icon size={16} aria-hidden className="mt-px flex-shrink-0" />
      <div className="min-w-0 flex-1 break-words">
        {compact ? <p className="line-clamp-2">{note.text}</p> : note.text}
        {children}
      </div>
    </div>
  );
}

/** Título de un bloque de datos. */
export const Heading = ({ children, right }: { children: ReactNode; right?: ReactNode }) => (
  <div className="flex min-h-6 items-center justify-between gap-2">
    <h4 className="text-[13px] font-bold text-ink">{children}</h4>
    {right}
  </div>
);

/** Error de una acción. */
export const ErrorLine = ({ children }: { children: ReactNode }) => (
  <p role="alert" className="flex items-start gap-1.5 text-[13px] font-semibold text-danger"><TriangleAlert size={16} aria-hidden className="mt-px flex-shrink-0" /> <span className="min-w-0 break-words">{children}</span></p>
);
