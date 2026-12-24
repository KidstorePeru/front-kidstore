"use client";

import Link from "next/link";
import Image from "next/image";
import type { Game } from "@/types";
import { usePreferences } from "@/context/PreferencesContext";

/** Desde qué rebaja real se marca el juego como «Oferta» (con menos la llevarían casi todos y no diría nada). */
const DEAL_FROM = 30;

export default function GameCard({ game, eager = false }: { game: Game; eager?: boolean }) {
  const { formatPrice, lang } = usePreferences();
  const EN = lang === "EN";
  const from = Math.min(...game.products.map((p) => p.price));
  const best = Math.max(0, ...game.products.map((p) => p.discount ?? 0));
  const badge = best >= DEAL_FROM ? { cls: "badge-oferta", text: EN ? "Deal" : "Oferta" }
    : game.tags?.includes("Nuevo") ? { cls: "badge-nuevo", text: EN ? "New" : "Nuevo" } : null;

  return (
    <Link href={`/games/${game.slug}`} className="game-card group flex h-full flex-col active:scale-[0.98]">
      <span className="relative block aspect-[4/5] overflow-hidden bg-sunken">
        <Image src={game.image} alt="" fill loading={eager ? "eager" : "lazy"}
          sizes="(max-width: 767px) 33vw, (max-width: 1023px) 25vw, (max-width: 1279px) 20vw, 220px"
          className="object-cover transition-transform duration-300 group-hover:scale-[1.04]" />
        {badge && (
          <span className={`absolute bottom-1.5 left-1.5 rounded-lg px-2 py-0.5 text-xs font-bold sm:bottom-2.5 sm:left-2.5 ${badge.cls}`}>{badge.text}</span>
        )}
      </span>
      <div className="flex flex-1 flex-col gap-0.5 p-2.5 sm:p-3.5">
        <h3 className="line-clamp-2 text-[13px] font-semibold leading-tight text-ink sm:text-[15px]">{game.name}</h3>
        <p className="mt-auto text-xs text-muted sm:text-[13px]">
          {EN ? "From" : "Desde"} <strong className="whitespace-nowrap font-bold text-ink">{formatPrice(from)}</strong>
        </p>
      </div>
    </Link>
  );
}
