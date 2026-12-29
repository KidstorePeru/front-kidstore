"use client";
// /games — todos los juegos, con filtro por categoría (?cat=rpg) y búsqueda (?q=robux: también muestra los productos).
import { useCallback, useState } from "react";
import { useRouter } from "next/navigation";
import { MessageCircle, SearchX, X } from "lucide-react";
import Navbar from "@/components/layout/Navbar";
import Footer from "@/components/layout/Footer";
import UrlParams from "@/components/layout/UrlParams";
import GamesGrid, { CategoryFilter } from "@/components/game/GamesGrid";
import { DealCard } from "@/components/home/OffersSection";
import { games, categories } from "@/data";
import { usePreferences } from "@/context/PreferencesContext";
import { useVisibility } from "@/context/VisibilityContext";
import { useFortniteClock } from "@/hooks/useFortniteClock";
import { gameKey } from "@/config/visibility";
import { whatsappLink } from "@/config/site";
import { MAX_QUERY, searchStore, visibleCategories } from "@/lib/search";
import { productShown, storeProducts } from "@/lib/storeProducts";
import { SeasonSky } from "@/seasons/decor";

const MAX_PRODUCTS = 20;

export default function AllGamesClient() {
  const EN = usePreferences().lang === "EN";
  const { isVisible } = useVisibility();
  const clock = useFortniteClock();
  const router = useRouter();
  const [params, setParams] = useState("");
  const onParams = useCallback((q: string) => setParams(q), []);
  const search = new URLSearchParams(params);
  const query = (search.get("q") ?? "").trim().slice(0, MAX_QUERY);
  const visibleGames = games.filter((g) => isVisible(gameKey(g.slug)));
  const cats = visibleCategories(categories, visibleGames);
  const wanted = search.get("cat") || "all";
  const active = cats.some((c) => c.slug === wanted) ? wanted : "all"; // una categoría que ya no se ve: todos

  const setFilters = (cat: string, q: string) => {
    const next = new URLSearchParams();
    if (cat !== "all") next.set("cat", cat);
    if (q) next.set("q", q);
    const qs = next.toString();
    router.replace(qs ? `/games?${qs}` : "/games", { scroll: false });
  };

  const inCategory = visibleGames.filter((g) => active === "all" || g.category === active);
  const { games: found, products, fixed } = query
    ? searchStore(query, inCategory, storeProducts(clock).filter((p) => productShown(p, isVisible)))
    : { games: inCategory, products: [], fixed: undefined };
  const count = found.length;
  const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
  const gamesText = EN ? plural(count, "game", "games") : plural(count, "juego", "juegos");
  const topUpsText = EN ? plural(products.length, "top-up", "top-ups") : plural(products.length, "recarga", "recargas");

  return (
    <>
      <UrlParams onRead={onParams} />
      <Navbar />
      <main style={{ background: "var(--bg)", minHeight: "70vh" }}>
        <div className="mx-auto max-w-[1400px] px-4 py-7 lg:px-6 lg:py-10">
          <div className="season-band season-band--pad mb-5">
            <SeasonSky variant="band" />
            <h1 className="season-title text-[28px] font-bold leading-tight text-ink [overflow-wrap:anywhere] sm:text-[36px]">
              {query ? (EN ? `Results for “${fixed ?? query}”` : `Resultados de «${fixed ?? query}»`) : (EN ? "All games" : "Todos los juegos")}
            </h1>
            <p className="mt-1 min-h-6 text-[15px] text-muted" role="status">
              {query
                ? [products.length > 0 && topUpsText, count > 0 && gamesText].filter(Boolean).join(EN ? " and " : " y ")
                : `${gamesText} ${EN ? "available" : count === 1 ? "disponible" : "disponibles"}`}
            </p>
            {query && (
              <button type="button" onClick={() => setFilters(active, "")} className="btn btn-secondary btn-sm mt-3 min-h-11">
                {EN ? "Clear search" : "Quitar búsqueda"} <X size={16} aria-hidden />
              </button>
            )}
          </div>

          <CategoryFilter cats={cats} value={active} onPick={(slug) => setFilters(slug, query)} className="season-filter mb-6" />

          {count === 0 && products.length === 0 ? (
            <div className="panel flex flex-col items-center gap-2 px-6 py-14 text-center">
              <SearchX size={34} className="text-subtle" aria-hidden />
              <p className="text-lg font-bold text-ink">{EN ? "We couldn't find it" : "No lo encontramos"}</p>
              <p className="max-w-md text-[15px] text-muted">
                {EN ? "Try another word, like the game or currency name, or tell us what you need." : "Prueba con otra palabra, como el nombre del juego o de la moneda, o dinos qué necesitas."}
              </p>
              <div className="mt-3 flex flex-wrap justify-center gap-3">
                <a href={whatsappLink(EN ? `Hi, I'm looking for: ${query}` : `Hola, busco: ${query}`)} target="_blank" rel="noopener noreferrer" className="btn btn-primary">
                  <MessageCircle size={18} aria-hidden /> {EN ? "Message us" : "Escríbenos"}
                </a>
                <button type="button" onClick={() => setFilters("all", "")} className="btn btn-secondary">{EN ? "See all games" : "Ver todos los juegos"}</button>
              </div>
            </div>
          ) : (
            <>
              {products.length > 0 && (
                <section aria-labelledby="found-products" className="season-section season-grid mb-10">
                  <h2 id="found-products" className="section-title mb-4">{EN ? "Top-ups" : "Recargas"}</h2>
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6">
                    {products.slice(0, MAX_PRODUCTS).map((p) => <DealCard key={`${p.game}/${p.slug}`} p={p} />)}
                  </div>
                </section>
              )}
              {count > 0 && (
                <section aria-labelledby={query ? "found-games" : undefined} aria-label={query ? undefined : (EN ? "Games" : "Juegos")} className="season-section season-grid">
                  {query && <h2 id="found-games" className="section-title mb-4">{EN ? "Games" : "Juegos"}</h2>}
                  <GamesGrid games={found} eager={12} tabs />
                </section>
              )}
            </>
          )}
        </div>
      </main>
      <Footer />
    </>
  );
}
