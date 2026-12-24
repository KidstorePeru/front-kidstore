"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowRight, Heart, Trash2, Undo2 } from "lucide-react";
import Navbar from "@/components/layout/Navbar";
import Footer from "@/components/layout/Footer";
import GamesGrid from "@/components/game/GamesGrid";
import { useWishlist, type WishlistItem } from "@/context/WishlistContext";
import { useVisibility } from "@/context/VisibilityContext";
import { usePreferences } from "@/context/PreferencesContext";
import { gameKey } from "@/config/visibility";
import { games } from "@/data";
import { useT } from "@/i18n";
import { SeasonSky } from "@/seasons/decor";
import WishCard from "./WishCard";

export default function WishlistPage() {
  const { items, removeItem, clearAll, restore, ready } = useWishlist();
  const { isVisible } = useVisibility();
  const EN = usePreferences().lang === "EN";
  const t = useT();
  const [undo, setUndo] = useState<WishlistItem[] | null>(null);

  const savedLabel = items.length === 0 ? t.wishlist.noSaved : `${items.length} ${items.length === 1 ? t.wishlist.savedItem : t.wishlist.savedItems}`;
  const popular = games.filter((g) => isVisible(gameKey(g.slug))).slice(0, 6);

  return (
    <>
      <Navbar />
      <main style={{ background: "var(--bg)", minHeight: "70vh" }}>
        <div className="mx-auto max-w-[1400px] px-4 py-7 lg:px-6 lg:py-10">
          <div className="season-band season-band--pad mb-6 flex flex-wrap items-end justify-between gap-x-4 gap-y-3">
            <SeasonSky variant="band" />
            <div>
              <h1 className="season-title text-[28px] font-bold leading-tight text-ink sm:text-[36px]">{t.wishlist.title}</h1>
              <p className="mt-1 min-h-6 text-[15px] text-muted" role="status">{ready ? savedLabel : ""}</p>
            </div>
            {items.length > 0 && (
              <button type="button" onClick={() => { setUndo(items); clearAll(); }} className="btn btn-ghost btn-sm min-h-11 border-line">
                <Trash2 size={16} aria-hidden /> {t.wishlist.clearList}
              </button>
            )}
          </div>

          {undo && items.length === 0 && (
            <div role="status" className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-primary-soft px-4 py-2.5">
              <p className="text-sm font-semibold text-ink">{EN ? "You cleared your wishlist." : "Vaciaste tu lista de deseos."}</p>
              <button type="button" onClick={() => { restore(undo); setUndo(null); }} className="btn btn-secondary btn-sm min-h-11"><Undo2 size={16} aria-hidden /> {EN ? "Undo" : "Deshacer"}</button>
            </div>
          )}

          {!ready ? (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4 xl:grid-cols-5" aria-hidden>
              {[0, 1, 2].map((n) => <div key={n} className="panel h-72 animate-pulse" />)}
            </div>
          ) : items.length === 0 ? (
            <>
              <div className="panel flex flex-col items-center px-6 py-12 text-center">
                <span className="flex h-16 w-16 items-center justify-center rounded-2xl bg-primary-soft text-primary"><Heart size={30} aria-hidden /></span>
                <p className="mt-4 text-lg font-bold text-ink">{t.wishlist.empty}</p>
                <p className="mt-1 max-w-sm text-[15px] leading-relaxed text-muted">
                  {EN ? "Tap the heart on any product to save it here and see its price of the day." : "Toca el corazón de cualquier producto para guardarlo aquí y ver su precio del día."}
                </p>
                <Link href="/games" className="btn btn-primary mt-5">{t.wishlist.goToShop} <ArrowRight size={17} aria-hidden /></Link>
              </div>
              <section aria-labelledby="popular-wish" className="season-section season-grid mt-10">
                <h2 id="popular-wish" className="section-title mb-4">{EN ? "Popular games" : "Juegos populares"}</h2>
                <GamesGrid games={popular} ask={false} />
              </section>
            </>
          ) : (
            <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4 xl:grid-cols-5">
              {items.map((item) => <WishCard key={item.slug} item={item} onRemove={() => removeItem(item.slug)} />)}
            </ul>
          )}
        </div>
      </main>
      <Footer />
    </>
  );
}
