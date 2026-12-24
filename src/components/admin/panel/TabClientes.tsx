"use client";
// Clientes: quién compró, cuánto pagó y quién tiene cuenta. Sus pedidos se abren con un toque.
import { useDeferredValue, useMemo } from "react";
import { ChevronDown, ChevronRight, MessageCircle, UserCheck, UserRound, Users } from "lucide-react";
import { normalizeText } from "@/lib/search";
import { RegionTags } from "../RegionTag";
import { fmtMoney, formatDate, itemsText, limaDay, money1, relativeTime, sumMoney, textMatches, waLink } from "./format";
import { StatusPill, Tag } from "./status";
import { isPaid } from "./waiting";
import { Chips, CopyBtn, Empty, LoadError, Loading, More, OldOnes, SearchBox, SectionTitle } from "./ui";
import type { Cliente, ClientsView, GoTo, History, Order, SetView } from "./types";

export default function TabClientes({ clientes, orders, now, synced, failed, history, view, setView, onGo, onRetry }: {
  clientes: Cliente[]; orders: Order[]; now: number; synced: boolean; failed: boolean; history: History;
  view: ClientsView; setView: SetView<ClientsView>; onGo: GoTo; onRetry: () => void;
}) {
  const { filter, search, openId, limit } = view;
  const query = useDeferredValue(search);

  const all = useMemo(() => {
    const byEmail = new Map<string, Order[]>();
    for (const o of orders) { const arr = byEmail.get(o.email); if (arr) arr.push(o); else byEmail.set(o.email, [o]); }
    return clientes.map((c) => {
      const os = (byEmail.get(c.email) ?? []).sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
      // Gastado = solo pedidos pagados (sin cancelados, rechazados ni sin pagar); cada moneda aparte.
      return { ...c, orders: os, spent: sumMoney(os.filter(isPaid)), last: Date.parse(os[0]?.createdAt ?? c.createdAt) || 0, hay: normalizeText(`${c.name} ${c.email} ${c.phone ?? ""}`) };
    }).sort((a, b) => b.last - a.last);
  }, [clientes, orders]);
  const list = useMemo(() => all.filter((c) => (filter === "todos" || (filter === "registrados") === c.registered) && textMatches(query, `\n${c.hay}`, c.phone)), [all, filter, query]);
  const registered = all.filter((c) => c.registered).length;

  if (!synced) return failed ? <LoadError what="los clientes" onRetry={onRetry} /> : <Loading label="Cargando los clientes…" n={6} h={68} />;
  return (
    <div className="mx-auto max-w-[1280px] space-y-4">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
        <SearchBox value={search} onChange={(v) => setView({ search: v, limit: 50 })} label="Buscar clientes" placeholder="Nombre, correo o teléfono…" className="min-w-0 flex-1" />
        <Chips label="Tipo de cliente" value={filter} onChange={(f) => setView({ filter: f, limit: 50 })}
          options={[{ id: "todos", label: "Todos", n: all.length }, { id: "registrados", label: "Con cuenta", n: registered, Icon: UserCheck }, { id: "invitados", label: "Sin cuenta", n: all.length - registered, Icon: UserRound }]} />
      </div>

      <OldOnes history={history} query={query} note="Los totales cuentan los pedidos en curso y los de los dos últimos meses." />

      {!list.length ? (
        <Empty Icon={Users} title={all.length ? "Ningún cliente coincide" : "Todavía no hay clientes"} text={all.length ? "Prueba con el correo o con parte del nombre." : "Salen aquí al crear su cuenta o hacer su primer pedido."}>
          {all.length > 0 && <button type="button" onClick={() => setView({ search: "", filter: "todos" })} className="btn btn-secondary btn-sm">Quitar los filtros</button>}
        </Empty>
      ) : (
        <ul className="panel divide-y divide-line-soft overflow-hidden">
          {list.slice(0, limit).map((c) => {
            const open = openId === c.email, wa = waLink(c.phone, `¡Hola ${c.name}! 👋 Te escribo de KidStore.`), spent = Object.keys(c.spent).length > 0;
            return (
              <li key={c.email}>
                <button type="button" aria-expanded={open} onClick={() => setView({ openId: open ? null : c.email })} className={`flex w-full items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-card-hover lg:px-5 ${open ? "bg-card-hover" : ""}`}>
                  <span aria-hidden className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full bg-primary-soft text-sm font-bold text-primary">{c.name[0]?.toUpperCase() ?? "?"}</span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-2"><b className="truncate text-sm text-ink">{c.name}</b>{!c.registered && <Tag>Sin cuenta</Tag>}</span>
                    <span className="block truncate text-[13px] text-muted">{c.email}{c.phone ? ` · ${c.phone}` : ""}</span>
                    <span className="block text-[13px] text-subtle sm:hidden">{c.orders.length} {c.orders.length === 1 ? "pedido" : "pedidos"}{spent ? ` · ${fmtMoney(c.spent)}` : ""}</span>
                  </span>
                  <span className="hidden flex-shrink-0 text-right text-[13px] sm:block" title="Pedidos pagados o entregados"><b className="block tabular-nums text-ink">{spent ? fmtMoney(c.spent) : "Sin pagos"}</b><span className="text-subtle">{c.orders.length} {c.orders.length === 1 ? "pedido" : "pedidos"}</span></span>
                  <ChevronDown size={18} aria-hidden className={`flex-shrink-0 text-subtle transition-transform ${open ? "rotate-180" : ""}`} />
                </button>

                {open && (
                  <div className="grid gap-6 border-t border-line-soft bg-surface px-4 py-5 lg:grid-cols-[300px_minmax(0,1fr)] lg:px-5">
                    <div>
                      <SectionTitle>Datos</SectionTitle>
                      <dl className="space-y-3 text-sm">
                        <div className="flex items-center justify-between gap-2"><div className="min-w-0"><dt className="text-xs text-subtle">Correo</dt><dd className="break-all font-semibold text-ink">{c.email}</dd></div><CopyBtn text={c.email} what="correo" /></div>
                        <div className="flex items-center justify-between gap-2"><div className="min-w-0"><dt className="text-xs text-subtle">Teléfono</dt><dd className="font-semibold text-ink">{c.phone || "No lo dejó"}</dd></div>{c.phone && <CopyBtn text={c.phone} what="teléfono" />}</div>
                        <div><dt className="text-xs text-subtle">{c.registered ? "Creó su cuenta" : "Primer pedido, sin cuenta"}</dt><dd className="font-semibold text-ink">{formatDate(c.createdAt)}</dd></div>
                      </dl>
                      {wa && <a href={wa} target="_blank" rel="noopener noreferrer" className="btn btn-secondary btn-sm mt-4 max-sm:min-h-11"><MessageCircle size={16} aria-hidden className="text-ok" /> Escribir por WhatsApp</a>}
                    </div>
                    <div className="min-w-0">
                      <SectionTitle right={c.orders.length > 0 && <button type="button" onClick={() => onGo("pedidos", { search: c.email })} className="min-h-9 text-[13px] font-bold text-primary underline-offset-2 hover:underline">Verlos en Pedidos</button>}>Sus pedidos ({c.orders.length})</SectionTitle>
                      {!c.orders.length ? <p className="text-[13px] text-muted">Tiene cuenta, pero aún no ha comprado.</p> : (
                        <ul className="divide-y divide-line-soft">
                          {c.orders.slice(0, 20).map((o) => (
                            <li key={o.dbId}>
                              <button type="button" onClick={() => onGo("pedidos", { search: c.email, openId: o.dbId })} className="flex w-full flex-wrap items-center gap-x-3 gap-y-1 rounded-lg py-2.5 text-left hover:text-primary sm:flex-nowrap">
                                <b className="text-[13px] tabular-nums text-ink">#{o.id}</b><StatusPill status={o.status} /><RegionTags items={o.items} />
                                <span className="min-w-0 flex-1 truncate text-[13px] text-muted max-sm:order-last max-sm:basis-full">{itemsText(o)}</span>
                                <span className="flex-shrink-0 text-xs text-subtle max-sm:ml-auto" title={formatDate(o.createdAt)}>{relativeTime(o.createdAt, now)}</span>
                                <b className="flex-shrink-0 text-[13px] tabular-nums text-ink">{money1(o.total, o.currency)}</b><ChevronRight size={15} aria-hidden className="flex-shrink-0 text-subtle max-sm:hidden" />
                              </button>
                            </li>
                          ))}
                        </ul>
                      )}
                      {c.orders.length > 20 && <p className="mt-2 text-[13px] text-subtle">Se ven los 20 últimos (el más antiguo es del {limaDay(c.orders[c.orders.length - 1].createdAt)}).</p>}
                    </div>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
      <More shown={Math.min(limit, list.length)} total={list.length} onMore={() => setView({ limit: limit + 50 })} />
    </div>
  );
}
