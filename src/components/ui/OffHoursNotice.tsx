"use client";
// Aviso «fuera de horario» (solo aparece cuando estamos cerrados). Deja claro desde cuándo se
// atiende el pedido —así nadie espera una entrega inmediata a las 2 a. m.— con una frase graciosa
// distinta cada vez. Variantes: checkout (caja, antes de pagar), order (Mi pedido) y compact
// (ficha del producto y ventana de pago).
import { Moon } from "lucide-react";
import { usePreferences } from "@/context/PreferencesContext";
import { funnyLine, hoursText, openingLabel } from "@/lib/serviceHours";
import { useFunnyTicket, useServiceHours } from "@/lib/useServiceHours";

const TONE = { background: "rgba(99,102,241,0.08)", border: "1px solid rgba(99,102,241,0.30)" };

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
      <div role="note" className={`rounded-xl px-3 py-2.5 text-xs leading-relaxed ${className}`} style={{ ...TONE, color: "var(--text)" }}>
        <p className="font-semibold flex items-center gap-1.5">
          <Moon size={13} style={{ color: "#6366F1" }} className="flex-shrink-0" />
          {EN ? `Closed now · we'll handle your order ${when}` : `Fuera de horario · atendemos tu pedido ${when}`}
        </p>
        <p className="mt-1 italic" style={{ color: "var(--text-muted)" }}>{joke}</p>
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
    <div role="note" className={`rounded-2xl p-4 flex gap-3 ${className}`} style={TONE}>
      <span className="w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0" style={{ background: "rgba(99,102,241,0.15)" }}>
        <Moon size={18} style={{ color: "#6366F1" }} />
      </span>
      <div className="min-w-0 text-sm leading-relaxed">
        <p className="font-bold" style={{ color: "var(--text)" }}>{title}</p>
        <p className="mt-0.5" style={{ color: "var(--text)" }}>{body}</p>
        <p className="mt-1.5 italic" style={{ color: "var(--text-muted)" }}>{joke}</p>
        <p className="mt-2 text-[11px]" style={{ color: "var(--text-subtle)" }}>{EN ? "Hours: " : "Horario: "}{hoursText(EN)}</p>
      </div>
    </div>
  );
}
