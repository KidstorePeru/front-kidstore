"use client";
// Ventas del panel: cuánto entró, cuánto se devolvió y cuánto queda, por moneda y método de pago, con descarga para Excel.
import { useMemo, useState } from "react";
import { Download, Loader2, Zap } from "lucide-react";
import { limaDay, money1 } from "./format";
import { downloadCsv, needsHistory, olderMonths, periodDays, PERIODS, salesCsv, salesOf, type Period } from "./sales";
import { paymentName } from "./status";
import { Chips, chipClass } from "./ui";
import type { History, Order } from "./types";

const CURRENCY: Record<string, string> = { PEN: "Soles", USD: "Dólares", EUR: "Euros" };
/** «Todo» y los meses anteriores suman pedidos antiguos: hasta tenerlos, no se enseña una cifra a medias. */
function OldOrders({ history, compact }: { history: History; compact?: boolean }) {
  const loading = history.state === "loading", n = history.missing, many = n.toLocaleString("es-PE");
  const button = !loading && <button type="button" onClick={() => void history.loadAll()} className={`btn btn-secondary btn-sm max-sm:min-h-11 ${compact ? "" : "mt-4"}`}>{history.state === "error" ? "Volver a intentar" : "Traer los pedidos antiguos"}</button>;
  const text = loading ? `Trayendo ${n ? `${many} ` : ""}pedidos antiguos…` : history.state === "error" ? "No llegaron los pedidos antiguos." : n === 1 ? "Falta 1 pedido antiguo." : `Faltan ${many} pedidos antiguos.`;
  if (compact) return <p role="status" className="flex flex-wrap items-center gap-x-3 gap-y-2 text-xs text-subtle">{text} Pueden faltar devoluciones de pedidos de hace más de dos meses. {button}</p>;
  return (
    <div role="status" className="px-5 py-10 text-center text-sm text-muted">
      {loading && <Loader2 size={20} aria-hidden className="mx-auto mb-2 animate-spin text-primary" />}
      <p>{text}{!loading && " Sin ellos la cuenta saldría incompleta."}</p>{button}
    </div>
  );
}
const day = (d: string) => `${Number(d.slice(8))}/${d.slice(5, 7)}`;

export default function SalesCard({ orders, now, history }: { orders: Order[]; now: number; history: History }) {
  const [period, setPeriod] = useState<Period>("hoy");
  const today = limaDay(now);
  // Se recalcula al cambiar los pedidos o el día, no con cada minuto que pasa.
  // eslint-disable-next-line react-hooks/exhaustive-deps -- `today` resume `now`
  const data = useMemo(() => salesOf(orders, period, now), [orders, period, today]);
  const { from, to } = periodDays(period, now);
  const complete = history.state === "all", partial = !complete && needsHistory(period);
  // eslint-disable-next-line react-hooks/exhaustive-deps -- `today` resume `now`
  const months = useMemo(() => (complete ? olderMonths(orders, now) : []), [orders, complete, today]);
  const older = months.some((m) => m.id === period);
  const span = period === "todo" ? "Desde el primer pedido" : from === to ? `Hoy, ${day(from)}` : `Del ${day(from)} al ${day(to)}`;
  const top = data.top.slice(0, 6), max = Math.max(1, ...top.map((t) => t.units));

  return (
    <section className="panel" aria-labelledby="ventas">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-3 border-b border-line-soft p-4 lg:px-5">
        <div className="min-w-0 flex-1">
          <h2 id="ventas" className="text-lg font-bold text-ink">Ventas</h2>
          <p className="text-[13px] text-subtle">{span} · hora de Lima</p>
        </div>
        <button type="button" disabled={!data.rows.length || partial} onClick={() => downloadCsv(`ventas-kidstore-${period === "todo" ? `hasta-${today}` : from === to ? from : `${from}-a-${to}`}.csv`, salesCsv(data.rows))}
          className="btn btn-secondary btn-sm order-2 max-sm:min-h-11 md:order-3"><Download size={16} aria-hidden /> Descargar CSV</button>
        <Chips label="Periodo" value={period} onChange={setPeriod} options={PERIODS} className="order-3 w-full max-sm:w-[calc(100%+2rem)] md:order-2 md:w-auto">
          {months.length > 0 && (
            <select aria-label="Otro mes" value={older ? period : ""} onChange={(e) => setPeriod(e.target.value as Period)} className={`${chipClass(older)} cursor-pointer pr-2`}>
              {!older && <option value="" disabled>Otro mes</option>}
              {months.map((m) => <option key={m.id} value={m.id}>{m.label}</option>)}
            </select>
          )}
        </Chips>
      </div>

      {partial ? <OldOrders history={history} /> : !data.currencies.length ? (
        <p className="px-5 py-10 text-center text-sm text-muted">{period === "hoy" ? "Todavía no hay cobros hoy. En cuanto confirmes un pago, sale aquí." : "No hay cobros en estas fechas."}</p>
      ) : (
        <div className="grid grid-cols-[minmax(0,1fr)] xl:grid-cols-[minmax(0,1fr)_360px]">
          <div className="divide-y divide-line-soft">
            {data.currencies.map((c) => (
              <div key={c.currency} className="p-4 lg:p-5">
                <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-3">
                  <div>
                    <p className="text-[13px] font-semibold text-muted">Neto en {(CURRENCY[c.currency] ?? c.currency).toLowerCase()}</p>
                    <p className="text-[30px] font-bold leading-tight tracking-tight text-ink [font-family:'Readex_Pro',sans-serif]">{money1(c.net, c.currency)}</p>
                  </div>
                  <dl className="flex gap-6 text-[13px]">
                    <div><dt className="text-subtle">Cobrado</dt><dd className="text-[15px] font-bold text-ink">{money1(c.paid, c.currency)}</dd></div>
                    <div><dt className="text-subtle">Devuelto</dt><dd className={`text-[15px] font-bold ${c.refunded ? "text-danger" : "text-ink"}`}>{money1(c.refunded, c.currency)}</dd></div>
                    <div><dt className="text-subtle">Pedidos</dt><dd className="text-[15px] font-bold tabular-nums text-ink">{c.orders}</dd></div>
                  </dl>
                </div>
                <table className="mt-4 w-full text-[13px] tabular-nums">
                  <caption className="sr-only">Ventas en {CURRENCY[c.currency] ?? c.currency} por método de pago</caption>
                  <thead>
                    <tr className="border-b border-line text-subtle [&>th]:pb-2 [&>th]:font-semibold">
                      <th scope="col" className="text-left">Método</th><th scope="col" className="text-right max-sm:hidden">Pedidos</th><th scope="col" className="text-right">Cobrado</th><th scope="col" className="text-right">Devuelto</th><th scope="col" className="text-right">Neto</th>
                    </tr>
                  </thead>
                  <tbody>
                    {c.lines.map((l) => (
                      <tr key={l.method} className="border-b border-line-soft last:border-0 [&>td]:py-2.5">
                        <th scope="row" className="py-2.5 text-left font-semibold text-ink">{paymentName(l.method)}<span className="block text-xs font-normal text-subtle sm:hidden">{l.orders} {l.orders === 1 ? "pedido" : "pedidos"}</span></th>
                        <td className="text-right text-muted max-sm:hidden">{l.orders}</td>
                        <td className="text-right text-muted">{money1(l.paid, c.currency)}</td>
                        <td className={`text-right ${l.refunded ? "font-semibold text-danger" : "text-subtle"}`}>{l.refunded ? money1(l.refunded, c.currency) : "—"}</td>
                        <td className="text-right font-bold text-ink">{money1(l.net, c.currency)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ))}
            <div className="space-y-2 px-4 py-3 text-xs text-subtle lg:px-5">
              <p>Cuenta los pedidos pagados el día en que se hicieron y las devoluciones el día en que se enviaron.</p>
              {(history.state === "part" || history.state === "error") && <OldOrders history={history} compact />}
            </div>
          </div>

          <div className="border-line-soft p-4 max-xl:border-t lg:p-5 xl:border-l">
            <h3 className="text-sm font-bold text-ink">Lo más vendido</h3>
            {top.length ? (
              <ol className="mt-3 space-y-3">
                {top.map((t) => (
                  <li key={t.name} className="text-[13px]">
                    <span className="flex justify-between gap-3"><span className="min-w-0 truncate font-semibold text-ink" title={t.name}>{t.name}</span><span className="flex-shrink-0 tabular-nums text-muted">{t.units}</span></span>
                    <span aria-hidden className="mt-1.5 block h-1.5 overflow-hidden rounded-full bg-sunken"><span className="block h-full rounded-full bg-primary" style={{ width: `${(t.units / max) * 100}%` }} /></span>
                  </li>
                ))}
              </ol>
            ) : <p className="mt-2 text-[13px] text-muted">Aún nada en estas fechas.</p>}
            {data.autoCount > 0 && (
              <p className="mt-5 flex gap-2 rounded-xl bg-sunken px-3 py-2.5 text-[13px] text-muted">
                <Zap size={16} aria-hidden className="mt-0.5 flex-shrink-0 text-primary" />
                <span>{data.autoCount === 1 ? "1 recarga automática" : `${data.autoCount} recargas automáticas`}: te {data.autoCount === 1 ? "costó" : "costaron"} <b className="text-ink">{money1(data.autoCost, "USD")}</b> de saldo.</span>
              </p>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
