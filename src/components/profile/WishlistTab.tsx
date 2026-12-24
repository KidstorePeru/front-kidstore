"use client";
import Image from "next/image";
import Link from "next/link";
import { X } from "lucide-react";
import { useWishlist } from "@/context/WishlistContext";
import { usePreferences } from "@/context/PreferencesContext";
import { Empty } from "./parts";

export default function WishlistTab({ EN }: { EN: boolean }) {
  const { items, removeItem, ready } = useWishlist();
  const { formatPrice } = usePreferences();
  if (!ready) return <div className="min-h-[320px]" />;
  if (items.length === 0) return (
    <Empty title={EN ? "Your wishlist is empty" : "Tu lista de deseos está vacía"}
      desc={EN ? "Tap the heart on any product and it will be saved here, with its price always up to date." : "Toca el corazón de un producto y quedará guardado aquí, con su precio siempre al día."}>
      <Link href="/games" className="btn btn-primary">{EN ? "See games" : "Ver juegos"}</Link>
    </Empty>
  );
  return (
    <>
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 lg:gap-4">
        {items.map((it) => {
          const off = it.priceOld > it.price ? Math.round((1 - it.price / it.priceOld) * 100) : 0;
          return (
            <li key={it.slug} className="panel lift relative flex flex-col overflow-hidden">
              <Link href={`/games/${it.gameSlug}/${it.slug}`} className="flex flex-1 flex-col">
                <span className="stage relative block aspect-square">
                  <Image src={it.img} alt="" fill sizes="(max-width: 640px) 45vw, 260px" className="object-contain p-4" />
                  {off > 0 && <span className="badge-oferta absolute left-2 top-2 rounded-lg px-2 py-1 text-sm font-extrabold leading-none tabular-nums">−{off} %</span>}
                </span>
                <span className="flex flex-1 flex-col p-3 sm:p-4">
                  {it.game && <span className="text-xs text-subtle">{it.game}</span>}
                  <span className="mt-0.5 line-clamp-2 text-sm font-semibold leading-snug text-ink">{it.name}</span>
                  <span className="mt-auto flex flex-wrap items-baseline gap-x-2 pt-2.5">
                    <span className="text-base font-bold tabular-nums text-ink">{formatPrice(it.price)}</span>
                    {off > 0 && <s className="text-[13px] tabular-nums text-subtle">{formatPrice(it.priceOld)}</s>}
                  </span>
                </span>
              </Link>
              <button type="button" onClick={() => removeItem(it.slug)} aria-label={EN ? `Remove ${it.name} from your wishlist` : `Quitar ${it.name} de tus deseos`} title={EN ? "Remove" : "Quitar"}
                className="absolute right-1 top-1 flex h-11 w-11 items-center justify-center">
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-card text-ink shadow-soft"><X size={16} aria-hidden /></span>
              </button>
            </li>
          );
        })}
      </ul>
      <p className="mt-4 text-[13px] text-subtle">{EN ? "Saved on this device." : "Se guarda en este aparato."}</p>
    </>
  );
}
