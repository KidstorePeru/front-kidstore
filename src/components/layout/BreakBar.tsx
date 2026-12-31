"use client";
import { usePathname } from "next/navigation";
import { ArrowUpRight, Moon, Zap } from "lucide-react";
import { netUrl } from "@/components/purchase/NetPromo";
import { usePreferences } from "@/context/PreferencesContext";
import { BREAKS, breakAt, breakSoon, breakText, hourText } from "@/lib/serviceHours";
import { useMinute } from "@/lib/useServiceHours";

/** Anuncio de los días de descanso, arriba de todas las páginas de la tienda (BREAKS en lib/serviceHours.ts). Sale solo el
 *  día en que empieza («hoy atendemos hasta las…») y se quita solo al terminar. Mientras carga la página va con los dos
 *  textos y lib/breakBoot.ts decide cuál se ve, para que no empuje nada. */
export default function BreakBar() {
  const ms = useMinute(), path = usePathname();
  const { lang } = usePreferences();
  const EN = lang === "EN";
  const now = ms == null ? null : breakAt(ms);
  const b = ms == null ? BREAKS[BREAKS.length - 1] : now ?? breakSoon(ms);
  if (!b || path.startsWith("/admin")) return null;
  const at = hourText(b.from, EN);
  return (
    <aside aria-label={EN ? "Notice: days off" : "Aviso: días de descanso"} className={`bg-primary text-on-primary ${ms == null ? "break-bar" : ""}`}>
      <div data-nosnippet="" className="mx-auto flex max-w-[1400px] flex-col gap-2.5 px-4 py-2.5 text-sm leading-snug lg:flex-row lg:items-center lg:gap-6 lg:px-6">
        <div className="flex min-w-0 flex-1 items-start gap-3 lg:items-center">
          <Moon size={20} aria-hidden className="mt-0.5 flex-shrink-0 lg:mt-0" />
          {(ms == null ? [true, false] : [!now]).map((soon) => (
            <p key={String(soon)} className={`min-w-0 [text-wrap:pretty] ${ms != null ? "" : soon ? "break-soon" : "break-now"}`}>
              <strong className="font-bold">{breakText(b, soon, EN)}</strong>{" "}
              {soon ? (EN ? `Orders placed after ${at} will be handled when we're back: that wait is not KidStore's responsibility.`
                          : `Lo que pidas después de las ${at} lo atenderemos al volver: la espera no es responsabilidad de KidStore.`)
                : EN ? "You can still order, but we'll only handle it from then on: that wait is not KidStore's responsibility."
                     : "Puedes hacer tu pedido, pero recién lo atenderemos desde esa hora: la espera no es responsabilidad de KidStore."}
            </p>
          ))}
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
