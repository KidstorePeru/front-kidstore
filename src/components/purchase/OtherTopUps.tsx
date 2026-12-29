"use client";
// «Otras recargas»: juegos parecidos, al final de cada página de juego.
import Image from "next/image";
import Link from "next/link";
import { coverCrop } from "@/components/ui/GameCard";
import { gameKey } from "@/config/visibility";
import { usePreferences } from "@/context/PreferencesContext";
import { useVisibility } from "@/context/VisibilityContext";
import { games } from "@/data";
import { similarTopUps } from "@/lib/gameLinks";

export default function OtherTopUps({ game, className = "" }: { game: string; className?: string }) {
  const EN = usePreferences().lang === "EN";
  const { isVisible } = useVisibility();
  const list = similarTopUps(game).filter((o) => isVisible(gameKey(o.slug)));
  if (!list.length) return null;
  return (
    <section aria-labelledby="other-top-ups" className={className}>
      <h2 id="other-top-ups" className="mb-3 text-lg font-semibold text-ink sm:text-xl">{EN ? "Other top-ups" : "Otras recargas"}</h2>
      <ul className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
        {list.map((o) => (
          <li key={o.slug}>
            <Link href={o.href} className="flex min-h-14 items-center gap-3 rounded-2xl bg-card p-2.5 pr-4 text-sm font-semibold leading-snug text-ink ring-1 ring-line transition-colors hover:bg-card-hover hover:ring-primary">
              <span className="relative block h-11 w-11 flex-shrink-0 overflow-hidden rounded-xl bg-sunken">
                <Image src={`/games/${o.slug}.jpg`} alt="" fill sizes="44px" className={`object-cover ${coverCrop(games.find((g) => g.slug === o.slug))}`} />
              </span>
              {EN ? o.text[1] : o.text[0]}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
