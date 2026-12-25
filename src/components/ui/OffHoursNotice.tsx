"use client";
// Aviso «fuera de horario» (solo aparece cuando estamos cerrados). Deja claro desde cuándo se
// atiende el pedido —así nadie espera una entrega inmediata a las 2 a. m.— con una frase graciosa
// distinta cada vez. Variantes: checkout (caja, antes de pagar), order (Mi pedido) y compact
// (ficha del producto y ventana de pago).
import { Moon } from "lucide-react";
import { usePreferences } from "@/context/PreferencesContext";
import { funnyLine, hoursText, openingLabel } from "@/lib/serviceHours";
import { useFunnyTicket, useServiceHours } from "@/lib/useServiceHours";
import { toneBox } from "@/lib/tones";


export default function OffHoursNotice({ variant = "checkout", className = "" }: { variant?: "checkout" | "order" | "compact"; className?: string }) {
  const hours = useServiceHours();
  const ticket = useFunnyTicket();
  const { lang } = usePreferences();
  const EN = lang === "EN";
  if (!hours || hours.open) return null;

  const when = openingLabel(hours.next, EN);
  const joke = funnyLine(hours.moment, EN, ticket);

  if (variant === "compact") {
    return (
      <div role="note" className={`rounded-xl px-3.5 py-3 text-[13px] leading-snug ${className}`} style={toneBox("violet")}>
        <p className="flex items-start gap-2 font-semibold text-ink">
          <Moon size={15} aria-hidden className="mt-px flex-shrink-0 text-violet" />
          {hours.rest ? (EN ? `We're taking a break · we'll handle your order ${when}` : `Estamos de descanso · atendemos tu pedido ${when}`)
            : EN ? `Closed now · we'll handle your order ${when}` : `Fuera de horario · atendemos tu pedido ${when}`}
        </p>
        <p className="mt-1 pl-[23px] text-muted">{joke}</p>
      </div>
    );
  }

  const title = variant === "order"
    ? (EN ? "We're closed right now" : "Ahora estamos fuera de horario")
    : (EN ? "You're ordering outside our business hours" : "Estás comprando fuera de nuestro horario");
  const body = variant === "order"
    ? (EN ? `Your order is in line: we'll handle it ${when} (Peru time).`
          : `Tu pedido ya está en la lista: lo atendemos ${when} (hora de Perú).`)
    : (EN ? `You can order as usual: it's saved and we'll handle it ${when} (Peru time). Delivery times start counting when we open.`
          : `Puedes pedir con normalidad: tu pedido queda registrado y lo atendemos ${when} (hora de Perú). El tiempo de entrega empieza a contar desde que abrimos.`);

  return (
    <div role="note" className={`flex gap-3 rounded-2xl p-4 ${className}`} style={toneBox("violet")}>
      <Moon size={20} aria-hidden className="mt-0.5 flex-shrink-0 text-violet" />
      <div className="min-w-0 text-sm leading-relaxed text-ink">
        <p className="text-[15px] font-bold leading-snug">{title}</p>
        <p className="mt-1">{body}</p>
        <p className="mt-1.5 text-muted">{joke}</p>
        <p className="mt-2 text-[13px] text-muted">{EN ? "Hours: " : "Horario: "}{hoursText(EN)}</p>
      </div>
    </div>
  );
}
