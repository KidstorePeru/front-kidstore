"use client";
// Etiqueta de la oferta (Black Friday…) en la cabecera de un juego: mayor descuento y cuenta
// regresiva. Solo aparece mientras la oferta está activa y si el juego tiene precios en ella.
import { usePreferences } from "@/context/PreferencesContext";
import { formatRemaining, type PromoGame } from "@/data/promos";
import { useNow, usePromo } from "@/hooks/usePromo";

interface Priced { price: number; priceOld: number; badge: string }

export default function PromoHeroTag({ game, products }: { game: PromoGame; products: Priced[] }) {
  const promo = usePromo();
  const { lang } = usePreferences();
  const now = useNow(!!promo);
  if (!promo || !promo.prices[game]) return null;

  // Productos ya con la oferta aplicada: el mayor descuento real de este juego.
  const best = Math.max(0, ...products
    .filter((p) => p.badge === promo.badge && p.priceOld > p.price)
    .map((p) => Math.round((1 - p.price / p.priceOld) * 100)));

  return (
    <div className="promo-hero-tag inline-flex items-center gap-2.5 flex-wrap mb-4">
      <span className="px-3 py-1 rounded-md text-[13px] font-black tracking-[0.14em]"
        style={{ background: "linear-gradient(135deg,#F7D774,#E8B53A 55%,#B9841C)", color: "#15110A", boxShadow: "0 4px 18px rgba(232,181,58,0.35)" }}>
        {promo.title[lang].toUpperCase()}
      </span>
      {best > 0 && (
        <span className="text-sm font-extrabold" style={{ color: "#F7D774" }}>
          {lang === "EN" ? `Up to -${best}%` : `Hasta -${best}%`}
        </span>
      )}
      <span className="text-xs font-semibold" style={{ color: "rgba(255,255,255,0.75)" }}>
        {lang === "EN" ? "Ends in" : "Termina en"}{" "}
        <span suppressHydrationWarning className="tabular-nums text-white">{formatRemaining(promo.end - now)}</span>
      </span>
    </div>
  );
}
