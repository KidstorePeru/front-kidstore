"use client";
import Link from "next/link";
import { useWishlist } from "@/context/WishlistContext";
import { useT } from "@/i18n";
import WishCard from "@/components/wishlist/WishCard";
import { Empty } from "./parts";

export default function WishlistTab({ EN }: { EN: boolean }) {
  const { items, removeItem, ready } = useWishlist();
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
        {items.map((item) => <WishCard key={item.slug} item={item} onRemove={() => removeItem(item.slug)} as="h3" />)}
      </ul>
      <p className="mt-4 text-[13px] text-subtle">{EN ? "Saved on this device." : "Se guarda en este aparato."}</p>
    </>
  );
}
