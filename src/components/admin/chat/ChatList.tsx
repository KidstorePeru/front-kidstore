"use client";
// La lista de conversaciones: quién espera, por qué producto y qué quedó a medio escribir.
import { useMemo, useState } from "react";
import { ArrowRight, Globe, MessageCircle, MessageCircleWarning, Pencil, Search, SearchX, Ticket, TriangleAlert, X, Zap, type LucideIcon } from "lucide-react";
import { autoStage } from "@/lib/autoOrders";
import { fnRegion } from "@/lib/paymentProof";
import { tone, type Tone } from "@/lib/tones";
import { statusOf } from "../panel/status";
import { hasDanger, orderWarnings, realItems } from "../priceCheck";
import { ProductImage } from "../ProductThumb";
import type { RealItem } from "./catalog";
import { shownName } from "./claims";
import { type NextChat, waited, waiting } from "./next";
import { useDrafts } from "./store";
import type { ChatOrder } from "./types";

const STEP = 60;
const seen = new WeakMap<ChatOrder, { real: RealItem[]; danger: boolean }>(); // cada pedido se revisa una vez por carga
function look(o: ChatOrder) {
  let r = seen.get(o);
  if (!r) seen.set(o, r = { real: realItems(o), danger: ["verificar", "procesando"].includes(o.status) && hasDanger(orderWarnings(o)) });
  return r;
}
/** Nombres del catálogo (los usa también el buscador). */
export const productNames = (o: ChatOrder) => look(o).real.map((r) => r.name);

function Tag({ t, Icon, title, children }: { t: Tone; Icon: LucideIcon; title: string; children: string }) {
  return <span title={title} className="pill px-2" style={tone(t)}><Icon size={13} aria-hidden /> {children}</span>;
}
const AUTO = {
  running: { t: "info", text: "Recargando", title: "Se está comprando sola: no la hagas a mano" },
  slow: { t: "warn", text: "Está tardando", title: "No la hagas a mano todavía: podría llegar dos veces" },
  stuck: { t: "warn", text: "Ver recarga", title: "Una recarga no salió sola: abre el pedido para ver por qué" },
} as const;

/** Aquí los estados van cortos: cada fila tiene que caber en una línea de etiquetas. */
const SHORT: Record<string, string> = { verificar: "Por verificar", procesando: "Por entregar", rechazado: "Rechazado" };
/** En qué anda el pedido. Pagado y con algo más concreto que decir (se compra solo, espera su código), eso es lo que se ve. */
function State({ o, now }: { o: ChatOrder; now: number }) {
  const auto = autoStage(o, now), s = statusOf(o.status);
  if (auto) return <Tag t={AUTO[auto].t} Icon={Zap} title={AUTO[auto].title}>{AUTO[auto].text}</Tag>;
  if (o.status === "procesando" && o.clubChoice === "code" && !o.clubCodeSent) return <Tag t="warn" Icon={Ticket} title="Pagado: eligió activar el Club con un código, envíaselo">Enviar código</Tag>;
  return <Tag t={s.tone} Icon={s.Icon} title={`${s.label}. ${s.help}`}>{SHORT[o.status] ?? s.label}</Tag>;
}
/** Región de los pavos y paquetes, solo con su icono (el nombre, al pasar el ratón y para el lector de pantalla). */
const Regions = ({ items }: { items: ChatOrder["items"] }) => [...new Set(items.map((i) => fnRegion(i.slug)))].filter((r) => r !== null).map((r) => {
  const text = r === "ua" ? "Región Ucrania: se compra en grivnas (UAH) desde la PC" : "Región Global";
  return (
    <span key={r} role="img" aria-label={text} title={text} className="flex-shrink-0" style={{ color: "var(--cyan)" }}>
      {/* Bandera dibujada: los emojis de banderas no se ven en Windows. */}
      {r === "ua" ? <span aria-hidden className="block h-2.5 w-[15px] rounded-[2px]" style={{ background: "linear-gradient(#0057B7 50%, #FFD700 50%)" }} /> : <Globe size={15} aria-hidden />}
    </span>
  );
});

/** Al pasar al siguiente, la lista lleva hasta él (se llama solo cuando ese chat pasa a ser el elegido). */
const reveal = (el: HTMLElement | null) => { el?.scrollIntoView({ block: "nearest" }); };

export function ChatList({ chats, selected, reading, now, filter, onFilter, query, onQuery, next, onOpen, loading, error, onRetry, className = "" }: {
  chats: ChatOrder[];
  selected: string | null;
  /** El chat que alguien está viendo ahora: sus mensajes ya están leídos. */
  reading: string | null;
  now: number;
  filter: "activos" | "todos"; onFilter: (f: "activos" | "todos") => void;
  query: string; onQuery: (q: string) => void;
  next: NextChat | null;
  onOpen: (dbId: string) => void;
  loading: boolean; error: boolean; onRetry?: () => void;
  className?: string;
}) {
  const drafts = useDrafts(), searching = !!query.trim();
  const [limit, setLimit] = useState(STEP);
  const shown = useMemo(() => {
    const at = chats.findIndex((c) => c.dbId === selected);
    return chats.slice(0, Math.max(limit, at + 1));
  }, [chats, limit, selected]);

  return (
    <section aria-label="Lista de chats" className={`panel min-h-0 min-w-0 flex-col overflow-hidden ${className}`}>
      <div className="flex-shrink-0 space-y-2.5 border-b border-line p-3 lg:space-y-2 lg:p-2.5">
        <div role="group" aria-label="Qué chats ver" className="flex rounded-xl bg-sunken p-1">
          {(["activos", "todos"] as const).map((f) => (
            <button key={f} type="button" aria-pressed={filter === f} onClick={() => { onFilter(f); setLimit(STEP); }}
              className={`min-h-10 flex-1 rounded-[9px] text-[13px] font-bold transition-colors lg:min-h-9 ${filter === f ? "bg-card text-ink shadow-soft" : "text-muted hover:text-ink"}`}>{f === "activos" ? "En curso" : "Todos"}</button>
          ))}
        </div>
        <div className="relative">
          <Search size={17} aria-hidden className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-subtle" />
          <input type="search" value={query} onChange={(e) => onQuery(e.target.value)} aria-label="Buscar un chat por nombre, número, producto o ID" placeholder="Nombre, n.º, producto, ID…" autoComplete="off"
            className="field min-h-11 py-2 pl-10 pr-10 text-base lg:min-h-10 lg:text-sm [&::-webkit-search-cancel-button]:hidden" />
          {query && <button type="button" onClick={() => onQuery("")} aria-label="Borrar la búsqueda" className="absolute right-0.5 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-lg text-muted hover:text-ink"><X size={16} aria-hidden /></button>}
        </div>
        {searching ? <p role="status" className="text-xs text-subtle">{chats.length === 1 ? "1 chat" : `${chats.length} chats`} · buscando en todos</p>
          : next && (
            <button type="button" onClick={() => onOpen(next.order.dbId)} title={`#${next.order.id} · ${next.why} (Alt+N)`} className="flex min-h-12 w-full items-center gap-2 rounded-xl bg-primary-soft px-3 py-1.5 text-left hover:ring-1 hover:ring-primary">
              <span className="min-w-0 flex-1">
                <span className="flex items-center gap-2 text-[13px] font-bold text-primary">Siguiente pendiente <kbd className="hidden rounded border border-line bg-card px-1.5 font-mono text-xs font-medium text-muted lg:inline">Alt+N</kbd></span>
                <span className="block truncate text-xs text-muted">#{next.order.id} · {waiting(next.since, now)}</span>
              </span>
              <ArrowRight size={17} aria-hidden className="flex-shrink-0 text-primary" />
            </button>
          )}
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
        {error && chats.length > 0 && <p role="status" className="border-b border-line bg-warn-soft px-4 py-2 text-[13px] font-semibold text-warn">Sin conexión: esta lista puede estar atrasada.</p>}
        {chats.length === 0 && (loading ? (
          <div role="status" className="divide-y divide-line-soft">
            <span className="sr-only">Cargando los chats…</span>
            {Array.from({ length: 6 }, (_, i) => (
              <div key={i} aria-hidden className="flex animate-pulse gap-3 px-4 py-3.5" style={{ opacity: 1 - i * 0.14 }}>
                <span className="h-11 w-11 rounded-[10px] bg-sunken" />
                <span className="flex-1 space-y-2 pt-1"><span className="block h-3 w-1/2 rounded bg-sunken" /><span className="block h-3 w-4/5 rounded bg-sunken" /><span className="block h-5 w-2/5 rounded-full bg-sunken" /></span>
              </div>
            ))}
          </div>
        ) : (
          <div className="flex flex-col items-center px-6 py-12 text-center">
            <span className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-primary-soft text-primary">{error ? <TriangleAlert size={22} aria-hidden /> : searching ? <SearchX size={22} aria-hidden /> : <MessageCircle size={22} aria-hidden />}</span>
            <p className="text-sm font-bold text-ink">{error ? "No se pudieron cargar los chats" : searching ? `Ningún chat con «${query.trim()}»` : filter === "activos" ? "No hay chats en curso" : "Aún no hay chats"}</p>
            <p className="mt-1 text-[13px] text-muted">{error ? "El servidor no responde. Se vuelve a intentar solo." : searching ? "Prueba con el número de pedido, el correo o el ID del juego." : filter === "activos" ? "Cuando entre un pedido con comprobante, sale aquí." : "Cada pedido con comprobante abre su chat."}</p>
            {error && onRetry ? <button type="button" onClick={onRetry} className="btn btn-primary btn-sm mt-4 min-h-11">Reintentar</button>
              : searching ? <button type="button" onClick={() => onQuery("")} className="btn btn-secondary btn-sm mt-4 min-h-11">Borrar la búsqueda</button>
              : filter === "activos" ? <button type="button" onClick={() => onFilter("todos")} className="btn btn-secondary btn-sm mt-4 min-h-11">Ver todos los chats</button> : null}
          </div>
        ))}
        <ul className="divide-y divide-line-soft">
          {shown.map((o) => {
            const on = o.dbId === selected, { real, danger } = look(o);
            const unread = o.dbId === reading ? 0 : o.chatUnread, draft = on ? null : drafts.of(o.dbId), at = Date.parse(o.chatLastAt ?? o.createdAt) || now;
            return (
              <li key={o.dbId} ref={on ? reveal : undefined}>
                <button type="button" onClick={() => onOpen(o.dbId)} aria-current={on ? "true" : undefined}
                  className={`flex w-full items-center gap-3 border-l-[3px] py-2.5 pl-2.5 pr-3 text-left lg:py-1.5 transition-colors ${on ? "border-primary bg-primary-soft" : "border-transparent hover:bg-card-hover"}`}>
                  <span className="relative flex-shrink-0">
                    <ProductImage src={real[0]?.img ?? o.items[0]?.img} name="" size={44} />
                    {o.items.length > 1 && <span className="absolute -bottom-1 -right-1 rounded-full border border-line bg-card px-1.5 text-xs font-bold leading-[18px] text-ink">+{o.items.length - 1}</span>}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-baseline gap-2">
                      <span className={`min-w-0 flex-1 truncate text-sm text-ink ${unread ? "font-bold" : "font-semibold"}`}>{shownName(o.customerName)}</span>
                      <span className={`flex-shrink-0 text-xs ${unread ? "font-bold text-ok" : "text-subtle"}`}>{waited(at, now)}</span>
                    </span>
                    <span className="flex min-h-[22px] items-center gap-2">
                      {draft
                        ? <span className={`min-w-0 flex-1 truncate text-[13px] ${draft.failed ? "font-semibold text-danger" : "text-muted"}`}>{draft.failed ? <TriangleAlert size={13} aria-hidden className="mr-1 inline align-[-2px]" /> : <b className="text-warn"><Pencil size={13} aria-hidden className="mr-1 inline align-[-2px]" />Borrador: </b>}{draft.text}</span>
                        : <span className="min-w-0 flex-1 truncate text-[13px] text-muted">#{o.id} · {real.map((r, n) => `${r.name}${o.items[n].quantity > 1 ? ` ×${o.items[n].quantity}` : ""}`).join(", ")}</span>}
                      <Regions items={o.items} />
                      {unread > 0 && <span aria-label={`${unread} sin leer`} className="flex h-[22px] min-w-[22px] flex-shrink-0 items-center justify-center rounded-full bg-[var(--ok-solid)] px-1.5 text-xs font-bold text-white">{unread}</span>}
                    </span>
                    <span className="mt-1 flex items-center gap-1.5 overflow-hidden">
                      <State o={o} now={now} />
                      {o.chatProblem && <Tag t="danger" Icon={MessageCircleWarning} title="El cliente reportó un problema y sigue sin resolverse">Problema</Tag>}
                      {danger && <Tag t="danger" Icon={TriangleAlert} title="Algo no cuadra con el catálogo o con la captura: ábrelo antes de confirmar">Revisar</Tag>}
                    </span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
        {shown.length < chats.length && (
          <div className="p-3 text-center">
            <button type="button" onClick={() => setLimit((n) => Math.max(n, shown.length) + STEP)} className="btn btn-secondary btn-sm min-h-11 w-full">Ver {Math.min(STEP, chats.length - shown.length)} más</button>
            <p className="mt-1.5 text-xs text-subtle">Viendo {shown.length} de {chats.length}</p>
          </div>
        )}
      </div>
    </section>
  );
}
