"use client";
// Lista de juegos (portada, /games y categorías): misma cuadrícula, mismos filtros y una tarjeta final que cierra la fila.
import { useEffect, useRef, type CSSProperties, type ReactNode } from "react";
import Link from "next/link";
import { MessageCircle } from "lucide-react";
import type { Category, Game } from "@/types";
import GameCard from "@/components/ui/GameCard";
import CategoryIcon from "@/components/ui/CategoryIcon";
import { usePreferences } from "@/context/PreferencesContext";
import { useVisibility } from "@/context/VisibilityContext";
import { whatsappLink } from "@/config/site";
import { SUB_TABS } from "@/lib/gameLinks";
import { groupPath } from "@/lib/seo";
import { productShown, storeProducts } from "@/lib/storeProducts";

/** Forma de una pastilla de filtro (botón o enlace). */
export const chipClass = (on: boolean) =>
  `inline-flex min-h-10 flex-shrink-0 items-center gap-2 whitespace-nowrap rounded-full border px-4 text-[13px] font-semibold transition-colors ${
    on ? "border-primary bg-primary text-on-primary" : "border-line bg-card text-muted hover:border-primary hover:text-ink"}`;

/** Fila de filtros: se desliza en el celular (la elegida siempre queda a la vista) y se reparte en computadora. */
export function ChipRow({ label, className = "", children }: { label: string; className?: string; children: ReactNode }) {
  const row = useRef<HTMLDivElement>(null);
  const shown = useRef<Element | null>(null);
  useEffect(() => {
    const box = row.current, on = box?.querySelector<HTMLElement>('[aria-pressed="true"],[aria-current]');
    if (!box || !on || on === shown.current) return;
    const first = !shown.current;
    shown.current = on;
    box.scrollTo({ left: on.offsetLeft - (box.clientWidth - on.offsetWidth) / 2, behavior: first ? "auto" : "smooth" });
  });
  return (
    <div ref={row} role="group" aria-label={label}
      className={`relative -mx-4 flex gap-2 overflow-x-auto px-4 py-1 [scrollbar-width:none] lg:mx-0 lg:flex-wrap lg:px-0 [&::-webkit-scrollbar]:hidden ${className}`}>
      {children}
    </div>
  );
}

export function CategoryFilter({ cats, value, onPick, className = "" }: {
  cats: Category[]; value: string; onPick: (slug: string) => void; className?: string;
}) {
  const EN = usePreferences().lang === "EN";
  return (
    <ChipRow label={EN ? "Filter by category" : "Filtrar por categoría"} className={className}>
      <button type="button" aria-pressed={value === "all"} onClick={() => onPick("all")} className={chipClass(value === "all")}>
        {EN ? "All" : "Todos"}
      </button>
      {cats.map((c) => (
        <button key={c.slug} type="button" aria-pressed={value === c.slug} onClick={() => onPick(c.slug)} className={chipClass(value === c.slug)}>
          <CategoryIcon slug={c.slug} /> {EN ? c.nameEN : c.name}
        </button>
      ))}
    </ChipRow>
  );
}

/** Lo que falta para completar la última fila con `cols` columnas (una fila entera si no falta nada). */
const rest = (n: number, cols: number) => cols - (n % cols);

function AskTile({ n }: { n: number }) {
  const EN = usePreferences().lang === "EN";
  const span = { "--c3": rest(n, 3), "--c4": rest(n, 4), "--c5": rest(n, 5), "--c6": rest(n, 6) } as CSSProperties;
  return (
    <a href={whatsappLink(EN ? "Hi, I'm looking for a top-up for a game that isn't on the website: " : "Hola, busco una recarga para un juego que no veo en la web: ")}
      target="_blank" rel="noopener noreferrer" style={span}
      className="@container group flex rounded-2xl border border-dashed border-line-strong bg-card/40 transition-colors hover:border-primary hover:bg-card
        [grid-column:span_var(--c3)] md:[grid-column:span_var(--c4)] lg:[grid-column:span_var(--c5)] xl:[grid-column:span_var(--c6)]">
      <span className="flex w-full flex-col items-center justify-center gap-2 p-3 text-center @sm:flex-row @sm:gap-4 @sm:p-5 @sm:text-left">
        <span className="flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-xl bg-primary-soft text-primary"><MessageCircle size={21} aria-hidden /></span>
        <span className="min-w-0 @sm:flex-1">
          <span className="block text-[13px] font-bold leading-tight text-ink @sm:text-base">{EN ? "Can't find your game?" : "¿No ves tu juego?"}</span>
          <span className="mt-0.5 hidden text-sm text-muted @sm:block">
            {EN ? "Tell us which one and we'll check if we can get it for you." : "Dinos cuál es y vemos si te lo podemos conseguir."}
          </span>
        </span>
        <span className="text-[13px] font-bold text-primary group-hover:underline @sm:flex-shrink-0 @sm:rounded-xl @sm:bg-primary-soft @sm:px-4 @sm:py-3 @sm:text-sm">{EN ? "Message us" : "Escríbenos"}</span>
      </span>
    </a>
  );
}

/** Enlaces a las otras pestañas del juego, debajo de su tarjeta (solo las que tienen algo a la venta). */
function SubTabs({ game }: { game: Game }) {
  const EN = usePreferences().lang === "EN";
  const { isVisible } = useVisibility();
  const tabs = Object.entries(SUB_TABS[game.slug] ?? {}).filter(([id]) =>
    storeProducts().some((p) => p.game === game.slug && p.tab === id && productShown(p, isVisible)));
  if (!tabs.length) return null;
  return (
    <ul className="mt-1 px-1">
      {tabs.map(([id, text]) => (
        <li key={id}>
          <Link href={groupPath(game.slug, id)} prefetch={false} className="block py-1.5 text-xs leading-tight text-muted hover:text-ink hover:underline sm:text-[13px]">
            {EN ? text[1] : text[0]}
          </Link>
        </li>
      ))}
    </ul>
  );
}

export default function GamesGrid({ games, ask = true, eager = 0, tabs = false, className = "" }: {
  games: Game[]; ask?: boolean; eager?: number; /** Con los enlaces a sus pestañas debajo. */ tabs?: boolean; className?: string;
}) {
  return (
    // Con pestañas, cada juego ocupa dos filas (tarjeta y enlaces): así las tarjetas de una fila miden lo mismo.
    <div className={`grid grid-cols-3 ${tabs ? "gap-x-2.5 sm:gap-x-4" : "gap-2.5 sm:gap-4"} md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 ${className}`}>
      {games.map((game, i) => tabs
        ? <div key={game.id} className="row-span-2 grid grid-rows-subgrid content-start pb-2.5 sm:pb-4"><GameCard game={game} eager={i < eager} /><SubTabs game={game} /></div>
        : <GameCard key={game.id} game={game} eager={i < eager} />)}
      {ask && <AskTile n={games.length} />}
    </div>
  );
}
