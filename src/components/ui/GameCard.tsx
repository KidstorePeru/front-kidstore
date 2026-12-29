"use client";

import Link from "next/link";
import Image from "next/image";
import type { Game } from "@/types";
import { usePreferences } from "@/context/PreferencesContext";
import { useVisibility } from "@/context/VisibilityContext";
import { gamePrices } from "@/lib/storeProducts";
import { LinkVeil } from "@/components/ui/LinkPending";

/** Desde qué rebaja real se marca el juego como «Oferta» (con menos la llevarían casi todos y no diría nada). */
const DEAL_FROM = 30;

/** Recorte cuadrado de la portada sin cortar el nombre del juego. */
export const coverCrop = (game?: Pick<Game, "logoAt">) => (game?.logoAt === "top" ? "object-top" : game?.logoAt === "bottom" ? "object-bottom" : "object-center");

/** Portadas apaisadas: al recortarlas a lo alto solo se ve una parte de su ancho, así que hay que pedirlas más anchas. */
const WIDE = new Set(["rocket-league"]);
export const isWide = (game: Pick<Game, "slug">) => WIDE.has(game.slug);

/** La tienda de Fortnite se arma en cada visita: Next no la precarga si no se le pide. El resto ya se precarga solo. */
export const prefetchFor = (game: Pick<Game, "slug">) => (game.slug === "fortnite" ? true : undefined);

export default function GameCard({ game, eager = false }: { game: Game; eager?: boolean }) {
  const { formatPrice, lang } = usePreferences();
  const EN = lang === "EN";
  const { isVisible } = useVisibility();
  const { from, best } = gamePrices(game, isVisible);
  const badge = best >= DEAL_FROM ? { cls: "badge-oferta", text: EN ? "Deal" : "Oferta" }
    : game.tags?.includes("Nuevo") ? { cls: "badge-nuevo", text: EN ? "New" : "Nuevo" } : null;

  return (
    <Link href={`/games/${game.slug}`} prefetch={prefetchFor(game)} className="game-card group flex h-full flex-col active:scale-[0.98]">
      <span className="relative block aspect-[4/5] overflow-hidden bg-sunken">
        <Image src={game.image} alt="" fill loading={eager ? "eager" : "lazy"}
          sizes={isWide(game) ? "(max-width: 1023px) 55vw, (max-width: 1279px) 45vw, 490px"
            : "(max-width: 767px) 33vw, (max-width: 1023px) 25vw, (max-width: 1279px) 20vw, 220px"}
          className="object-cover transition-transform duration-300 group-hover:scale-[1.04]" />
        {badge && (
          <span className={`absolute left-1.5 rounded-lg px-2 py-0.5 text-xs font-bold sm:left-2.5 ${game.logoAt === "top" ? "bottom-1.5 sm:bottom-2.5" : "top-1.5 sm:top-2.5"} ${badge.cls}`}>{badge.text}</span>
        )}
        <LinkVeil />
      </span>
      <div className="flex flex-1 flex-col gap-0.5 px-2 py-2.5 sm:p-3.5">
        <h3 className="line-clamp-2 text-[13px] font-semibold leading-tight text-ink sm:text-[15px]">{game.name}</h3>
        <p className="mt-auto text-xs tracking-tight text-muted sm:text-[13px] sm:tracking-normal">
          {EN ? "From" : "Desde"} <strong className="whitespace-nowrap font-bold text-ink">{formatPrice(from, game.slug === "tiktok")}</strong>
        </p>
      </div>
    </Link>
  );
}
