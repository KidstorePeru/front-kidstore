"use client";
// Pedidos: buscar, filtrar y abrir. Los filtros viven en el panel, así que siguen igual al ir a un chat y volver.
import { useCallback, useDeferredValue, useEffect, useMemo, useState } from "react";
import { PackageSearch, PackageX } from "lucide-react";
import AbandonedDialog from "./Abandoned";
import OrderCard from "./OrderCard";
import { limaDay, orderMatches } from "./format";
import { STATUS, STATUS_ORDER } from "./status";
import { knownCustomers } from "./trust";
import { isStalePending } from "./waiting";
import { Chips, Empty, LoadError, Loading, More, OldOnes, SearchBox } from "./ui";
import { ORDERS_VIEW, type Cliente, type History, type Order, type OrdersView, type SetView } from "./types";

/** Quien mandó otra captura tras el rechazo también está por verificar. */
const isIn = (o: Order, status: string) => o.status === status || (status === "verificar" && o.newProof);
const DAYS: Record<OrdersView["range"], number> = { todos: 0, hoy: 0, "7d": 7, "30d": 30 };

export default function TabPedidos({ orders, clientes, now, synced, failed, history, view, setView, onOpenChat, onRetry }: {
  orders: Order[]; clientes: Cliente[]; now: number; synced: boolean; failed: boolean; history: History;
  view: OrdersView; setView: SetView<OrdersView>; onOpenChat: (dbId: string) => void; onRetry: () => void;
}) {
  const { status, range, search, openId, limit } = view;
  const query = useDeferredValue(search); // escribir va primero; la lista se pone al día enseguida
  const [cleaning, setCleaning] = useState(false);

  const known = useMemo(() => knownCustomers(orders, clientes), [orders, clientes]);
  const sorted = useMemo(() => [...orders].sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt)), [orders]);
  const today = limaDay(now);
  // Por texto y fecha: con esto se cuentan los estados (así cada botón dice cuántos quedan de lo que se busca).
  const found = useMemo(() => {
    const since = DAYS[range] ? Date.parse(`${today}T05:00:00Z`) - (DAYS[range] - 1) * 86_400_000 : 0; // desde las 00:00 de Lima
    return sorted.filter((o) => (range !== "hoy" || limaDay(o.createdAt) === today) && (!since || Date.parse(o.createdAt) >= since) && orderMatches(o, query));
  }, [sorted, range, today, query]);
  const counts = useMemo(() => Object.fromEntries(STATUS_ORDER.map((s) => [s, found.filter((o) => isIn(o, s)).length])), [found]);
  const list = useMemo(() => (status === "todos" ? found : found.filter((o) => isIn(o, status))), [found, status]);
  const abandoned = useMemo(() => orders.filter((o) => isStalePending(o, now)), [orders, now]);
  // El pedido abierto se ve aunque quede más abajo del corte.
  const at = openId ? list.findIndex((o) => o.dbId === openId) : -1;
  const shown = list.slice(0, Math.max(limit, at + 1));

  // Al llegar desde Inicio, un aviso o la ficha de un cliente: el pedido queda a la vista.
  useEffect(() => {
    if (openId) document.getElementById(`pedido-${openId}`)?.scrollIntoView({ block: "nearest" });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- solo al entrar en la pestaña
  }, []);

  const toggle = useCallback((id: string) => setView((v) => ({ openId: v.openId === id ? null : id })), [setView]);
  const find = useCallback((id: string) => {
    setView({ ...ORDERS_VIEW, openId: id });
    setTimeout(() => document.getElementById(`pedido-${id}`)?.scrollIntoView({ block: "start", behavior: "smooth" }), 80); // cuando ya se dibujó
  }, [setView]);
  const searchFor = useCallback((text: string) => setView({ ...ORDERS_VIEW, search: text }), [setView]);

  const filtering = status !== "todos" || range !== "todos" || !!search;
  return (
    <div className="mx-auto max-w-[1560px] space-y-4">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
        <SearchBox value={search} onChange={(v) => setView({ search: v, limit: 50 })} label="Buscar pedidos" className="min-w-0 flex-1"
          placeholder="N.º de pedido, nombre, correo, teléfono, producto o ID del juego…" />
        <Chips label="Fecha" value={range} onChange={(r) => setView({ range: r, limit: 50 })}
          options={[{ id: "todos", label: "Siempre" }, { id: "hoy", label: "Hoy" }, { id: "7d", label: "7 días" }, { id: "30d", label: "30 días" }]} />
      </div>
      <Chips label="Estado" value={status} onChange={(s) => setView({ status: s, limit: 50 })}
        options={[{ id: "todos", label: "Todos", n: synced ? found.length : undefined }, ...STATUS_ORDER.filter((s) => counts[s] || s === status || !["rechazado", "cancelado", "reembolsado"].includes(s))
          .map((s) => ({ id: s, label: STATUS[s].label, n: synced ? counts[s] : undefined, Icon: STATUS[s].Icon }))]} />

      {synced && abandoned.length > 0 && (status === "pendiente" || !filtering) && (
        <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-line bg-card px-4 py-3">
          <PackageX size={19} aria-hidden className="flex-shrink-0 text-subtle" />
          <p className="min-w-0 flex-1 basis-56 text-[13px] text-muted"><b className="text-ink">{abandoned.length === 1 ? "1 pedido lleva" : `${abandoned.length} pedidos llevan`} más de 48 h sin pagar.</b> Revísalos y cancélalos juntos.</p>
          <button type="button" onClick={() => setCleaning(true)} className="btn btn-secondary btn-sm max-sm:min-h-11">Revisar y cancelar</button>
        </div>
      )}

      {synced && !!query.trim() && <OldOnes history={history} query={query} />}

      {!synced ? (failed ? <LoadError what="los pedidos" onRetry={onRetry} /> : <Loading label="Cargando los pedidos…" n={6} h={76} />)
        : !orders.length ? <Empty Icon={PackageSearch} title="Todavía no hay pedidos" text="Cuando alguien compre, su pedido sale aquí al instante." />
        : !list.length ? (
          <Empty Icon={PackageSearch} title="Ningún pedido coincide" text={search ? `Buscaste «${search}»${status !== "todos" || range !== "todos" ? " con filtros puestos" : ""}. Prueba con el número, el correo o parte del nombre.` : "Prueba con otro estado u otra fecha."}>
            <button type="button" onClick={() => setView(ORDERS_VIEW)} className="btn btn-secondary btn-sm">Quitar los filtros</button>
          </Empty>
        ) : (
          <>
            {filtering && <p aria-live="polite" className="text-[13px] text-muted">{list.length === 1 ? "1 pedido" : `${list.length} pedidos`}</p>}
            <div className="space-y-2.5">
              {shown.map((o) => (
                <OrderCard key={o.dbId} order={o} open={openId === o.dbId} now={now} known={known.get(o.email)}
                  onToggle={toggle} onOpenChat={onOpenChat} onFind={find} onSearch={searchFor} />
              ))}
            </div>
            <More shown={shown.length} total={list.length} onMore={() => setView({ limit: Math.max(limit, shown.length) + 50 })} />
            {!query.trim() && range === "todos" && <OldOnes history={history} />}
          </>
        )}
      {cleaning && <AbandonedDialog orders={abandoned} now={now} onClose={() => setCleaning(false)} />}
    </div>
  );
}
