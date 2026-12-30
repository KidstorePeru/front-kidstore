"use client";
// Piezas pequeñas que comparten las pestañas del panel.
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Check, CheckCheck, Copy, CloudOff, History as HistoryIcon, Loader2, MessageCircle, RefreshCw, Search, X, type LucideIcon } from "lucide-react";
import { undone } from "@/lib/autoOrders";
import { clubCodeOption, deliveryKind, needsAccess } from "@/lib/paymentProof";
import { isTiktok } from "../chat/tiktok";
import { orderInfoText } from "../orderFields";
import { money1, waLink } from "./format";
import { paymentName, statusOf } from "./status";
import type { History, Order } from "./types";

/** Copia al portapapeles; false si el navegador no lo permitió. */
export async function copyText(text: string): Promise<boolean> {
  try { await navigator.clipboard.writeText(text); return true; } catch { /* sin permiso: se intenta lo de abajo */ }
  try {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.setAttribute("readonly", "");
    ta.style.cssText = "position:fixed;top:0;left:0;opacity:0;";
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand("copy");
    ta.remove();
    return ok;
  } catch { return false; }
}

/** Copiar: solo dice «Copiado» si de verdad copió. */
export function CopyBtn({ text, label, what }: { text: string; label?: string; what?: string }) {
  const [state, setState] = useState<"idle" | "ok" | "fail">("idle");
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);
  return (
    <button type="button" aria-label={label ? undefined : `Copiar ${what ?? text}`} title={state === "fail" ? "El navegador no dejó copiar: selecciónalo y cópialo a mano" : undefined}
      onClick={async () => {
        const ok = await copyText(text);
        setState(ok ? "ok" : "fail");
        if (timer.current) clearTimeout(timer.current);
        timer.current = setTimeout(() => setState("idle"), ok ? 1800 : 4000);
      }}
      className={`inline-flex min-h-9 flex-shrink-0 items-center gap-1.5 rounded-lg border border-line bg-card px-2.5 text-xs font-semibold transition-colors hover:border-primary ${state === "ok" ? "text-ok" : state === "fail" ? "text-danger" : "text-muted hover:text-ink"}`}>
      {state === "ok" ? <CheckCheck size={14} aria-hidden /> : <Copy size={14} aria-hidden />}
      <span aria-live="polite">{state === "ok" ? "Copiado" : state === "fail" ? "No se copió" : label ?? <span className="max-sm:sr-only">Copiar</span>}</span>
    </button>
  );
}

/** Texto de WhatsApp según el estado del pedido. */
function waText(order: Order): string {
  return [
    `¡Hola ${order.customerName}! 👋 Te escribo de KidStore por tu pedido #${order.id}:`,
    "",
    ...order.items.map((i) => `• ${i.name}${i.quantity > 1 ? ` x${i.quantity}` : ""}`),
    "",
    `Total: ${money1(order.total, order.currency)} — ${paymentName(order.paymentMethod)}`,
    "",
    order.status === "pendiente"
      ? "¿Me confirmas el comprobante de pago para procesarlo? 🎮"
      : order.status === "verificar"
      ? "Recibimos tu comprobante y lo estamos verificando. En unos minutos te confirmo. 🙌"
      : order.status === "procesando" && order.hasProof && isTiktok(order) // sin contraseña: aprueba desde su app
      ? "¡Tu pago está confirmado! ✅ Cuando tengas tu TikTok a la mano, abre la página de tu pedido y toca «Estoy listo»: ahí te sale cómo aprobar desde tu app. Nunca te pedimos tu contraseña. 🎮"
      : order.status === "procesando" && order.hasProof && order.clubChoice !== "access" && clubCodeOption(undone(order.items).map((i) => i.slug ?? ""))
      // El Club con código no pide su cuenta; y si aún no elige, en su página no está el botón del acceso.
      ? order.clubCodeSent ? "¡Tu código del Club de Fortnite ya está listo! ✅ Lo tienes en el chat, en la página de tu pedido. 🎮"
        : order.clubChoice === "code" ? "¡Tu pago está confirmado! ✅ Estamos preparando tu código del Club de Fortnite: te llega por el chat, en la página de tu pedido. 🎮"
        : "¡Tu pago está confirmado! ✅ Abre la página de tu pedido y elige cómo activar tu Club de Fortnite: con un código o que lo activemos nosotros. 🎮"
      : order.status === "procesando" && order.hasProof && needsAccess(deliveryKind(undone(order.items).map((i) => i.slug ?? "")))
      // El acceso va siempre por el botón seguro de su pedido, no por WhatsApp.
      ? "¡Tu pago está confirmado! ✅ Para la entrega necesito entrar a tu cuenta: en la página de tu pedido toca «Enviar acceso de forma segura» y completa lo que te pide. Si te llega un código de verificación, envíamelo. 🎮"
      : order.status === "procesando" && order.hasProof
      ? "¡Tu pago está confirmado! ✅ Ya estoy con tu entrega: te aviso apenas esté lista. 🎮"
      : order.status === "entregado"
      ? "¡Listo, tu pedido fue entregado! ✅ Gracias por comprar en KidStore. 💜"
      : order.status === "rechazado"
      ? `No pudimos confirmar tu pago${order.statusNote ? ` (${order.statusNote})` : ""}. ¿Me ayudas a revisarlo? 🙏`
      : "Seguimos con la entrega. Cualquier duda me dices. 🎮",
  ].join("\n");
}
export const orderWhatsApp = (o: Order) => waLink(o.phone, waText(o));
/** Todo el pedido en texto (el mismo resumen que "Copiar todo" en el chat). */
export const orderSummaryText = (o: Order) => orderInfoText(o, statusOf(o.status).label);

export function WhatsAppButton({ order, className = "btn btn-secondary btn-sm" }: { order: Order; className?: string }) {
  const link = orderWhatsApp(order);
  if (!link) return null;
  return (
    <a href={link} target="_blank" rel="noopener noreferrer" className={className}>
      <MessageCircle size={16} className="text-ok" aria-hidden /> WhatsApp
    </a>
  );
}

export function SectionTitle({ children, right, className = "" }: { children: ReactNode; right?: ReactNode; className?: string }) {
  return (
    <div className={`mb-2.5 flex flex-wrap items-center justify-between gap-2 ${className}`}>
      <h3 className="text-[13px] font-bold text-ink">{children}</h3>
      {right}
    </div>
  );
}

export const chipClass = (on: boolean) =>
  `inline-flex min-h-10 flex-shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border px-3.5 text-[13px] font-semibold transition-colors lg:min-h-9 ${on ? "border-primary bg-primary text-on-primary" : "border-line bg-card text-muted hover:border-primary hover:text-ink"}`;
/** Botones de filtro con su cantidad (en el celular, una fila que se desliza de lado). `children`: algo más al final de la fila. */
export function Chips<T extends string>({ value, onChange, options, label, className = "", children }: {
  value: T; onChange: (v: T) => void; options: { id: T; label: string; n?: number; Icon?: LucideIcon }[]; label: string; className?: string; children?: ReactNode;
}) {
  return (
    <div role="group" aria-label={label} className={`flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden max-sm:-mx-4 max-sm:px-4 sm:flex-wrap sm:overflow-visible sm:pb-0 ${className}`}>
      {options.map(({ id, label: text, n, Icon }) => {
        const on = value === id;
        return (
          <button key={id} type="button" aria-pressed={on} onClick={() => onChange(id)} className={chipClass(on)}>
            {Icon && <Icon size={15} aria-hidden />} {text}
            {n !== undefined && <span className={`tabular-nums ${on ? "" : "text-subtle"}`}>{n}</span>}
          </button>
        );
      })}
      {children}
    </div>
  );
}

export function SearchBox({ value, onChange, placeholder, label, className = "" }: { value: string; onChange: (v: string) => void; placeholder: string; label: string; className?: string }) {
  return (
    <div className={`relative ${className}`}>
      <Search size={17} aria-hidden className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-subtle" />
      <input type="search" value={value} onChange={(e) => onChange(e.target.value)} aria-label={label} placeholder={placeholder} autoComplete="off"
        className="field pl-10 pr-11 [&::-webkit-search-cancel-button]:hidden" />
      {value && (
        <button type="button" onClick={() => onChange("")} aria-label="Borrar la búsqueda" className="absolute right-1 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-lg text-muted hover:text-ink">
          <X size={16} aria-hidden />
        </button>
      )}
    </div>
  );
}

export function Empty({ Icon, title, text, children }: { Icon: LucideIcon; title: string; text?: ReactNode; children?: ReactNode }) {
  return (
    <div className="panel flex flex-col items-center px-6 py-12 text-center">
      <span className="mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-primary-soft text-primary"><Icon size={26} aria-hidden /></span>
      <p className="text-[15px] font-bold text-ink">{title}</p>
      {text && <p className="mt-1 max-w-md text-sm text-muted">{text}</p>}
      {children && <div className="mt-4 flex flex-wrap justify-center gap-2">{children}</div>}
    </div>
  );
}

/** Primera carga: huecos grises con el mismo tamaño que lo que va a salir. */
export function Loading({ label, n = 4, h = 92 }: { label: string; n?: number; h?: number }) {
  return (
    <div role="status" className="space-y-3">
      <p className="text-sm font-semibold text-muted">{label}</p>
      {Array.from({ length: n }, (_, i) => <div key={i} aria-hidden className="animate-pulse rounded-2xl border border-line-soft bg-card" style={{ height: h, opacity: 1 - i * 0.18 }} />)}
    </div>
  );
}
export function LoadError({ what, onRetry }: { what: string; onRetry: () => void }) {
  return (
    <Empty Icon={CloudOff} title={`No se pudieron cargar ${what}`} text="El servidor no responde. Se vuelve a intentar solo cada pocos segundos.">
      <button type="button" onClick={onRetry} className="btn btn-primary btn-sm"><RefreshCw size={15} aria-hidden /> Reintentar ahora</button>
    </Empty>
  );
}

/** Todavía no están los pedidos de hace más de dos meses: lo dice y deja buscar en todos. `query`: lo que se está buscando · `note`: qué se ve mientras tanto. */
export function OldOnes({ history, query = "", note = "Ves los que siguen en curso y los de los dos últimos meses." }: { history: History; query?: string; note?: string }) {
  const [busy, setBusy] = useState(false);
  const [asked, setAsked] = useState<{ query: string; ok: boolean } | null>(null);
  const { state, missing } = history, q = query.trim();
  if (state === "all") return null;
  const loading = state === "loading", done = q.length > 1 && asked?.query === q ? asked : null;
  const run = async () => {
    setBusy(true);
    const ok = q.length > 1 ? await history.search(q) : await history.loadAll();
    setBusy(false); setAsked({ query: q, ok });
  };
  return (
    <div role="status" className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-2xl border border-line bg-card px-4 py-2.5 text-[13px] text-muted">
      {loading || busy ? <Loader2 size={17} aria-hidden className="flex-shrink-0 animate-spin text-primary" /> : <HistoryIcon size={17} aria-hidden className="flex-shrink-0 text-subtle" />}
      <span className="min-w-0 flex-1 basis-56">
        {loading ? "Trayendo los pedidos de hace más de dos meses…"
          : done?.ok ? "Listo: también se buscó en los pedidos antiguos."
          : done ? "No se pudo buscar en los pedidos antiguos. Inténtalo de nuevo."
          : <>{note}{missing > 0 && ` Hay ${missing.toLocaleString("es-PE")} más antiguos.`}</>}
      </span>
      {!loading && !done?.ok && <button type="button" disabled={busy} onClick={() => void run()} className="btn btn-secondary btn-sm max-sm:min-h-11">{q.length > 1 ? "Buscar en todo el historial" : "Traer todo el historial"}</button>}
    </div>
  );
}

/** «Ver 50 más»: la lista no dibuja todo de golpe. */
export function More({ shown, total, step = 50, onMore }: { shown: number; total: number; step?: number; onMore: () => void }) {
  if (total <= shown) return null;
  return (
    <div className="flex flex-col items-center gap-2 pt-2">
      <button type="button" onClick={onMore} className="btn btn-secondary">Ver {Math.min(step, total - shown)} más</button>
      <p className="text-[13px] text-subtle">Viendo {shown} de {total}</p>
    </div>
  );
}

/** Interruptor. */
export function Switch({ on, busy = false, disabled = false, onClick, label }: { on: boolean; busy?: boolean; disabled?: boolean; onClick: () => void; label: string }) {
  return (
    <button type="button" role="switch" aria-checked={on} aria-label={label} disabled={busy || disabled} onClick={onClick}
      className="flex h-11 w-14 flex-shrink-0 items-center justify-center rounded-xl disabled:cursor-wait disabled:opacity-60">
      <span className={`relative h-[26px] w-[46px] rounded-full transition-colors ${on ? "bg-[var(--ok-solid)]" : "bg-[var(--text-subtle)]"}`}>
        <span className="absolute top-[3px] flex h-5 w-5 items-center justify-center rounded-full bg-white text-[#047857] transition-[left]" style={{ left: on ? 23 : 3 }}>
          {on && <Check size={13} strokeWidth={3} aria-hidden />}
        </span>
      </span>
    </button>
  );
}

/** Cuadro de ayuda de una pestaña. */
export function Help({ title, children }: { title: string; children: ReactNode }) {
  return (
    <details className="panel group px-4 py-3 text-[13px] leading-relaxed text-muted [&_b]:text-ink [&_strong]:text-ink">
      <summary className="flex min-h-8 list-none items-center justify-between gap-3 text-sm font-bold text-ink [&::-webkit-details-marker]:hidden">
        {title}<span aria-hidden className="text-xs font-semibold text-primary group-open:hidden">Ver</span><span aria-hidden className="hidden text-xs font-semibold text-primary group-open:inline">Ocultar</span>
      </summary>
      <div className="mt-2 space-y-1.5">{children}</div>
    </details>
  );
}
