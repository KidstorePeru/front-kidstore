"use client";

import Link from "next/link";
import { notFound } from "next/navigation";
import { use } from "react";
import Navbar from "@/components/layout/Navbar";
import Footer from "@/components/layout/Footer";
import CategoryIcon from "@/components/ui/CategoryIcon";
import GamesGrid, { ChipRow, chipClass } from "@/components/game/GamesGrid";
import { games } from "@/data";
import { categories } from "@/data/categories";
import { usePreferences } from "@/context/PreferencesContext";
import { useVisibility } from "@/context/VisibilityContext";
import { gameKey } from "@/config/visibility";
import { visibleCategories } from "@/lib/search";
import { useT } from "@/i18n";
import { SeasonSky } from "@/seasons/decor";

interface Props {
  params: Promise<{ slug: string }>;
}

export default function CategoryPage({ params }: Props) {
  const { slug } = use(params);
  const EN = usePreferences().lang === "EN";
  const t = useT();
  const { isVisible } = useVisibility();

  const cat = categories.find((c) => c.slug === slug);
  if (!cat) notFound();

  const visibleGames = games.filter((g) => isVisible(gameKey(g.slug)));
  const filtered = visibleGames.filter((g) => g.category === slug);
  const others = visibleGames.filter((g) => g.category !== slug);

  return (
    <>
      <Navbar />
      <main style={{ background: "var(--bg)", minHeight: "70vh" }}>
        <div className="mx-auto max-w-[1400px] px-4 py-7 lg:px-6 lg:py-10">
          <div className="season-band season-band--pad mb-5">
            <SeasonSky variant="band" />
            <div className="flex items-center gap-3.5">
              <span className="flex h-12 w-12 flex-shrink-0 items-center justify-center rounded-2xl bg-primary-soft text-primary"><CategoryIcon slug={cat.slug} size={24} /></span>
              <div>
                <h1 className="season-title text-[28px] font-bold leading-tight text-ink sm:text-[36px]">{EN ? cat.nameEN : cat.name}</h1>
                <p className="text-[15px] text-muted">{filtered.length} {filtered.length === 1 ? t.category.gameAvailable : t.category.gamesAvailable}</p>
              </div>
            </div>
          </div>

          <ChipRow label={EN ? "Categories" : "Categorías"} className="season-filter mb-6">
            <Link href="/games" className={chipClass(false)}>{EN ? "All" : "Todos"}</Link>
            {visibleCategories(categories, visibleGames).map((c) => (
              <Link key={c.slug} href={`/category/${c.slug}`} aria-current={c.slug === slug ? "page" : undefined} className={chipClass(c.slug === slug)}>
                <CategoryIcon slug={c.slug} /> {EN ? c.nameEN : c.name}
              </Link>
            ))}
          </ChipRow>

          {filtered.length === 0 ? (
            <div className="panel px-6 py-12 text-center">
              <p className="text-lg font-bold text-ink">{t.category.comingSoon}</p>
              <p className="mt-1 text-[15px] text-muted">{t.category.comingSoonDesc}</p>
            </div>
          ) : (
            <section aria-label={EN ? "Games" : "Juegos"} className="season-section season-grid">
              <GamesGrid games={filtered} eager={6} ask={filtered.length >= 4} />
            </section>
          )}

          {filtered.length < 4 && others.length > 0 && (
            <section aria-labelledby="other-games" className="season-section season-grid mt-10">
              <h2 id="other-games" className="section-title mb-4">{EN ? "Other games" : "Otros juegos"}</h2>
              <GamesGrid games={others} />
            </section>
          )}
        </div>
      </main>
      <Footer />
    </>
  );
}
