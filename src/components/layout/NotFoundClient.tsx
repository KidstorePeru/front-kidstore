"use client";

import Link from "next/link";
import { ArrowRight, MessageCircle } from "lucide-react";
import Navbar from "@/components/layout/Navbar";
import Footer from "@/components/layout/Footer";
import SearchBar from "@/components/ui/SearchBar";
import GamesGrid from "@/components/game/GamesGrid";
import { games } from "@/data";
import { gameKey } from "@/config/visibility";
import { whatsappLink } from "@/config/site";
import { usePreferences } from "@/context/PreferencesContext";
import { useVisibility } from "@/context/VisibilityContext";

// Contenido de la página 404 (app/not-found.tsx): rutas, productos o categorías que no existen.
export default function NotFoundClient() {
  const EN = usePreferences().lang === "EN";
  const { isVisible } = useVisibility();
  const popular = games.filter((g) => isVisible(gameKey(g.slug))).slice(0, 6);
  return (
    <>
      <Navbar />
      <main className="pb-16" style={{ background: "var(--bg)", minHeight: "70vh" }}>
        <div className="mx-auto max-w-[1400px] px-4 lg:px-6">
          <div className="flex flex-col items-center py-12 text-center lg:py-16">
            <p className="pill mb-4 bg-primary-soft text-primary">Error 404</p>
            <h1 className="text-balance text-[28px] font-bold leading-tight text-ink sm:text-[36px]">{EN ? "We couldn't find this page" : "No encontramos esta página"}</h1>
            <p className="mt-3 max-w-md text-[15px] leading-relaxed text-muted">
              {EN
                ? "The link may be wrong or the product is no longer available. Search for what you need or message us."
                : "Puede que el enlace esté mal o que el producto ya no esté disponible. Busca lo que necesitas o escríbenos."}
            </p>
            <div className="mt-6 flex w-full justify-center text-left"><SearchBar variant="hero" /></div>
            <div className="mt-5 flex flex-wrap justify-center gap-3">
              <Link href="/games" className="btn btn-secondary">{EN ? "See all games" : "Ver todos los juegos"} <ArrowRight size={17} aria-hidden /></Link>
              <a href={whatsappLink()} target="_blank" rel="noopener noreferrer" className="btn btn-secondary"><MessageCircle size={18} aria-hidden /> {EN ? "Message us" : "Escríbenos"}</a>
            </div>
          </div>
          <section aria-labelledby="popular-404">
            <h2 id="popular-404" className="section-title mb-4">{EN ? "Popular games" : "Juegos populares"}</h2>
            <GamesGrid games={popular} ask={false} />
          </section>
        </div>
      </main>
      <Footer />
    </>
  );
}
