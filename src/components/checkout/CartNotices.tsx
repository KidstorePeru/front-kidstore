"use client";
// Avisos y estados del carrito que comparten el cajón y la página de compra.
import { useEffect, useState } from "react";
import Image from "next/image";
import { ArrowRight, PackageX, ShoppingBag, Undo2, X } from "lucide-react";
import Link from "next/link";
import { games } from "@/data";
import { gameKey } from "@/config/visibility";
import { type CartItem, lineKey, useCart } from "@/context/CartContext";
import { coverCrop } from "@/components/ui/GameCard";
import { usePreferences } from "@/context/PreferencesContext";
import { useVisibility } from "@/context/VisibilityContext";
import { useT } from "@/i18n";
import { hiddenInStore } from "@/lib/cartVisibility";
import { onClockChange, realNow } from "@/lib/clock";
import { tiktokCoins } from "@/lib/tiktok";
import { missingData } from "./itemDetails";
import { TIKTOK_TEXT, tiktokIssue } from "./tiktokCart";

const UNDO_MS = 8000;

/** Vaciar y eliminar con «Deshacer» durante unos segundos. */
export function useCartUndo() {
  const { items, removeItem, clearCart, restoreCart } = useCart();
  const { lang } = usePreferences();
  const EN = lang === "EN";
  const [undo, setUndo] = useState<{ text: string; items: CartItem[] } | null>(null);
  useEffect(() => {
    if (!undo) return;
    const id = setTimeout(() => setUndo(null), UNDO_MS);
    return () => clearTimeout(id);
  }, [undo]);
  return {
    remove: (item: CartItem) => {
      setUndo({ text: EN ? `${item.name} removed` : `Quitaste ${item.name}`, items });
      removeItem(lineKey(item));
    },
    clear: () => {
      setUndo({ text: EN ? "Cart emptied" : "Vaciaste el carrito", items });
      clearCart();
    },
    bar: (
      <div role="status">
        {undo && (
          <div data-theme="dark" className="flex items-center gap-3 rounded-xl border border-line-strong bg-card-hover py-1.5 pl-4 pr-1.5 text-sm text-ink shadow-float">
            <span className="min-w-0 flex-1 truncate">{undo.text}</span>
            <button type="button" className="btn btn-ghost min-h-10 px-3 text-sm text-primary"
              onClick={() => { restoreCart(undo.items); setUndo(null); }}>
              <Undo2 size={16} aria-hidden /> {EN ? "Undo" : "Deshacer"}
            </button>
          </div>
        )}
      </div>
    ),
  };
}

/** Por qué no se puede comprar hoy ese producto ("" = sí se puede): se ocultó desde el panel, ya salió de la tienda de
 *  Fortnite, le falta el dato para entregarlo o rompe las reglas de TikTok. Un regalo se marca en el momento en que vence. */
export function useLineProblem(): (item: CartItem) => string {
  const { items } = useCart();
  const { overrides } = useVisibility();
  const { lang } = usePreferences();
  const EN = lang === "EN";
  const [now, setNow] = useState(realNow);
  useEffect(() => {
    const tick = () => setNow(realNow());
    const id = setInterval(tick, 30_000), off = onClockChange(tick);
    document.addEventListener("visibilitychange", tick); // el celular pudo dormir los temporizadores
    return () => { clearInterval(id); off(); document.removeEventListener("visibilitychange", tick); };
  }, []);
  const nextEnd = Math.min(...items.map((i) => (i.expiresAt != null && i.expiresAt > now ? i.expiresAt : Infinity)));
  useEffect(() => {
    const wait = nextEnd - realNow();
    if (wait > 86_400_000) return;
    const id = setTimeout(() => setNow(realNow()), Math.max(0, wait) + 50);
    return () => clearTimeout(id);
  }, [nextEnd]);
  return (item) => {
    if (hiddenInStore(item, overrides) || (item.expiresAt != null && now >= item.expiresAt)) {
      return EN ? "Not available: remove it to continue" : "No disponible: quítalo para continuar";
    }
    const issue = tiktokCoins(item.slug) ? tiktokIssue(items) : null;
    if (issue) return TIKTOK_TEXT[issue].short[EN ? 1 : 0];
    const data = missingData(item, EN);
    return data && (EN ? `Missing ${data}: remove it and add it again` : `Falta ${data}: quítalo y agrégalo otra vez`);
  };
}

/** «X ya no está disponible y lo quitamos de tu carrito.» */
export function RemovedNotice({ className = "" }: { className?: string }) {
  const { removed, dismissRemoved } = useCart();
  const { lang } = usePreferences();
  const EN = lang === "EN";
  if (!removed.length) return null;
  const names = new Intl.ListFormat(EN ? "en" : "es").format(removed.map((r) => (EN ? `“${r.name}”` : `«${r.name}»`)));
  const one = removed.length === 1;
  return (
    <div role="status" className={`flex items-start gap-3 rounded-xl bg-warn-soft py-1.5 pl-4 pr-1.5 text-sm leading-relaxed text-ink ${className}`}>
      <PackageX size={18} className="mt-2.5 flex-shrink-0 text-warn" aria-hidden />
      <p className="min-w-0 flex-1 py-2">
        {EN ? `${names} ${one ? "is" : "are"} no longer available, so we took ${one ? "it" : "them"} out of your cart.`
            : `${names} ya no ${one ? "está disponible y lo quitamos" : "están disponibles y los quitamos"} de tu carrito.`}
      </p>
      <button type="button" onClick={dismissRemoved} aria-label={EN ? "Close notice" : "Cerrar aviso"}
        className="btn btn-ghost btn-icon"><X size={18} aria-hidden /></button>
    </div>
  );
}

/** Carrito vacío: a qué juegos ir. */
export function EmptyCart({ onGo, wide = false, heading: H = "p" }: {
  /** Navegar desde el cajón: recibe el clic y la dirección. */
  onGo?: (e: React.MouseEvent<HTMLAnchorElement>, href: string) => void;
  wide?: boolean;
  heading?: "p" | "h2";
}) {
  const { lang } = usePreferences();
  const { isVisible } = useVisibility();
  const t = useT();
  const EN = lang === "EN";
  const popular = games.filter((g) => isVisible(gameKey(g.slug))).sort((a, b) => Number(!!b.popular) - Number(!!a.popular)).slice(0, 6);
  return (
    <div className="flex flex-col items-center text-center">
      <span className="flex h-16 w-16 items-center justify-center rounded-2xl bg-primary-soft text-primary"><ShoppingBag size={30} aria-hidden /></span>
      <H className="mt-4 text-lg font-bold text-ink">{t.cart.empty}</H>
      <p className="mt-1 text-sm text-muted">{EN ? "Pick a game and add your top-up." : "Elige un juego y agrega tu recarga."}</p>
      <ul className={`mt-6 grid w-full gap-3 ${wide ? "grid-cols-3 sm:grid-cols-6" : "grid-cols-3"}`}>
        {popular.map((g) => (
          <li key={g.id}>
            <Link href={`/games/${g.slug}`} onClick={(e) => onGo?.(e, `/games/${g.slug}`)} className="group block text-ink">
              <span className="relative block aspect-[4/5] overflow-hidden rounded-xl border border-line">
                <Image src={g.image} alt="" fill sizes="160px" className={`object-cover transition-transform duration-300 group-hover:scale-105 ${coverCrop(g)}`} />
              </span>
              <span className="mt-1.5 block truncate text-[13px] font-semibold group-hover:text-primary">{g.name}</span>
            </Link>
          </li>
        ))}
      </ul>
      <Link href="/games" onClick={(e) => onGo?.(e, "/games")} className="btn btn-primary mt-6">
        {EN ? "See all games" : "Ver todos los juegos"} <ArrowRight size={18} aria-hidden />
      </Link>
    </div>
  );
}
