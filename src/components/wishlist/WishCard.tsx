"use client";
import Image from "next/image";
import Link from "next/link";
import { ShoppingCart, X } from "lucide-react";
import { useCart } from "@/context/CartContext";
import { usePreferences } from "@/context/PreferencesContext";
import { useVisibility } from "@/context/VisibilityContext";
import type { WishlistItem } from "@/context/WishlistContext";
import { cartSlugForWish } from "@/lib/cartRefresh";
import { hiddenInStore } from "@/lib/cartVisibility";
import { discountOf, productHref } from "@/lib/storeProducts";
import { useT } from "@/i18n";

const REGION_EN: Record<string, string> = {
  "Turquía": "Turkey", "Ucrania": "Ukraine", "Global": "Global", "América": "America", "Latinoamérica": "Latin America", "LAN / LAS": "LAN / LAS", "Perú": "Peru",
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
  "Diamantes": "Diamonds", "Oro": "Gold", "Pase Semanal": "Weekly Pass", "Gemas": "Gems", "Monedas": "Coins", "Pases y tarjetas": "Passes & memberships",
};

/** Tarjeta de un deseo: la misma en /wishlist y en el perfil. */
export default function WishCard({ item, onRemove, as: Name = "h2" }: { item: WishlistItem; onRemove: () => void; as?: "h2" | "h3" }) {
  const { formatPrice, lang } = usePreferences();
  const inCart = useCart().isInCart(cartSlugForWish(item.slug));
  const gone = hiddenInStore(item, useVisibility().overrides); // el equipo lo dejó de vender por ahora
  const EN = lang === "EN";
  const t = useT();
  const off = discountOf(item);
  const label = EN ? (TABLABEL_EN[item.tabLabel] ?? item.tabLabel) : item.tabLabel;
  const region = EN ? (REGION_EN[item.region] ?? item.region) : item.region;
  // Cada producto pide sus datos (UID, plataforma, Epic ID, servidor…) en su página: desde aquí se va a ella en vez de
  // agregarlo incompleto al carrito.
  const href = gone ? `/games/${item.gameSlug}` : productHref({ game: item.gameSlug, slug: item.slug });

  return (
    <li className="game-card relative flex flex-col">
      <Link href={href} tabIndex={-1} aria-hidden className="stage relative block aspect-square overflow-hidden">
        <Image src={item.img} alt="" fill quality={90} sizes="(max-width: 639px) 46vw, (max-width: 1023px) 30vw, 260px" className={`object-contain p-4 ${gone ? "opacity-50" : ""}`} />
      </Link>
      <button type="button" onClick={onRemove} aria-label={EN ? `Remove ${item.name}` : `Quitar ${item.name}`}
        className="absolute right-1.5 top-1.5 flex h-11 w-11 items-center justify-center">
        <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-card text-muted shadow-soft transition-colors hover:text-danger"><X size={17} aria-hidden /></span>
      </button>
      <div className="relative flex flex-1 flex-col p-3 pt-4 sm:p-4 sm:pt-5">
        {off >= 5 && !gone && <span className="badge-oferta absolute -top-3 left-3 rounded-lg px-2 py-1 text-sm font-extrabold leading-none tabular-nums sm:left-4">−{off} %</span>}
        <p className="text-xs font-semibold text-muted">{[item.game, label].filter(Boolean).join(" · ")}</p>
        <Name className="mt-0.5 text-sm font-semibold leading-snug text-ink sm:text-[15px]"><Link href={href} className="hover:underline">{item.name}</Link></Name>
        {(item.format || region) && <p className="mt-1 text-xs text-subtle">{[item.format, region].filter(Boolean).join(" · ")}</p>}
        <p className="mt-auto flex flex-wrap items-baseline gap-x-2 pt-2.5">
          {gone ? <span className="text-sm font-semibold text-muted">{EN ? "Not available right now" : "No disponible por ahora"}</span> : <>
            <strong className="text-lg font-extrabold leading-tight text-ink sm:text-xl">{formatPrice(item.price, item.gameSlug === "tiktok")}</strong>
            {off > 0 && <s className="text-[13px] text-subtle">{formatPrice(item.priceOld, item.gameSlug === "tiktok")}</s>}
          </>}
        </p>
        <Link href={href} className={`btn mt-3 min-h-11 px-3 text-sm ${gone ? "btn-secondary" : inCart ? "btn-soft" : "btn-primary"}`}>
          {gone ? (EN ? "See the game" : "Ver el juego") : inCart ? <><ShoppingCart size={16} aria-hidden /> {t.product.inCart}</> : t.product.buyNow}
        </Link>
      </div>
    </li>
  );
}
