"use client";
// Lo que no cuadra en un pedido (priceCheck.ts → orderWarnings), con enlace a los otros pedidos que hay que mirar.
import { useState } from "react";
import { ChevronDown, CircleHelp, Info, TriangleAlert } from "lucide-react";
import type { OrderWarning } from "../priceCheck";

const ICON = { danger: TriangleAlert, warn: CircleHelp, info: Info };
const COLOR = { danger: "text-danger", warn: "text-warn", info: "text-info" };

export function WarningList({ list, onOpen }: { list: OrderWarning[]; onOpen?: (dbId: string) => void }) {
  return (
    <ul className="space-y-2">
      {list.map((w) => {
        const Icon = ICON[w.tone];
        return (
          <li key={w.id} className="flex items-start gap-2 text-[13px] leading-snug">
            <Icon size={16} aria-label={w.tone === "danger" ? "No cuadra" : w.tone === "warn" ? "Por revisar" : "Para saber"} className={`mt-px flex-shrink-0 ${COLOR[w.tone]}`} />
            <div className="min-w-0 flex-1">
              <p className={`break-words ${w.tone === "danger" ? "font-semibold text-ink" : "text-muted"}`}>{w.text}</p>
              {onOpen && w.orders?.length ? (
                <p className="mt-1.5 flex flex-wrap gap-1.5">
                  {w.orders.map((o) => (
                    <button key={o.id} type="button" onClick={() => onOpen(o.id)} className="btn btn-secondary btn-sm min-h-10 px-3 lg:min-h-9">Abrir #{o.orderId}</button>
                  ))}
                </p>
              ) : null}
            </div>
          </li>
        );
      })}
    </ul>
  );
}

/** Franja sobre los mensajes. Con algo rojo sale abierta; si solo hay dudas, en una línea. En pantallas angostas (`narrow`)
 *  enseña lo más grave y cuántos más hay: todos abiertos taparían la conversación. */
export function WarningBar({ list, narrow, onOpen }: { list: OrderWarning[]; narrow: boolean; onOpen?: (dbId: string) => void }) {
  const red = list.filter((w) => w.tone === "danger").length;
  const [chosen, setChosen] = useState<boolean | null>(null);
  const brief = narrow && list.length > 1, open = chosen ?? (red > 0 && !brief);
  if (!list.length) return null;
  const Icon = red ? TriangleAlert : CircleHelp, color = red ? "danger" : list.some((w) => w.tone === "warn") ? "warn" : "info";
  const title = red ? (red === 1 ? "Algo no cuadra en este pedido" : `${red} cosas no cuadran en este pedido`) : list.length === 1 ? "Conviene revisar" : `${list.length} cosas por revisar`;
  return (
    <section aria-label="Avisos del pedido" className="flex min-h-0 flex-shrink flex-col border-b border-line" style={{ background: `var(--${color}-soft)` }}>
      <button type="button" onClick={() => setChosen(!open)} aria-expanded={open} className="flex min-h-11 w-full flex-shrink-0 items-center gap-2 px-4 text-left text-[13px] lg:min-h-10">
        <Icon size={17} aria-hidden className={`flex-shrink-0 ${COLOR[color]}`} />
        <span className={`flex-shrink-0 font-bold ${COLOR[color]} ${!open && list.length === 1 ? "max-sm:sr-only" : ""}`}>{title}</span>
        {!open && <span className={`min-w-0 flex-1 truncate text-muted ${list.length > 1 ? "max-sm:hidden" : ""}`}>{list[0].text}</span>}
        <ChevronDown size={16} aria-hidden className={`ml-auto flex-shrink-0 transition-transform ${COLOR[color]} ${open ? "rotate-180" : ""}`} />
      </button>
      {!open && brief && red > 0 && (
        <button type="button" onClick={() => setChosen(true)} className="flex-shrink-0 px-4 pb-3 text-left text-[13px] leading-snug">
          <span className="line-clamp-2 font-semibold text-ink">{list[0].text}</span>
          <span className={`mt-1 block font-bold ${COLOR[color]}`}>{list.length === 2 ? "Ver 1 aviso más" : `Ver ${list.length - 1} avisos más`}</span>
        </button>
      )}
      {open && <div className="min-h-0 overflow-y-auto overscroll-contain px-4 pb-3"><WarningList list={list} onOpen={onOpen} /></div>}
    </section>
  );
}
