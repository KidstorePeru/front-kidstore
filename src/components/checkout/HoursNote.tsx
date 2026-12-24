"use client";

import { ChevronDown, Moon } from "lucide-react";
import { usePreferences } from "@/context/PreferencesContext";
import { funnyLine, hoursText, openingLabel } from "@/lib/serviceHours";
import { useFunnyTicket, useServiceHours } from "@/lib/useServiceHours";

/** Fuera de horario: se avisa ANTES de pagar desde cuándo se atiende el pedido, en una línea que se abre. */
export default function HoursNote({ className = "" }: { className?: string }) {
  const hours = useServiceHours();
  const ticket = useFunnyTicket();
  const { lang } = usePreferences();
  const EN = lang === "EN";
  if (!hours || hours.open) return null;
  const when = openingLabel(hours.next, EN).replace(/(\d:00) (.+)$/, (_, h: string, m: string) => `${h}\u00A0${m.replace(" ", "\u00A0")}`);
  const funny = funnyLine(hours.moment, EN, ticket);
  return (
    <details className={`group rounded-2xl bg-violet-soft text-sm leading-relaxed text-ink ${className}`}>
      <summary className="flex min-h-12 cursor-pointer list-none items-center gap-2.5 px-4 py-2.5 [&::-webkit-details-marker]:hidden">
        <Moon size={18} className="flex-shrink-0 text-violet" aria-hidden />
        <span className="min-w-0 flex-1 leading-snug">
          <span className="font-semibold lg:hidden">{EN ? `We're closed: back ${when}` : `Te atendemos ${when}`}</span>
          <span className="hidden lg:inline">
            <b className="font-semibold">{EN ? `We're outside business hours: we'll handle your order ${when}` : `Estamos fuera de horario: atendemos tu pedido ${when}`}</b>
            <span className="ml-3 text-muted">{funny}</span>
          </span>
        </span>
        <ChevronDown size={18} className="flex-shrink-0 text-muted transition-transform duration-200 group-open:rotate-180" aria-hidden />
      </summary>
      <div className="space-y-1.5 px-4 pb-4 pl-[44px]">
        <p>{EN ? "You can order as usual: it's saved. Delivery times start counting when we open."
               : "Puedes pedir con normalidad: tu pedido queda registrado. El tiempo de entrega empieza a contar desde que abrimos."}</p>
        <p className="text-muted lg:hidden">{funny}</p>
        <p className="text-[13px] text-subtle">{EN ? "Hours: " : "Horario: "}{hoursText(EN)}</p>
      </div>
    </details>
  );
}
