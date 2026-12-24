"use client";
// Mis pedidos: primero lo que está en curso o tiene un mensaje nuevo, después lo ya terminado.
import { useState } from "react";
import Link from "next/link";
import { MessageCircle, RefreshCw, Search, SearchX, X } from "lucide-react";
import StatusPill from "@/components/orders/StatusPill";
import { FormError } from "@/components/auth/FormKit";
import { ownItems } from "@/components/purchase/again";
import { BuyAgainButton, useBuyAgain } from "@/components/purchase/BuyAgain";
import { ORDER_STATUS, orderStatus } from "@/lib/orderStatus";
import { normalizeText } from "@/lib/search";
import { Empty, Thumb } from "./parts";
import type { MyOrder, useMyOrders } from "./useMyOrders";
import { amountText } from "@/lib/money";

// Bizum y EUR ya no se ofrecen (nov 2026); se mantienen para mostrar pedidos antiguos.
const PAYMENT: Record<string, [es: string, en: string]> = {
  yape: ["Yape", "Yape"], plin: ["Plin", "Plin"], transferencia: ["Transferencia", "Bank transfer"], paypal: ["PayPal", "PayPal"],
  binance: ["Binance Pay", "Binance Pay"], bizum: ["Bizum", "Bizum"],
};
const SYMBOL: Record<string, string> = { PEN: "S/", USD: "$", EUR: "€" };
const PAGE = 10;
const DAY = 86_400_000;

/** Sigue en curso, o hay algo que mirar. Uno sin pagar o rechazado deja de contar a los 7 días. */
const isActive = (o: MyOrder, now: number) =>
  !!o.unread || o.status === "payment_review" || o.status === "processing" ||
  ((o.status === "pending" || o.status === "rejected") && now - Date.parse(o.updatedAt ?? o.createdAt) < 7 * DAY);

export default function OrdersTab({ EN, my }: { EN: boolean; my: ReturnType<typeof useMyOrders> }) {
  const { orders, failed, busy, refresh } = my;
  const [filter, setFilter] = useState("all");
  const [query, setQuery] = useState("");
  const [limit, setLimit] = useState(PAGE);
  const [now] = useState(() => Date.now());
  const again = useBuyAgain(EN);

  if (!orders) return failed ? (
    <div className="panel p-5 sm:p-6">
      <FormError>{EN ? "We couldn't load your orders." : "No pudimos cargar tus pedidos."}</FormError>
      <button type="button" onClick={refresh} disabled={busy} className="btn btn-secondary mt-4">
        <RefreshCw size={17} className={busy ? "animate-spin" : ""} aria-hidden /> {EN ? "Try again" : "Reintentar"}
      </button>
    </div>
  ) : <Skeleton EN={EN} />;

  if (orders.length === 0) return (
    <Empty title={EN ? "Your orders will show up here" : "Aquí verás tus pedidos"}
      desc={EN ? "When you buy with your account's email, you'll follow each order's status and chat with us from here."
        : "Cuando compres con el correo de tu cuenta, desde aquí verás el estado de cada pedido y hablarás con nosotros por su chat."}>
      <Link href="/games" className="btn btn-primary">{EN ? "See games" : "Ver juegos"}</Link>
      <Link href="/mi-pedido" className="btn btn-secondary">{EN ? "I bought with another email" : "Compré con otro correo"}</Link>
    </Empty>
  );

  const words = normalizeText(query).replace(/#/g, "").split(/\s+/).filter(Boolean);
  const matches = (o: MyOrder) => {
    if (filter === "unread" ? !o.unread : filter !== "all" && o.status !== filter) return false;
    if (!words.length) return true;
    const s = orderStatus(o.status);
    const text = normalizeText([o.orderId, ...o.items.map((i) => i.name), s.es, s.en, ...(PAYMENT[o.paymentMethod] ?? [o.paymentMethod])].join(" "));
    return words.every((w) => text.includes(w));
  };
  const found = orders.filter(matches);
  const active = found.filter((o) => isActive(o, now)).sort((a, b) => Number(!!b.unread) - Number(!!a.unread) || Date.parse(b.createdAt) - Date.parse(a.createdAt));
  const past = found.filter((o) => !isActive(o, now));
  const shown = [...active, ...past].slice(0, limit);
  const groups = [
    { title: EN ? "In progress" : "En curso", list: shown.filter((o) => active.includes(o)) },
    { title: EN ? "Previous" : "Anteriores", list: shown.filter((o) => !active.includes(o)) },
  ].filter((g) => g.list.length);

  const unread = orders.filter((o) => o.unread).length;
  const chips = [
    { id: "all", label: EN ? "All" : "Todos", n: orders.length },
    ...(unread ? [{ id: "unread", label: EN ? "New messages" : "Mensajes nuevos", n: unread }] : []),
    ...Object.entries(ORDER_STATUS).map(([id, s]) => ({ id, label: EN ? s.en : s.es, n: orders.filter((o) => o.status === id).length })).filter((c) => c.n),
  ];
  const pick = (id: string) => { setFilter(id); setLimit(PAGE); };

  return (
    <div className="space-y-5">
      {orders.length > 3 && (
        <div className="space-y-3">
          <div className="flex gap-2.5">
            <div className="relative min-w-0 flex-1 lg:max-w-md">
              <Search size={18} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-subtle" aria-hidden />
              <input type="search" value={query} onChange={(e) => { setQuery(e.target.value); setLimit(PAGE); }}
                aria-label={EN ? "Search your orders" : "Buscar en tus pedidos"} placeholder={EN ? "Product or order number" : "Producto o número de pedido"}
                className={`field pl-10 text-base sm:text-[15px] [&::-webkit-search-cancel-button]:hidden ${query ? "pr-12" : "pr-3"}`} />
              {query && (
                <button type="button" onClick={() => { setQuery(""); setLimit(PAGE); }} aria-label={EN ? "Clear search" : "Borrar búsqueda"}
                  className="absolute right-0.5 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-lg text-subtle hover:text-ink"><X size={18} aria-hidden /></button>
              )}
            </div>
            <button type="button" onClick={refresh} disabled={busy} className="btn btn-secondary btn-icon lg:ml-auto" aria-label={EN ? "Refresh orders" : "Actualizar pedidos"} title={EN ? "Refresh" : "Actualizar"}>
              <RefreshCw size={18} className={busy ? "animate-spin" : ""} aria-hidden />
            </button>
          </div>
          <div role="group" aria-label={EN ? "Filter by status" : "Filtrar por estado"}
            className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:px-0 [&::-webkit-scrollbar]:hidden">
            {chips.map((c) => (
              <button key={c.id} type="button" aria-pressed={filter === c.id} onClick={() => pick(c.id)}
                className={`inline-flex min-h-10 flex-shrink-0 items-center gap-2 rounded-full border px-3.5 text-[13px] font-semibold transition-colors ${filter === c.id ? "border-primary bg-primary text-on-primary" : "border-line bg-card text-muted hover:border-primary hover:text-ink"}`}>
                {c.label} <span className="tabular-nums">{c.n}</span>
              </button>
            ))}
          </div>
        </div>
      )}
      {failed && <FormError>{EN ? "We couldn't refresh your orders. These are the last ones we have." : "No pudimos actualizar tus pedidos. Estos son los últimos que tenemos."}</FormError>}

      {found.length === 0 ? (
        <div className="panel px-5 py-12 text-center" role="status">
          <SearchX size={34} className="mx-auto text-subtle" aria-hidden />
          <p className="mt-3 text-base font-bold text-ink">{EN ? "No orders match" : "Ningún pedido coincide"}</p>
          <button type="button" onClick={() => { setQuery(""); pick("all"); }} className="btn btn-secondary btn-sm mt-4">
            <X size={15} aria-hidden /> {EN ? "Clear filters" : "Quitar filtros"}
          </button>
        </div>
      ) : groups.map((g) => (
        <section key={g.title} aria-label={g.title}>
          {groups.length > 1 && <h2 className="mb-3 text-[17px] font-bold text-ink">{g.title}</h2>}
          <ul className="grid gap-3 lg:grid-cols-2 lg:gap-4">
            {g.list.map((o) => <OrderCard key={`${o.orderId}-${o.createdAt}`} o={o} EN={EN} now={now} again={again} />)}
          </ul>
        </section>
      ))}
      {found.length > limit && (
        <button type="button" onClick={() => setLimit(limit + PAGE)} className="btn btn-secondary w-full sm:mx-auto sm:flex sm:w-auto">
          {EN ? `Show more (${found.length - limit})` : `Ver más pedidos (${found.length - limit})`}
        </button>
      )}
      {again.dialog}
    </div>
  );
}

function OrderCard({ o, EN, now, again }: { o: MyOrder; EN: boolean; now: number; again: ReturnType<typeof useBuyAgain> }) {
  const made = new Date(o.createdAt);
  const date = made.toLocaleString(EN ? "en-US" : "es-PE", {
    day: "numeric", month: "short", hour: "numeric", minute: "2-digit", ...(made.getFullYear() !== new Date(now).getFullYear() ? { year: "numeric" } : {}),
  });
  const unread = o.unread ?? 0;
  // Un pedido con muchos productos no ocupa toda la pantalla: el resto se ve al abrirlo. Los precios sueltos se guardan
  // en soles, así que en un pedido en dólares solo se muestra el total.
  const shown = o.items.length > 4 ? o.items.slice(0, 3) : o.items;
  const more = o.items.length - shown.length;
  const active = isActive(o, now);
  const note = !active ? null
    : o.status === "rejected" ? (EN ? "Open the order to see why and what to do." : "Abre el pedido para ver el motivo y qué hacer.")
    : o.status === "pending" ? (EN ? "We haven't received your payment proof yet." : "Aún no recibimos tu comprobante de pago.") : null;
  const pay = PAYMENT[o.paymentMethod]?.[EN ? 1 : 0] ?? o.paymentMethod.toUpperCase();
  return (
    <li className={`panel flex flex-col p-4 sm:p-5 ${unread ? "border-primary" : ""}`}>
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
        <p className="text-[13px] text-muted"><strong className="text-ink">#{o.orderId}</strong> · {date}</p>
        <StatusPill status={o.status} EN={EN} />
      </div>
      <ul className="mt-4 space-y-3">
        {shown.map((it, i) => (
          <li key={`${it.id}-${i}`} className="flex items-center gap-3">
            <Thumb src={it.image} size={o.items.length > 1 ? 44 : 56} />
            <p className="min-w-0 flex-1 text-[15px] font-semibold leading-snug text-ink">
              <span className="line-clamp-2">{it.name}</span>
              {it.quantity > 1 && <span className="text-[13px] font-medium text-muted">{EN ? "Quantity" : "Cantidad"}: {it.quantity}</span>}
            </p>
            {o.items.length > 1 && o.currency === "PEN" && <span className="flex-shrink-0 text-sm font-semibold tabular-nums text-muted">S/ {amountText(it.price * it.quantity)}</span>}
          </li>
        ))}
        {more > 0 && <li className="text-[13px] font-medium text-muted">{EN ? `And ${more} more products` : `Y ${more} productos más`}</li>}
      </ul>
      {note && <p className="mt-3 text-[13px] leading-relaxed text-muted">{note}</p>}
      <div className="mt-auto flex items-center justify-between gap-3 pt-4">
        <p className="leading-tight">
          <span className="block text-[13px] text-subtle">Total · {pay}</span>
          <span className="text-lg font-bold tabular-nums text-ink">{SYMBOL[o.currency] ?? o.currency} {amountText(o.total)}</span>
        </p>
        {o.trackToken && (
          <Link href={`/mi-pedido?c=${encodeURIComponent(o.trackToken)}`} className={`btn flex-shrink-0 px-4 text-sm ${unread ? "btn-primary" : active ? "btn-soft" : "btn-secondary"}`}
            aria-label={`${unread ? (EN ? `${unread} new messages, ` : `${unread} mensajes nuevos, `) : ""}${EN ? "open order" : "abrir pedido"} ${o.orderId}`}>
            {unread > 0
              ? <><MessageCircle size={17} aria-hidden /> {EN ? `${unread} new ${unread === 1 ? "message" : "messages"}` : `${unread} ${unread === 1 ? "mensaje nuevo" : "mensajes nuevos"}`}</>
              : o.hasChat ? <><MessageCircle size={17} aria-hidden /> {EN ? "Order and chat" : "Ver pedido y chat"}</> : (EN ? "View order" : "Ver pedido")}
          </Link>
        )}
      </div>
      {o.status === "delivered" && <BuyAgainButton items={ownItems(o)} again={again} EN={EN} order={o.orderId} className="btn-soft mt-3 w-full" />}
    </li>
  );
}

function Skeleton({ EN }: { EN: boolean }) {
  return (
    <div role="status" aria-label={EN ? "Loading your orders" : "Cargando tus pedidos"} className="grid gap-3 lg:grid-cols-2 lg:gap-4">
      {[0, 1, 2, 3].map((i) => (
        <div key={i} className="panel animate-pulse p-5">
          <div className="flex justify-between"><span className="h-4 w-32 rounded bg-line-soft" /><span className="h-6 w-28 rounded-full bg-line-soft" /></div>
          <div className="mt-4 flex items-center gap-3"><span className="h-14 w-14 rounded-xl bg-line-soft" /><span className="h-4 w-40 rounded bg-line-soft" /></div>
          <div className="mt-5 flex items-center justify-between"><span className="h-8 w-24 rounded bg-line-soft" /><span className="h-11 w-36 rounded-xl bg-line-soft" /></div>
        </div>
      ))}
    </div>
  );
}
