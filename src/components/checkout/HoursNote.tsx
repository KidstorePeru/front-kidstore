"use client";

import { ArrowUpRight, ChevronDown, Moon } from "lucide-react";
import { netUrl } from "@/components/purchase/NetPromo";
import { usePreferences } from "@/context/PreferencesContext";
import { useCart } from "@/context/CartContext";
import { NET_INVITE_LINK } from "@/lib/netInvite";
import { netInviteKind } from "@/lib/paymentProof";
import { dateLabel, funnyLine, hoursText, openingLabel } from "@/lib/serviceHours";
import { useFunnyTicket, useServiceHours } from "@/lib/useServiceHours";

/** Fuera de horario: se avisa ANTES de pagar desde cuándo se atiende el pedido, en una línea que se abre. */
export default function HoursNote({ className = "" }: { className?: string }) {
  const hours = useServiceHours();
  const ticket = useFunnyTicket();
  const { lang } = usePreferences();
  const { items } = useCart();
  const EN = lang === "EN";
  if (!hours || hours.open) return null;
  // De descanso no se esconde nada: quien pide acepta la espera, así que lo lee entero antes de pagar.
  if (hours.rest) {
    const back = hours.rest.to, day = dateLabel(back, EN);
    const gone = items.filter((i) => i.slug.startsWith("v2:/") && !!i.expiresAt && i.expiresAt < back), names = gone.map((i) => i.name).join(", ");
    // Lo de Fortnite que también vende la web automática (no los pases ni la Región Ucrania): ahí no tiene que esperar.
    const nets = [...new Set(items.flatMap((i) => netInviteKind([i.slug]) ?? []))];
    return (
      <div role="note" className={`flex gap-3 rounded-2xl bg-violet-soft p-4 text-sm leading-relaxed text-ink ${className}`}>
        <Moon size={20} className="mt-0.5 flex-shrink-0 text-violet" aria-hidden />
        <div className="min-w-0 space-y-1">
          <p className="text-[15px] font-bold leading-snug">{EN ? `We're taking a break: we'll handle your order from ${day} (Peru time)` : `Estamos de descanso: atenderemos tu pedido desde el ${day} (hora de Perú)`}</p>
          <p>{EN ? "If you order now, it's saved in line and you accept that wait: it's not KidStore's responsibility. Delivery times start counting when we're back."
                 : "Si pides ahora, tu pedido queda registrado y aceptas esa espera: no es responsabilidad de KidStore. El tiempo de entrega empieza a contar cuando volvamos."}</p>
          {gone.length > 0 && (
            <p className="font-semibold">{EN ? `Leaves the Fortnite shop before then: ${names}. If you order now, we won't be able to send ${gone.length > 1 ? "them" : "it"}.`
                                             : `${gone.length > 1 ? "Salen" : "Sale"} de la tienda de Fortnite antes de esa hora: ${names}. Si ${gone.length > 1 ? "los" : "lo"} pides ahora, no podremos ${gone.length > 1 ? "enviártelos" : "enviártelo"}.`}</p>
          )}
          {nets.length > 0 && (
            <div className="pt-1.5">
              <p>{EN ? <><b className="font-bold">Don&apos;t want to wait?</b> Buy your Fortnite items yourself at any hour on our automatic store.{nets.includes("gift") && " Gifts also need 48 h of friendship with one of our bots (0001 to 0020) there."}</>
                     : <><b className="font-bold">¿No quieres esperar?</b> Lo de Fortnite lo compras tú mismo, a cualquier hora, en nuestra web automática.{nets.includes("gift") && " Los regalos también piden allí 48 h de amistad con uno de nuestros bots (del 0001 al 0020)."}</>}</p>
              <a href={netUrl(nets.length === 1 ? NET_INVITE_LINK[nets[0]].path : "/", "descanso-caja")} target="_blank" rel="noopener" className="btn btn-primary mt-2.5">
                {EN ? "Go to KidStorePeru.net" : "Ir a KidStorePeru.net"} <ArrowUpRight size={17} aria-hidden />
              </a>
            </div>
          )}
        </div>
      </div>
    );
  }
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
