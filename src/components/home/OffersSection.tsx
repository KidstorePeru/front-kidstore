"use client";
// Ofertas de la portada: las rebajas de verdad de cada catálogo (lib/storeProducts → bestDeals), sin frases escritas a mano.
import { useMemo } from "react";
import Link from "next/link";
import Image from "next/image";
import { CalendarClock } from "lucide-react";
import { usePreferences } from "@/context/PreferencesContext";
import { useVisibility } from "@/context/VisibilityContext";
import { useFortniteClock } from "@/hooks/useFortniteClock";
import { LinkVeil } from "@/components/ui/LinkPending";
import { games } from "@/data";
import { limaDateTime } from "@/lib/limaDate";
import { bestDeals, discountOf, productHref, productShown, storeProducts, type StoreProduct } from "@/lib/storeProducts";

const GAME_NAME = new Map(games.map((g) => [g.slug, g.name]));

export function DealCard({ p, className = "" }: { p: StoreProduct; className?: string }) {
  const { formatPrice, lang } = usePreferences();
  const EN = lang === "EN";
  const off = discountOf(p);
  return (
    <Link href={productHref(p)} className={`game-card flex flex-col active:scale-[0.98] ${className}`}>
      <span className="stage relative block aspect-square overflow-hidden">
        <Image src={p.img} alt="" fill quality={90} sizes="(max-width: 1023px) 172px, 260px" className="object-contain p-4" />
        <LinkVeil />
      </span>
      <div className="relative flex flex-1 flex-col p-3 pt-4 sm:p-4 sm:pt-5">
        {/* Entre la foto y el texto: encima de la foto tapaba el nombre impreso en las portadas. */}
        {off >= 5 && <span className="badge-oferta absolute -top-3 left-3 rounded-lg px-2 py-1 text-sm font-extrabold leading-none tabular-nums sm:left-4">−{off} %</span>}
        <p className="truncate text-xs font-semibold text-muted">{[GAME_NAME.get(p.game), EN ? p.kindEN : p.kind].filter(Boolean).join(" · ")}</p>
        <h3 className="mt-0.5 line-clamp-2 text-sm font-semibold leading-snug text-ink sm:text-[15px]">{EN ? p.nameEN : p.name}</h3>
        <p className="mt-auto flex flex-wrap items-baseline gap-x-2 pt-2">
          <strong className="text-lg font-extrabold leading-tight text-ink sm:text-xl">{formatPrice(p.price, p.game === "tiktok")}</strong>
          {off > 0 && <s className="text-[13px] text-subtle"><span className="sr-only">{EN ? "Before " : "Antes "}</span>{formatPrice(p.priceOld, p.game === "tiktok")}</s>}
        </p>
        {p.offerEnd && (
          <p className="mt-1.5 flex items-start gap-1 text-xs font-semibold leading-snug text-warn">
            <CalendarClock size={14} className="mt-px flex-shrink-0" aria-hidden />
            {EN ? "Until " : "Hasta el "}{limaDateTime(p.offerEnd, EN).split(",")[0]}
          </p>
        )}
      </div>
    </Link>
  );
}

export default function OffersSection({ clock: serverClock }: { clock: number }) {
  const EN = usePreferences().lang === "EN";
  const { isVisible } = useVisibility();
  const clock = useFortniteClock(serverClock);
  const deals = useMemo(() => bestDeals(storeProducts(clock).filter((p) => productShown(p, isVisible)), 10), [clock, isVisible]);
  if (!deals.length) return null;
  const top = Math.max(...deals.map(discountOf));

  return (
    <div className="border-b border-line-soft bg-sunken">
      <div className="mx-auto max-w-[1400px] px-4 py-9 lg:px-6 lg:py-14">
        <section className="season-section season-grid" aria-labelledby="home-offers">
          <h2 id="home-offers" className="section-title">{EN ? "Deals" : "Ofertas"}</h2>
          <p className="mb-5 mt-1 text-sm text-muted">{EN ? `Up to ${top}% off top-ups, bundles and subscriptions.` : `Hasta ${top} % menos en recargas, paquetes y suscripciones.`}</p>
          <div className="relative -mx-4 flex snap-x snap-mandatory scroll-px-4 gap-3 overflow-x-auto px-4 pb-2 [scrollbar-width:none] lg:mx-0 lg:grid lg:grid-cols-4 lg:gap-4 lg:overflow-visible lg:px-0 lg:pb-0 xl:grid-cols-5 [&::-webkit-scrollbar]:hidden">
            {deals.map((p, i) => (
              // Con 4 columnas se muestran 8 (dos filas completas).
              <DealCard key={`${p.game}/${p.slug}`} p={p} className={`w-[168px] flex-shrink-0 snap-start sm:w-[190px] lg:w-auto ${i >= 8 ? "lg:hidden xl:flex" : ""}`} />
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
