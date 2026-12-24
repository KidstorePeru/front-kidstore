"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight, Heart, ShoppingCart, Trash2, Undo2, X } from "lucide-react";
import Navbar from "@/components/layout/Navbar";
import Footer from "@/components/layout/Footer";
import GamesGrid from "@/components/game/GamesGrid";
import { useWishlist, type WishlistItem } from "@/context/WishlistContext";
import { useCart } from "@/context/CartContext";
import { useVisibility } from "@/context/VisibilityContext";
import { usePreferences } from "@/context/PreferencesContext";
import { gameKey } from "@/config/visibility";
import { games } from "@/data";
import { cartSlugForWish } from "@/lib/cartRefresh";
import { discountOf } from "@/lib/storeProducts";
import { useT } from "@/i18n";
import { SeasonSky } from "@/seasons/decor";

const REGION_EN: Record<string, string> = {
  "Turquía": "Turkey", "Ucrania": "Ukraine", "Global": "Global", "América": "America", "Latinoamérica": "Latin America", "LAN / LAS": "LAN / LAS",
};
const TABLABEL_EN: Record<string, string> = {
  "Recarga de Pavos": "V-Bucks Recharge", "Paquetes": "Bundles", "Pases": "Passes",
  "Wild Cores": "Wild Cores", "PokéCoins": "PokéCoins", "Cristales de Génesis": "Genesis Crystals", "Crononúcleos": "Chronal Nexus",
  "Fotogramas": "Monochrome", "Esquirlas Oníricas": "Oneiric Shards", "Lunita": "Lunite",
  "Lattice": "Lattice", "Tokens": "Tokens", "TFT Coins": "TFT Coins",
  "Nitro": "Nitro", "Mejoras": "Boosts", "Vía Cuenta": "Via Account", "Vía Grupo": "Via Group",
  "Solo tu usuario": "Username only", "Vía Gamepass": "Via Gamepass",
  "Bendición Welkin": "Welkin Blessing",
  "Créditos": "Credits",
  "Diamantes": "Diamonds", "Oro": "Gold", "Pase Semanal": "Weekly Pass", "Gemas": "Gems", "Pases y tarjetas": "Passes & memberships",
};

function WishCard({ item, onRemove, inCart }: { item: WishlistItem; onRemove: () => void; inCart: boolean }) {
  const { formatPrice, lang } = usePreferences();
  const EN = lang === "EN";
  const t = useT();
  const off = discountOf(item);
  const label = EN ? (TABLABEL_EN[item.tabLabel] ?? item.tabLabel) : item.tabLabel;
  const region = EN ? (REGION_EN[item.region] ?? item.region) : item.region;
  // Cada producto pide sus datos (UID, plataforma, Epic ID, servidor…) en su página: desde aquí se va a ella en vez de
  // agregarlo incompleto al carrito.
  const href = `/games/${item.gameSlug}/${item.slug}`;

  return (
    <li className="game-card relative flex flex-col">
      <Link href={href} tabIndex={-1} aria-hidden className="stage relative block aspect-square overflow-hidden">
        <Image src={item.img} alt="" fill quality={90} sizes="(max-width: 639px) 46vw, (max-width: 1023px) 30vw, 260px" className="object-contain p-4" />
        {off >= 5 && <span className="badge-oferta absolute left-2 top-2 rounded-lg px-2 py-1 text-sm font-extrabold leading-none">−{off} %</span>}
      </Link>
      <button type="button" onClick={onRemove} aria-label={EN ? `Remove ${item.name}` : `Quitar ${item.name}`}
        className="absolute right-1.5 top-1.5 flex h-11 w-11 items-center justify-center">
        <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-card text-muted shadow-soft transition-colors hover:text-danger"><X size={17} aria-hidden /></span>
      </button>
      <div className="flex flex-1 flex-col p-3 sm:p-4">
        <p className="text-xs font-semibold text-muted">{[item.game, label].filter(Boolean).join(" · ")}</p>
        <h2 className="mt-0.5 text-sm font-semibold leading-snug text-ink sm:text-[15px]"><Link href={href} className="hover:underline">{item.name}</Link></h2>
        {(item.format || region) && <p className="mt-1 text-xs text-subtle">{[item.format, region].filter(Boolean).join(" · ")}</p>}
        <p className="mt-auto flex flex-wrap items-baseline gap-x-2 pt-2.5">
          <strong className="text-lg font-extrabold leading-tight text-ink sm:text-xl">{formatPrice(item.price)}</strong>
          {off > 0 && <s className="text-[13px] text-subtle">{formatPrice(item.priceOld)}</s>}
        </p>
        <Link href={href} className={`btn mt-3 min-h-11 px-3 text-sm ${inCart ? "btn-soft" : "btn-primary"}`}>
          {inCart ? <><ShoppingCart size={16} aria-hidden /> {t.product.inCart}</> : t.product.buyNow}
        </Link>
      </div>
    </li>
  );
}

export default function WishlistPage() {
  const { items, removeItem, clearAll, restore, ready } = useWishlist();
  const { isInCart } = useCart();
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
              {items.map((item) => (
                <WishCard key={item.slug} item={item} onRemove={() => removeItem(item.slug)} inCart={isInCart(cartSlugForWish(item.slug))} />
              ))}
            </ul>
          )}
        </div>
      </main>
      <Footer />
    </>
  );
}
