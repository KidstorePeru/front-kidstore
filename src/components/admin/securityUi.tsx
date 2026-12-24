"use client";
// Piezas que comparten los bloques de Panel → Seguridad (TabSeguridad.tsx y BackupBlock.tsx).
import { useEffect, useState, type ReactNode } from "react";
import { CheckCircle2, Clock, Copy, RefreshCw, type LucideIcon } from "lucide-react";
import { timeoutSignal } from "@/lib/timeoutSignal";
import { toneBox } from "@/lib/tones";

/** "old": el servidor de la tienda aún no tiene esa ruta (versión anterior). */
export type Load<T> = { state: "loading" } | { state: "error"; text: string } | { state: "old" } | { state: "ok"; data: T };

export async function call<T>(url: string, init?: RequestInit): Promise<Load<T>> {
  try {
    const res = await fetch(url, { cache: "no-store", ...init, signal: timeoutSignal(20_000) });
    if (res.status === 401) {
      window.location.replace(`/admin/login?next=${encodeURIComponent(window.location.pathname + window.location.search)}`);
      return { state: "loading" };
    }
    const json = await res.json().catch(() => null);
    if (res.ok && json?.success !== false && json) return { state: "ok", data: json as T };
    if (res.status === 404 && !json?.code) return { state: "old" };
    return { state: "error", text: json?.error || "No se pudo cargar." };
  } catch {
    return { state: "error", text: "No se pudo conectar. Revisa tu internet." };
  }
}

export function Card({ title, text, side, order, children }: { title: string; text?: string; side?: ReactNode; order: string; children: ReactNode }) {
  return (
    <section className={`panel min-w-0 p-5 sm:p-6 ${order}`}>
      <div className="flex min-h-9 items-center justify-between gap-3">
        <h2 className="min-w-0 text-lg font-bold leading-snug text-ink">{title}</h2>
        {side && <div className="flex-shrink-0">{side}</div>}
      </div>
      {text && <p className="mt-1 max-w-prose text-sm leading-relaxed text-muted">{text}</p>}
      <div className="mt-5">{children}</div>
    </section>
  );
}

export const Skeleton = ({ rows = 3 }: { rows?: number }) => (
  <div aria-hidden className="space-y-4">
    {Array.from({ length: rows }, (_, i) => (
      <div key={i} className="flex items-center gap-3">
        <span className="h-10 w-10 flex-shrink-0 animate-pulse rounded-xl bg-sunken" />
        <span className="flex-1 space-y-2">
          <span className="block h-3.5 w-3/4 animate-pulse rounded bg-sunken" />
          <span className="block h-3 w-1/3 animate-pulse rounded bg-sunken" />
        </span>
      </div>
    ))}
  </div>
);

export function Failed({ text, onRetry }: { text: string; onRetry: () => void }) {
  return (
    <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-xl px-4 py-3 text-sm" style={toneBox("danger")}>
      <span className="font-semibold">{text}</span>
      <button type="button" onClick={onRetry} className="btn btn-secondary btn-sm max-sm:min-h-11"><RefreshCw size={15} aria-hidden /> Reintentar</button>
    </div>
  );
}

export const Note = ({ children, icon: Icon = Clock }: { children: ReactNode; icon?: LucideIcon }) => (
  <p className="flex items-start gap-2.5 text-sm leading-relaxed text-muted"><Icon size={17} className="mt-0.5 flex-shrink-0 text-subtle" aria-hidden /><span>{children}</span></p>
);
export const NEEDS_UPDATE = "Se verá aquí cuando el servidor de la tienda tenga la versión nueva.";

export const Var = ({ children }: { children: ReactNode }) => <code className="whitespace-nowrap rounded-md bg-sunken px-1.5 py-0.5 font-mono text-[12.5px] font-semibold text-ink">{children}</code>;

export function CopyButton({ text, label, className = "btn btn-secondary btn-sm whitespace-nowrap max-sm:min-h-11 max-sm:flex-1 max-sm:px-2" }: { text: string; label: string; className?: string }) {
  const [state, setState] = useState<"" | "ok" | "bad">("");
  useEffect(() => { if (!state) return; const t = setTimeout(() => setState(""), 2500); return () => clearTimeout(t); }, [state]);
  const copy = async () => {
    try { await navigator.clipboard.writeText(text); setState("ok"); } catch { setState("bad"); }
  };
  return (
    <button type="button" className={className} aria-live="polite" onClick={() => void copy()}>
      {state === "ok" ? <CheckCircle2 size={16} aria-hidden /> : <Copy size={16} aria-hidden />}
      {state === "ok" ? "Copiado" : state === "bad" ? "Cópialo a mano" : label}
    </button>
  );
}
