"use client";
// Inicio: quién espera algo de nosotros (los problemas y luego el que más lleva), lo demás por hacer y las ventas.
import { useMemo, useState, type ReactNode } from "react";
import {
  ArrowRight, BookMarked, ChevronRight, CircleCheckBig, Clock, KeyRound, MessageCircle, MessageCircleWarning, PackageX, QrCode, Receipt, Star, Ticket, Truck, Zap, type LucideIcon,
} from "lucide-react";
import { isOpenAt, nextOpening, openingLabel } from "@/lib/serviceHours";
import { tone, type Tone } from "@/lib/tones";
import { RegionTags } from "../RegionTag";
import { autoIsGift } from "@/lib/autoOrders";
import AbandonedDialog from "./Abandoned";
import SalesCard from "./SalesCard";
import { itemsText, limaDay, money1, relativeTime } from "./format";
import { StatusPill } from "./status";
import { isStalePending, type Reason, type Waiting } from "./waiting";
import { Chips, LoadError, WhatsAppButton } from "./ui";
import type { ComplaintsSummary, GoTo, History, Order } from "./types";

const REASON: Record<Reason, { label: string; tone: Tone; Icon: LucideIcon; go: string }> = {
  problema:  { label: "Reportó un problema",      tone: "danger", Icon: MessageCircleWarning, go: "Atender" },
  qr:        { label: "Está listo: envíale el QR", tone: "warn",  Icon: QrCode,   go: "Enviar QR" },
  aprobo:    { label: "Dice que aprobó el QR",   tone: "warn",   Icon: QrCode,   go: "Ver qué cuenta" },
  clave:     { label: "Ya mandó el código de TikTok", tone: "warn", Icon: KeyRound, go: "Ponerlo" },
  tarde:     { label: "Se le pasó el tiempo: escríbele", tone: "warn", Icon: QrCode, go: "Escribirle" },
  verificar: { label: "Pago por verificar",       tone: "violet", Icon: Receipt,  go: "Revisar pago" },
  recarga:   { label: "La recarga no salió sola", tone: "warn",   Icon: Zap,      go: "Ver por qué" },
  tarda:     { label: "La recarga está tardando: no la hagas a mano", tone: "warn", Icon: Zap, go: "Ver" },
  codigo:    { label: "Enviar código del Club",   tone: "cyan",   Icon: Ticket,   go: "Enviar código" },
  entregar:  { label: "Pagado, por entregar",     tone: "info",   Icon: Truck,    go: "Entregar" },
  mensaje:   { label: "Te escribió",              tone: "ok",     Icon: MessageCircle, go: "Responder" },
};
const GIFT: Partial<Record<Reason, string>> = { recarga: "El regalo no salió solo", tarda: "El regalo está tardando: no lo envíes a mano" };
const AGAIN = { ...REASON.verificar, label: "Mandó otra captura", go: "Revisar captura" }; // tras el rechazo volvió a mandar su pago
type Group = "todos" | "problema" | "verificar" | "entregar" | "mensaje";
const DELIVER: Reason[] = ["qr", "aprobo", "clave", "tarde", "recarga", "tarda", "codigo", "entregar"];
const inGroup = (w: Waiting, g: Group) => g === "todos" || (g === "entregar" ? w.reasons.some((r) => DELIVER.includes(r)) : w.reasons.includes(g));
const FIRST = 6;
const WAIT: Record<Waiting["level"], { tone: Tone; tip: string }> = {
  calm: { tone: "gray", tip: "Tiempo que lleva esperando" }, amber: { tone: "warn", tip: "Más de 15 minutos en horario de atención" }, red: { tone: "danger", tip: "Más de 30 minutos en horario de atención" },
};

function WaitingRow({ w, now, onOpen }: { w: Waiting; now: number; onOpen: () => void }) {
  const o = w.order, r = w.reason === "verificar" && o.newProof ? AGAIN : REASON[w.reason], wait = WAIT[w.level];
  const unread = w.reason !== "mensaje" && o.chatUnread > 0 && <span className="pill flex-shrink-0" style={tone("ok")} title="Mensajes sin leer"><MessageCircle size={13} aria-hidden /> {o.chatUnread}</span>;
  const why = <span className="pill" style={tone(r.tone)}><r.Icon size={13} aria-hidden /> {w.gift ? "Regalo · 48 h de amistad" : (autoIsGift(o) && GIFT[w.reason]) || r.label}</span>;
  // El ancho manda el de la lista, no el de la pantalla: al lado puede ir «Además».
  return (
    <li className="relative">
      {w.level !== "calm" && <span aria-hidden className="absolute inset-y-0 left-0 w-1" style={{ background: `var(--${wait.tone})` }} />}
      <button type="button" onClick={onOpen} className="group grid w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-2 px-4 py-3.5 text-left transition-colors hover:bg-card-hover @2xl:grid-cols-[104px_minmax(0,1fr)_auto_84px] @2xl:py-3 @4xl:grid-cols-[108px_minmax(0,1fr)_auto_96px_128px] @4xl:px-5">
        <span className="order-3 col-span-2 flex flex-wrap items-center gap-1.5 @2xl:order-none @2xl:col-span-1 @2xl:block">
          <span className="pill tabular-nums" style={tone(wait.tone)} title={w.gift ? "Regalo de Fortnite: Epic pide 48 h de amistad" : wait.tip}><Clock size={13} aria-hidden /> {relativeTime(new Date(w.since).toISOString(), now)}</span>
          <span className="contents @2xl:hidden">{why}{unread}<RegionTags items={o.items} /></span>
        </span>
        <span className="order-1 min-w-0 @2xl:order-none">
          <span className="flex items-center gap-2"><b className="truncate text-sm text-ink">{o.customerName}</b><span className="flex-shrink-0 text-[13px] tabular-nums text-subtle">#{o.id}</span><span className="hidden items-center gap-1.5 @2xl:flex">{unread}<RegionTags items={o.items} /></span></span>
          <span className="mt-0.5 block truncate text-[13px] text-muted">{itemsText(o)}</span>
        </span>
        <span className="hidden justify-end @2xl:flex">{why}</span>
        <b className="text-right text-sm tabular-nums text-ink order-2 self-start @2xl:order-none @2xl:self-auto">{money1(o.total, o.currency)}</b>
        <span className="hidden items-center justify-end gap-1.5 text-[13px] font-bold text-primary @4xl:flex">{r.go} <ArrowRight size={15} aria-hidden className="transition-transform group-hover:translate-x-0.5" /></span>
      </button>
    </li>
  );
}

function Todo({ Icon, t, n, title, help, onClick, children }: { Icon: LucideIcon; t: Tone; n?: number; title: string; help: string; onClick: () => void; children?: ReactNode }) {
  return (
    <li>
      <button type="button" onClick={onClick} className="flex w-full items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-card-hover">
        <span className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-xl" style={tone(t)}><Icon size={19} aria-hidden /></span>
        <span className="min-w-0 flex-1"><b className="block text-sm text-ink">{n ? `${n} ` : ""}{title}</b><span className="block text-[13px] leading-snug text-muted">{help}</span></span>
        <ChevronRight size={18} aria-hidden className="flex-shrink-0 text-subtle" />
      </button>
      {children}
    </li>
  );
}

/** Mientras llegan los pedidos: el mismo dibujo que va a salir, para que nada salte de sitio. */
const Skeleton = () => (
  <>
    <div role="status" className="panel @container overflow-hidden">
      <span className="sr-only">Cargando los pedidos…</span>
      <div aria-hidden className="flex flex-col gap-3 border-b border-line-soft p-4 @4xl:flex-row @4xl:items-center @4xl:justify-between @4xl:px-5">
        <p className="text-lg font-bold text-ink [font-family:'Readex_Pro',sans-serif]">Esperan algo de ti</p>
        <span className="flex animate-pulse gap-2 overflow-hidden pb-1 sm:pb-0">{[84, 116, 128].map((w) => <span key={w} className="h-10 flex-shrink-0 rounded-full bg-sunken lg:h-9" style={{ width: w }} />)}</span>
      </div>
      <ul aria-hidden className="divide-y divide-line-soft">
        {Array.from({ length: FIRST }, (_, i) => (
          <li key={i} className="flex h-[107px] animate-pulse flex-col justify-center gap-2.5 px-4 @2xl:h-[67px] @4xl:px-5" style={{ opacity: 1 - i * 0.13 }}>
            <span className="h-3.5 w-2/5 rounded bg-sunken" /><span className="h-3 w-3/5 rounded bg-sunken" /><span className="h-6 w-44 rounded-full bg-sunken @2xl:hidden" />
          </li>
        ))}
      </ul>
    </div>
    <div aria-hidden className="panel hidden overflow-hidden xl:block">
      <p className="border-b border-line-soft px-4 py-4 text-base font-bold text-ink [font-family:'Readex_Pro',sans-serif]">Además</p>
      {[0, 1].map((i) => <div key={i} className="flex h-[88px] animate-pulse items-center gap-3 px-4" style={{ opacity: 1 - i * 0.3 }}><span className="h-10 w-10 flex-shrink-0 rounded-xl bg-sunken" /><span className="h-3.5 w-1/2 rounded bg-sunken" /></div>)}
    </div>
  </>
);

/** Los más recientes que esperan pago: escribirles queda a un toque. */
const UnpaidList = ({ list, now }: { list: Order[]; now: number }) => (
  <ul className="px-4 pb-3">
    {list.map((o) => (
      <li key={o.dbId} className="flex min-h-12 items-center gap-3 border-t border-line-soft py-1.5">
        <p className="min-w-0 flex-1 text-[13px] leading-snug"><b className="block truncate text-ink">{o.customerName}</b><span className="text-muted">{money1(o.total, o.currency)} · {relativeTime(o.createdAt, now)}</span></p>
        <WhatsAppButton order={o} className="btn btn-secondary btn-sm min-h-11 xl:min-h-9" />
      </li>
    ))}
  </ul>
);

/** Pedidos por día (columnas, una sola serie). El número exacto sale al pasar el cursor y lo dice el lector de pantalla. */
function DaysChart({ perDay, now }: { perDay: Map<string, number>; now: number }) {
  const days = Array.from({ length: 14 }, (_, i) => {
    const key = limaDay(now - (13 - i) * 86_400_000); // Lima no cambia de hora: 24 h = 1 día
    return { key, n: perDay.get(key) ?? 0, name: new Date(`${key}T12:00:00Z`).toLocaleDateString("es-PE", { timeZone: "UTC", weekday: "short", day: "numeric", month: "short" }) };
  });
  const max = Math.max(...days.map((d) => d.n), 1), peak = days.findLastIndex((d) => d.n === max);
  return (
    <ol className="flex h-40 items-stretch gap-0.5" aria-label="Pedidos por día, últimos 14 días">
      {days.map((d, i) => (
        <li key={d.key} className="group relative flex min-w-0 flex-1 flex-col items-center justify-end gap-1.5" aria-label={`${d.name}: ${d.n} ${d.n === 1 ? "pedido" : "pedidos"}`}>
          <span aria-hidden className="pointer-events-none absolute -top-1 z-10 hidden whitespace-nowrap rounded-lg border border-line bg-card px-2 py-1 text-xs text-ink shadow-float group-hover:block"><b>{d.n}</b> · {d.name}</span>
          <span aria-hidden className="flex w-full flex-1 flex-col items-center justify-end">
            {d.n > 0 && (i === peak || i === 13) && <span className="mb-1 text-xs font-bold tabular-nums text-ink group-hover:invisible">{d.n}</span>}
            <span className={`w-full max-w-6 rounded-t transition-colors ${d.n ? "bg-primary group-hover:bg-primary-hover" : "bg-line"}`} style={{ height: d.n ? `${Math.max(5, (d.n / max) * 84)}%` : 2 }} />
          </span>
          <span aria-hidden className={`text-xs tabular-nums ${i === 13 ? "font-bold text-ink" : "text-subtle"}`}>{Number(d.key.slice(8))}</span>
        </li>
      ))}
    </ol>
  );
}

export default function TabInicio({ name, orders, waiting, now, synced, failed, history, complaints, onGo, onOpenChat, onRetry }: {
  name: string; orders: Order[]; waiting: Waiting[]; now: number; synced: boolean; failed: boolean; history: History; complaints: ComplaintsSummary | null;
  onGo: GoTo; onOpenChat: (dbId: string) => void; onRetry: () => void;
}) {
  const [group, setGroup] = useState<Group>("todos");
  const [all, setAll] = useState(false);
  const [cleaning, setCleaning] = useState(false);

  const today = limaDay(now);
  const { perDay, deliveredToday } = useMemo(() => {
    const m = new Map<string, number>();
    let n = 0;
    for (const o of orders) {
      const k = limaDay(o.createdAt);
      m.set(k, (m.get(k) ?? 0) + 1);
      if (o.status === "entregado" && o.deliveredAt && limaDay(o.deliveredAt) === today) n += 1;
    }
    return { perDay: m, deliveredToday: n };
  }, [orders, today]);

  const groups = ([["todos", "Todos"], ["problema", "Problemas"], ["verificar", "Por verificar"], ["entregar", "Por entregar"], ["mensaje", "Mensajes"]] as [Group, string][])
    .map(([id, label]) => ({ id, label, n: waiting.filter((w) => inGroup(w, id)).length })).filter((g) => g.id === "todos" || g.n > 0);
  const active = groups.some((g) => g.id === group) ? group : "todos"; // se vació el grupo elegido: vuelve a «Todos»
  const list = waiting.filter((w) => inGroup(w, active));
  const shown = all ? list : list.slice(0, FIRST);
  const open = (o: Order) => (o.hasProof ? onOpenChat(o.dbId) : onGo("pedidos", { openId: o.dbId, search: `#${o.id}` })); // los de WhatsApp no tienen chat

  const abandoned = orders.filter((o) => isStalePending(o, now));
  const unpaid = orders.filter((o) => o.status === "pendiente" && !isStalePending(o, now)).sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
  const reviews = orders.filter((o) => o.reviewStatus === "pending").length;
  const law = complaints?.open ?? 0, late = !!complaints?.overdue, urgent = late || !!complaints?.soon;
  const lawTodo = law > 0 && <Todo key="law" Icon={BookMarked} t={urgent ? "danger" : "info"} n={law} title={law === 1 ? "reclamo por responder" : "reclamos por responder"} onClick={() => onGo("reclamos")}
    help={late ? "Hay hojas con el plazo vencido: respóndelas ya." : urgent ? "Alguna vence en 3 días hábiles o menos: respóndela hoy." : "La ley te da 15 días hábiles para responder."} />;
  const todos: ReactNode[] = [
    !urgent && lawTodo,
    unpaid.length > 0 && (
      <Todo key="unpaid" Icon={Clock} t="warn" n={unpaid.length} title={unpaid.length === 1 ? "pedido esperando pago" : "pedidos esperando pago"} help="Por WhatsApp, de las últimas 48 h: escríbeles." onClick={() => onGo("pedidos", { status: "pendiente" })}>
        <UnpaidList list={unpaid.slice(0, 3)} now={now} />
      </Todo>
    ),
    reviews > 0 && <Todo key="reviews" Icon={Star} t="warn" n={reviews} title={reviews === 1 ? "reseña por revisar" : "reseñas por revisar"} help="Retenidas por posibles insultos o datos personales." onClick={() => onGo("resenas")} />,
    abandoned.length > 0 && <Todo key="old" Icon={PackageX} t="gray" n={abandoned.length} title={abandoned.length === 1 ? "pedido abandonado" : "pedidos abandonados"} help="Más de 48 h sin pagar: revísalos y cancélalos juntos." onClick={() => setCleaning(true)} />,
    complaints && !complaints.supplierComplete && <Todo key="supplier" Icon={BookMarked} t="warn" title="Libro de Reclamaciones sin tus datos" help="Pon tu razón social, RUC y dirección: la ley pide que salgan en cada hoja." onClick={() => onGo("reclamos")} />,
  ].filter(Boolean);

  const hour = new Date(now - 5 * 3_600_000).getUTCHours();
  const hello = hour < 12 ? "Buenos días" : hour < 19 ? "Buenas tardes" : "Buenas noches";
  const isOpen = isOpenAt(now);
  const longest = waiting.filter((w) => !w.gift).sort((a, b) => a.since - b.since)[0];

  return (
    <div className="mx-auto max-w-[1560px] space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
        <div className="min-w-0">
          <h2 className="text-[22px] font-bold leading-tight text-ink sm:text-2xl">{hello}, {name.split(" ")[0]}</h2>
          <p className="mt-1 text-sm text-muted max-sm:min-h-10">
            {!synced ? (failed ? "Ahora no se puede ver quién espera." : "Un momento, estamos trayendo los pedidos.") : !waiting.length ? "Nadie está esperando. Te avisaremos con un sonido cuando llegue algo."
              : <>{waiting.length === 1 ? "Te espera 1 persona" : <>Te esperan <b className="text-ink">{waiting.length} pedidos</b></>}.{longest ? <> El que más lleva esperando, desde <b className="text-ink">{relativeTime(new Date(longest.since).toISOString(), now)}</b>.</> : null}</>}
          </p>
        </div>
        <span className="pill py-1.5" style={tone(isOpen ? "ok" : "gray")}><span aria-hidden className="h-2 w-2 rounded-full bg-current" /> {isOpen ? "En horario de atención" : `Cerrado · abrimos ${openingLabel(nextOpening(now), false)}`}</span>
      </div>

      {/* Un plazo legal por vencer (o vencido) va antes que todo, también en el celular. */}
      {synced && urgent && lawTodo && (
        <section aria-label="Urgente" className="panel relative overflow-hidden">
          <span aria-hidden className="absolute inset-y-0 left-0 w-1 bg-[var(--danger)]" />
          <ul>{lawTodo}</ul>
        </section>
      )}

      <div className={`grid grid-cols-[minmax(0,1fr)] items-start gap-5 ${(synced ? todos.length > 0 : !failed) ? "xl:grid-cols-[minmax(0,1fr)_320px] 2xl:grid-cols-[minmax(0,1fr)_380px]" : ""}`}>
        {!synced ? (failed ? <LoadError what="los pedidos" onRetry={onRetry} /> : <Skeleton />) : (
          <section className="panel @container overflow-hidden" aria-labelledby="esperan">
            <div className="flex flex-col gap-3 border-b border-line-soft p-4 @4xl:flex-row @4xl:items-center @4xl:justify-between @4xl:px-5">
              <h2 id="esperan" className="text-lg font-bold text-ink">Esperan algo de ti</h2>
              {waiting.length > 0 && groups.length > 2 && <Chips label="Qué esperan" value={active} onChange={(g) => { setGroup(g); setAll(false); }} options={groups} />}
            </div>
            {!waiting.length ? (
              <div className="flex flex-col items-center px-6 py-10 text-center">
                <span className="flex h-14 w-14 items-center justify-center rounded-2xl" style={tone("ok")}><CircleCheckBig size={26} aria-hidden /></span>
                <p className="mt-3 text-[15px] font-bold text-ink">Todo al día</p>
                <p className="mt-1 text-sm text-muted">No hay pagos por verificar, entregas ni mensajes pendientes.</p>
              </div>
            ) : (
              <>
                <ul className="divide-y divide-line-soft">{shown.map((w) => <WaitingRow key={w.order.dbId} w={w} now={now} onOpen={() => open(w.order)} />)}</ul>
                {list.length > FIRST && (
                  <button type="button" onClick={() => setAll(!all)} aria-expanded={all} className="flex min-h-12 w-full items-center justify-center gap-1.5 border-t border-line-soft text-sm font-bold text-primary hover:bg-card-hover">
                    {all ? "Ver menos" : `Ver los ${list.length}`}
                  </button>
                )}
              </>
            )}
          </section>
        )}

        {synced && todos.length > 0 && (
          <section className="panel overflow-hidden" aria-labelledby="ademas">
            <h2 id="ademas" className="border-b border-line-soft px-4 py-4 text-base font-bold text-ink">Además</h2>
            <ul className="divide-y divide-line-soft">{todos}</ul>
          </section>
        )}
      </div>

      {synced && <SalesCard orders={orders} now={now} history={history} />}

      {synced && (
        <section className="panel p-4 lg:p-5" aria-labelledby="dias">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 id="dias" className="text-base font-bold text-ink">Pedidos por día</h2>
              <p className="text-[13px] text-subtle">Últimos 14 días, pagados o no</p>
            </div>
            <div className="flex gap-6 text-[13px]">
              <button type="button" onClick={() => onGo("pedidos", { range: "hoy" })} className="rounded-lg text-left hover:text-primary"><span className="block text-subtle">Pedidos hoy</span><b className="text-[17px] tabular-nums text-ink">{perDay.get(today) ?? 0}</b> <span className="font-bold text-primary">Ver</span></button>
              <p><span className="block text-subtle">Entregados hoy</span><b className="text-[17px] tabular-nums text-ink">{deliveredToday}</b></p>
            </div>
          </div>
          <DaysChart perDay={perDay} now={now} />
        </section>
      )}

      {(synced || failed) && <section className="flex flex-wrap items-center gap-2 px-1 text-[13px] text-muted" aria-label="Cómo avanza un pedido">
        <span className="font-semibold">Cómo avanza un pedido:</span>
        {["verificar", "procesando", "entregado"].map((st, i) => (
          <span key={st} className="flex items-center gap-2">{i > 0 && <ArrowRight size={14} aria-hidden className="text-subtle" />}<StatusPill status={st} /></span>
        ))}
        <button type="button" onClick={() => onGo("guia")} className="min-h-10 font-bold text-primary underline-offset-2 hover:underline">Ver la guía completa</button>
      </section>}

      {cleaning && <AbandonedDialog orders={abandoned} now={now} onClose={() => setCleaning(false)} />}
    </div>
  );
}

