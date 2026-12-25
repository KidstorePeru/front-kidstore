"use client";
import { usePathname } from "next/navigation";
import { ArrowUpRight, Moon, Zap } from "lucide-react";
import { netUrl } from "@/components/purchase/NetPromo";
import { usePreferences } from "@/context/PreferencesContext";
import { BREAKS, breakAt, dateLabel } from "@/lib/serviceHours";
import { useMinute } from "@/lib/useServiceHours";

/** Anuncio de los días de descanso, arriba de todas las páginas de la tienda (BREAKS en lib/serviceHours.ts). Sale solo
 *  al empezar y se quita solo al terminar. Mientras carga la página lo muestra lib/breakBoot.ts, para que no empuje nada. */
export default function BreakBar() {
  const ms = useMinute(), path = usePathname();
  const { lang } = usePreferences();
  const EN = lang === "EN";
  const b = ms == null ? BREAKS[BREAKS.length - 1] : breakAt(ms);
  if (!b || path.startsWith("/admin")) return null;
  const from = dateLabel(b.from, EN), to = dateLabel(b.to, EN);
  return (
    <aside aria-label={EN ? "Notice: we're taking a break" : "Aviso: estamos de descanso"} className={`bg-primary text-on-primary ${ms == null ? "break-bar" : ""}`}>
      <div className="mx-auto flex max-w-[1400px] flex-col gap-2.5 px-4 py-2.5 text-sm leading-snug lg:flex-row lg:items-center lg:gap-6 lg:px-6">
        <div className="flex min-w-0 flex-1 items-start gap-3 lg:items-center">
          <Moon size={20} aria-hidden className="mt-0.5 flex-shrink-0 lg:mt-0" />
          <p className="min-w-0 [text-wrap:pretty]">
            <strong className="font-bold">{EN ? `We're taking a break: no service from ${from} to ${to} (Peru time).` : `Estamos de descanso: no habrá atención del ${from} al ${to} (hora de Perú).`}</strong>{" "}
            {EN ? "You can still order, but we'll only handle it from then on: that wait is not KidStore's responsibility."
                : "Puedes hacer tu pedido, pero recién lo atenderemos desde esa hora: la espera no es responsabilidad de KidStore."}
          </p>
        </div>
        {/* Lo de Fortnite no espera: esa web entrega sola, a cualquier hora. */}
        <a href={netUrl("/", "descanso")} target="_blank" rel="noopener"
          className="flex min-h-11 flex-shrink-0 items-center gap-2.5 rounded-xl bg-on-primary px-3.5 py-1.5 text-primary transition-opacity hover:opacity-90 lg:max-w-[400px]">
          <Zap size={18} aria-hidden className="flex-shrink-0" />
          <span className="min-w-0 flex-1 text-[13px] leading-snug">
            <b className="block font-bold">{EN ? "Fortnite gifts, Crew, V-Bucks or packs?" : "¿Regalos, Club, V-Bucks o packs de Fortnite?"}</b>
            {EN ? "Buy them now at KidStorePeru.net, our automatic store" : "Cómpralos ahora en KidStorePeru.net, nuestra web automática"}
          </span>
          <ArrowUpRight size={17} aria-hidden className="flex-shrink-0" />
        </a>
      </div>
    </aside>
  );
}
