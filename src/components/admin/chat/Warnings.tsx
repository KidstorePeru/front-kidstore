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
 *  enseña lo más grave y cuántas cosas hay, en tres líneas como mucho: abiertas taparían la conversación. En el celular, también si
 *  es una sola. */
export function WarningBar({ list, narrow, phone, onOpen }: { list: OrderWarning[]; narrow: boolean; phone: boolean; onOpen?: (dbId: string) => void }) {
  const red = list.filter((w) => w.tone === "danger").length;
  const [chosen, setChosen] = useState<boolean | null>(null);
  const open = chosen ?? (red > 0 && !(narrow && (phone || list.length > 1)));
  if (!list.length) return null;
  const Icon = red ? TriangleAlert : CircleHelp, color = red ? "danger" : list.some((w) => w.tone === "warn") ? "warn" : "info";
  const title = red ? (red === 1 ? "Algo no cuadra en este pedido" : `${red} cosas no cuadran en este pedido`) : list.length === 1 ? "Conviene revisar" : `${list.length} cosas por revisar`;
  return (
    <section aria-label="Avisos del pedido" className="flex min-h-0 flex-shrink flex-col border-b border-line" style={{ background: `var(--${color}-soft)` }}>
      {narrow && red > 0 && !open ? (
        <button type="button" onClick={() => setChosen(true)} aria-expanded={false} className="flex w-full items-start gap-2 px-3 py-2 text-left text-[13px] leading-snug">
          <Icon size={17} aria-hidden className={`flex-shrink-0 ${COLOR[color]}`} />
          <span className="line-clamp-3 min-w-0 flex-1 font-semibold text-ink sm:max-lg:[@media(max-height:480px)]:line-clamp-1"><b className={COLOR[color]}>{title}.</b> {list[0].text}</span>
          <ChevronDown size={18} aria-hidden className={`flex-shrink-0 self-end ${COLOR[color]}`} />
        </button>
      ) : <button type="button" onClick={() => setChosen(!open)} aria-expanded={open} className="flex min-h-11 w-full flex-shrink-0 items-center gap-2 px-4 text-left text-[13px] lg:min-h-10">
        <Icon size={17} aria-hidden className={`flex-shrink-0 ${COLOR[color]}`} />
        <span className={`flex-shrink-0 font-bold ${COLOR[color]} ${!open && list.length === 1 ? "max-sm:sr-only" : ""}`}>{title}</span>
        {!open && <span className={`min-w-0 flex-1 truncate text-muted ${list.length > 1 ? "max-sm:hidden" : ""}`}>{list[0].text}</span>}
        <ChevronDown size={16} aria-hidden className={`ml-auto flex-shrink-0 transition-transform ${COLOR[color]} ${open ? "rotate-180" : ""}`} />
      </button>}
      {open && <div className="min-h-0 overflow-y-auto overscroll-contain px-4 pb-3"><WarningList list={list} onOpen={onOpen} /></div>}
    </section>
  );
}
