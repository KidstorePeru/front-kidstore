"use client";
// Preguntas y avisos del panel: la misma ventana para todo lo delicado (en lugar de los cuadros grises del navegador) y un
// solo aviso abajo para «guardado» o «no se pudo». Se usan desde cualquier función: `await ask(…)`, `snack(…)`.
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { CircleCheck, TriangleAlert, X } from "lucide-react";
import Dialog from "@/components/ui/Dialog";

export interface AskOptions {
  title: string;
  /** Texto (respeta los saltos de línea) o contenido propio. */
  body?: ReactNode;
  confirm?: string;
  cancel?: string;
  tone?: "primary" | "success" | "danger";
  /** Un campo para escribir (motivo). `required`: sin texto no se puede confirmar. */
  input?: { label: string; placeholder?: string; max?: number; required?: boolean; rows?: number };
  /** Casilla que hay que marcar para poder seguir. */
  check?: string;
  width?: number;
}
interface Request { options: AskOptions; done: (r: { text: string } | null) => void }
let show: ((r: Request) => void) | null = null;

/** Pregunta y espera la respuesta: null = se arrepintió. */
export function ask(options: AskOptions): Promise<{ text: string } | null> {
  return new Promise((done) => {
    if (show) return show({ options, done });
    done(window.confirm([options.title, typeof options.body === "string" ? options.body : ""].filter(Boolean).join("\n\n")) ? { text: "" } : null);
  });
}

export function AskHost() {
  const [req, setReq] = useState<Request | null>(null);
  const [text, setText] = useState(""), [checked, setChecked] = useState(false);
  const main = useRef<HTMLButtonElement>(null), field = useRef<HTMLTextAreaElement>(null);
  const id = useId();
  useEffect(() => {
    show = (r) => { setText(""); setChecked(false); setReq((prev) => { prev?.done(null); return r; }); };
    return () => { show = null; };
  }, []);
  const o = req?.options;
  const close = (r: { text: string } | null) => { req?.done(r); setReq(null); };
  const missing = (!!o?.input?.required && !text.trim()) || (!!o?.check && !checked);
  return (
    <Dialog open={!!req} onClose={() => close(null)} title={o?.title ?? ""} header={<p aria-hidden className="py-1.5 text-base font-bold leading-snug text-ink font-readex">{o?.title}</p>} width={o?.width ?? 460} keepOnOutside={!!o?.input}
      initialFocus={o?.input ? field : o?.tone === "danger" ? undefined : main}
      footer={o && (
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button type="button" onClick={() => close(null)} className="btn btn-secondary">{o.cancel ?? "No, volver"}</button>
          <button type="button" ref={main} disabled={missing} onClick={() => close({ text: text.trim() })}
            className={`btn ${o.tone === "danger" ? "btn-danger" : o.tone === "success" ? "btn-success" : "btn-primary"}`}>{o.check && !checked ? "Marca la casilla para seguir" : o.confirm ?? "Sí, continuar"}</button>
        </div>
      )}>
      {o && (
        <div className="space-y-4 text-sm leading-relaxed text-muted">
          {typeof o.body === "string" ? <p className="whitespace-pre-line break-words">{o.body}</p> : o.body}
          {o.check && (
            <label className="flex min-h-11 cursor-pointer items-start gap-3 rounded-xl border border-line-strong bg-card p-3 font-semibold text-ink">
              <input type="checkbox" checked={checked} onChange={(e) => setChecked(e.target.checked)} className="mt-0.5 h-5 w-5 flex-shrink-0 accent-[var(--primary)]" />
              <span>{o.check}</span>
            </label>
          )}
          {o.input && (
            <div>
              <label htmlFor={id} className="field-label">{o.input.label}</label>
              <textarea id={id} ref={field} rows={o.input.rows ?? 3} value={text} maxLength={o.input.max ?? 300} placeholder={o.input.placeholder}
                onChange={(e) => setText(e.target.value)} className="field resize-y" />
            </div>
          )}
        </div>
      )}
    </Dialog>
  );
}

// ── Aviso breve ──
export interface Snack { text: string; ok?: boolean; action?: { label: string; run: () => void }; ms?: number }
let push: ((s: Snack | null) => void) | null = null;
export const snack = (s: Snack | null) => push?.(s);

/** `overChat`: en el celular, sobre la caja de escribir del chat (y del teclado, si está abierto). */
export function SnackHost({ overChat = false }: { overChat?: boolean }) {
  const [item, setItem] = useState<(Snack & { key: number }) | null>(null);
  const n = useRef(0);
  useEffect(() => {
    push = (s) => setItem(s && { ...s, key: ++n.current });
    return () => { push = null; };
  }, []);
  // Cada aviso trae su propio reloj: el de uno anterior ya no puede borrar el nuevo.
  useEffect(() => {
    if (!item) return;
    const t = setTimeout(() => setItem(null), item.ms ?? (item.ok === false ? 9000 : item.action ? 7000 : 4000));
    return () => clearTimeout(t);
  }, [item]);
  if (!item) return null;
  const bad = item.ok === false;
  return (
    <div className={`pointer-events-none fixed inset-x-3 z-[95] flex justify-center lg:bottom-6 ${overChat ? "bottom-[calc(116px+var(--ks-keyboard,0px)+env(safe-area-inset-bottom))]" : "bottom-[calc(72px+env(safe-area-inset-bottom))]"}`}>
      <div key={item.key} role={bad ? "alert" : "status"}
        className="pointer-events-auto flex max-w-xl items-center gap-2.5 rounded-xl border border-line bg-card py-1.5 pl-3.5 pr-1.5 text-[13px] font-semibold text-ink shadow-float">
        {bad ? <TriangleAlert size={17} className="flex-shrink-0 text-danger" aria-hidden /> : <CircleCheck size={17} className="flex-shrink-0 text-ok" aria-hidden />}
        <span className="min-w-0 break-words py-1.5">{item.text}</span>
        {item.action && (
          <button type="button" onClick={() => { item.action!.run(); setItem(null); }} className="btn btn-soft btn-sm flex-shrink-0">{item.action.label}</button>
        )}
        <button type="button" onClick={() => setItem(null)} aria-label="Cerrar aviso" className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-lg text-muted hover:bg-card-hover hover:text-ink">
          <X size={16} aria-hidden />
        </button>
      </div>
    </div>
  );
}
