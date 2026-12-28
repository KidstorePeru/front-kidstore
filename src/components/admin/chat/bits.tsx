"use client";
// Piezas pequeñas del chat del panel.
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Check, ChevronLeft, ChevronRight, Copy, TriangleAlert, type LucideIcon } from "lucide-react";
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

/** Fila que se desliza de lado: con el dedo, con la rueda del mouse o con las flechas (en pantallas táctiles no salen; con mouse, solo si hay más por ver). */
export function ScrollRow({ children, label }: { children: ReactNode; label: string }) {
  const all = useRef<HTMLDivElement>(null), box = useRef<HTMLDivElement>(null), row = useRef<HTMLDivElement>(null);
  const moved = useRef(-1e4); // último clic en una flecha
  const [more, setMore] = useState({ left: false, right: false });
  useEffect(() => {
    const el = box.current, inner = row.current, outer = all.current;
    if (!el || !inner || !outer) return;
    const look = () => {
      const left = el.scrollLeft > 2, right = el.scrollLeft + el.clientWidth < el.scrollWidth - 2;
      setMore((m) => (m.left === left && m.right === right ? m : { left, right }));
    };
    const onWheel = (e: WheelEvent) => {
      if (e.ctrlKey || Math.abs(e.deltaX) > Math.abs(e.deltaY) || el.scrollWidth <= el.clientWidth) return;
      e.preventDefault();
      el.scrollLeft += e.deltaY * (e.deltaMode === 1 ? 30 : 1); // Firefox mide la rueda en líneas
    };
    const size = new ResizeObserver(look);
    size.observe(el); size.observe(inner);
    el.addEventListener("scroll", look, { passive: true });
    outer.addEventListener("wheel", onWheel, { passive: false }); // también encima de las flechas
    return () => { size.disconnect(); el.removeEventListener("scroll", look); outer.removeEventListener("wheel", onWheel); };
  }, []);
  const arrow = (side: "left" | "right") => {
    const Icon = side === "left" ? ChevronLeft : ChevronRight;
    return more[side] && (
      <button type="button" tabIndex={-1} aria-hidden title={side === "left" ? "Ver los anteriores" : "Ver más"} onMouseDown={(e) => e.preventDefault()}
        onClick={(e) => { moved.current = e.timeStamp; const el = box.current; el?.scrollBy({ left: (side === "left" ? -0.8 : 0.8) * el.clientWidth, behavior: "smooth" }); }}
        className={`absolute inset-y-0 z-10 flex w-12 items-center from-card from-60% to-transparent text-muted hover:text-ink [@media(pointer:coarse)]:hidden ${side === "left" ? "left-0 justify-start bg-gradient-to-r" : "right-0 justify-end bg-gradient-to-l"}`}>
        <span className="flex h-8 w-8 items-center justify-center rounded-full border border-line bg-card shadow-soft"><Icon size={17} aria-hidden /></span>
      </button>
    );
  };
  return (
    <div ref={all} className="relative min-w-0 flex-1">
      <div ref={box} role="group" aria-label={label}
        // Al llegar al final la flecha se va, y otro clic en el mismo sitio caería sobre un botón que no se quería tocar.
        onClickCapture={(e) => { if (e.timeStamp - moved.current < 900) { moved.current = e.timeStamp; e.stopPropagation(); } }}
        onFocus={(e) => { if (e.target.matches(":focus-visible")) e.target.scrollIntoView({ block: "nearest", inline: "nearest" }); }} // con Tab, que no quede bajo una flecha
        className="-my-1 scroll-px-12 overflow-x-auto py-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        <div ref={row} className="flex w-max gap-1.5">{children}</div>
      </div>
      {arrow("left")}{arrow("right")}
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
