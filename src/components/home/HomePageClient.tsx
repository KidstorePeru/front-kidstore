"use client";
// Portada (rediseño 24 dic 2026): buscar o tocar tu juego de inmediato → formas de pago → ofertas reales → todos los juegos
// → cómo comprar → reseñas reales → ayuda. Sirve igual para invitados y para quien inició sesión (saludo y sus pedidos).
import { useState } from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import Navbar from "@/components/layout/Navbar";
import Footer from "@/components/layout/Footer";
import HomeHero from "@/components/home/HomeHero";
import MyOrdersStrip from "@/components/home/MyOrdersStrip";
import OffersSection from "@/components/home/OffersSection";
import HowToBuy from "@/components/home/HowToBuy";
import HomeReviews from "@/components/home/HomeReviews";
import HelpBand from "@/components/home/HelpBand";
import GamesGrid, { CategoryFilter } from "@/components/game/GamesGrid";
import { LinkIcon } from "@/components/ui/LinkPending";
import PayLogos from "@/components/ui/PayLogos";
import { games, categories } from "@/data";
import { usePreferences } from "@/context/PreferencesContext";
import { useVisibility } from "@/context/VisibilityContext";
import { useAuth } from "@/context/AuthContext";
import { gameKey } from "@/config/visibility";
import { visibleCategories } from "@/lib/search";
import { useReviews, type ReviewsResponse } from "@/lib/reviews";

/** Contenido centrado de cada franja. */
export const WRAP = "mx-auto max-w-[1400px] px-4 lg:px-6";

export default function HomePageClient({ clock, reviews: fromServer }: { clock: number; reviews: ReviewsResponse | null }) {
  const EN = usePreferences().lang === "EN";
  const { isVisible } = useVisibility();
  const { user } = useAuth();
  const [cat, setCat] = useState("all");
  const fetched = useReviews({ limit: 3, skip: !!fromServer });
  const reviews = fromServer ?? (fetched || null);

  const visibleGames = games.filter((g) => isVisible(gameKey(g.slug)));
  const cats = visibleCategories(categories, visibleGames);
  const shown = cat === "all" ? visibleGames : visibleGames.filter((g) => g.category === cat);

  return (
    <>
      <Navbar />
      <main style={{ background: "var(--bg)" }}>
        <HomeHero EN={EN} user={user} games={visibleGames} stats={reviews?.stats ?? null} />

        <section aria-label={EN ? "Payment methods" : "Formas de pago"} className="border-b border-line bg-card">
          <div className={`${WRAP} flex items-center gap-4 py-3 lg:justify-center`}>
            <p className="hidden flex-shrink-0 text-sm font-semibold text-muted sm:block">{EN ? "Pay with" : "Paga con"}</p>
            <PayLogos scroll className="-mx-4 min-w-0 px-4 sm:mx-0 sm:px-0" />
          </div>
        </section>

        {user && <MyOrdersStrip EN={EN} />}

        <OffersSection clock={clock} />

        <div className={`${WRAP} py-10 lg:py-14`}>
          <section id="juegos" className="season-section season-grid scroll-mt-32" aria-labelledby="home-games">
            <div className="flex items-center justify-between gap-3">
              <h2 id="home-games" className="section-title">{EN ? "Choose your game" : "Elige tu juego"}</h2>
              <Link href="/games" className="inline-flex min-h-11 flex-shrink-0 items-center gap-1.5 text-sm font-bold text-primary hover:underline">
                {EN ? "See all" : "Ver todos"} <LinkIcon size={15}><ArrowRight size={15} aria-hidden /></LinkIcon>
              </Link>
            </div>
            <CategoryFilter cats={cats} value={cat} onPick={setCat} className="mb-5 mt-2" />
            <GamesGrid games={shown} eager={6} />
          </section>
        </div>

        <HowToBuy EN={EN} />

        {reviews && reviews.stats.count > 0 && <HomeReviews EN={EN} data={reviews} />}

        <HelpBand EN={EN} loggedIn={!!user} />
      </main>
      <Footer />
    </>
  );
}
