"use client";
// Los mismos deseos que /wishlist, con sus mismas reglas (descuento, «En tu carrito», ir a la página del producto a comprar).
import Image from "next/image";
import Link from "next/link";
import { ShoppingCart, X } from "lucide-react";
import { useCart } from "@/context/CartContext";
import { useWishlist } from "@/context/WishlistContext";
import { usePreferences } from "@/context/PreferencesContext";
import { useT } from "@/i18n";
import { cartSlugForWish } from "@/lib/cartRefresh";
import { discountOf } from "@/lib/storeProducts";
import { Empty } from "./parts";

export default function WishlistTab({ EN }: { EN: boolean }) {
  const { items, removeItem, ready } = useWishlist();
  const { isInCart } = useCart();
  const { formatPrice } = usePreferences();
  const t = useT();
  if (!ready) return <div className="min-h-[320px]" />;
  if (items.length === 0) return (
    <Empty title={t.wishlist.empty}
      desc={EN ? "Tap the heart on any product to save it here and see its price of the day." : "Toca el corazón de cualquier producto para guardarlo aquí y ver su precio del día."}>
      <Link href="/games" className="btn btn-primary">{t.wishlist.goToShop}</Link>
    </Empty>
  );
  return (
    <>
      <p role="status" className="mb-4 text-[15px] text-muted">
        {items.length} {items.length === 1 ? t.wishlist.savedItem : t.wishlist.savedItems}
      </p>
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 lg:gap-4">
        {items.map((it) => {
          const off = discountOf(it), href = `/games/${it.gameSlug}/${it.slug}`, inCart = isInCart(cartSlugForWish(it.slug));
          return (
            <li key={it.slug} className="panel relative flex flex-col overflow-hidden">
              <Link href={href} tabIndex={-1} aria-hidden className="stage relative block aspect-square">
                <Image src={it.img} alt="" fill sizes="(max-width: 640px) 45vw, 260px" className="object-contain p-4" />
                {off >= 5 && <span className="badge-oferta absolute left-2 top-2 rounded-lg px-2 py-1 text-sm font-extrabold leading-none tabular-nums">−{off} %</span>}
              </Link>
              <button type="button" onClick={() => removeItem(it.slug)} aria-label={EN ? `Remove ${it.name}` : `Quitar ${it.name}`}
                className="absolute right-1 top-1 flex h-11 w-11 items-center justify-center">
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-card text-muted shadow-soft transition-colors hover:text-danger"><X size={17} aria-hidden /></span>
              </button>
              <div className="flex flex-1 flex-col p-3 sm:p-4">
                {it.game && <p className="text-xs font-semibold text-muted">{it.game}</p>}
                <h3 className="mt-0.5 text-sm font-semibold leading-snug text-ink"><Link href={href} className="hover:underline">{it.name}</Link></h3>
                <p className="mt-auto flex flex-wrap items-baseline gap-x-2 pt-2.5">
                  <strong className="text-lg font-extrabold leading-tight tabular-nums text-ink">{formatPrice(it.price)}</strong>
                  {off > 0 && <s className="text-[13px] tabular-nums text-subtle">{formatPrice(it.priceOld)}</s>}
                </p>
                <Link href={href} className={`btn mt-3 min-h-11 px-3 text-sm ${inCart ? "btn-soft" : "btn-primary"}`}>
                  {inCart ? <><ShoppingCart size={16} aria-hidden /> {t.product.inCart}</> : t.product.buyNow}
                </Link>
              </div>
            </li>
          );
        })}
      </ul>
      <p className="mt-4 text-[13px] text-subtle">{EN ? "Saved on this device." : "Se guarda en este aparato."}</p>
    </>
  );
}
