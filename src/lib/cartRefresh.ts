// Carrito siempre al día (dic 2026): el carrito vive en el navegador del cliente, así que al abrir la web,
// al añadir algo y al cambiar de idioma cada producto toma el PRECIO y el NOMBRE vigentes del catálogo
// (src/data). Si un producto ya no se vende (se quitó o venció su fecha), sale del carrito.
// Los objetos de la tienda diaria de Fortnite se recalculan con la tarifa actual por cada 100 pavos.
//
// Cada forma de producto del carrito tiene aquí su regla (mismo slug, nombre y precio que pone su página).
// Al crear una página con un carrito distinto, añadir su regla: lo que no se reconoce se quita del carrito.
import type { CartItem } from "@/context/CartContext";
import type { WishlistItem } from "@/context/WishlistContext";
import { ALL_FORTNITE_PRODUCTS, PEN_PER_100_VBUCKS, isOnSale, productAt, type FortniteOffer } from "@/data/fortnite";
import { ALL_DISCORD_PRODUCTS } from "@/data/discord";
import { ALL_GENSHIN_PRODUCTS } from "@/data/genshinimpact";
import { ALL_HSR_PRODUCTS } from "@/data/honkaistarrail";
import { ALL_HOK_PRODUCTS } from "@/data/honorofkings";
import { ALL_FREE_FIRE_PRODUCTS } from "@/data/freefire";
import { ALL_BLOOD_STRIKE_PRODUCTS } from "@/data/bloodstrike";
import { ALL_MOBILE_LEGENDS_PRODUCTS } from "@/data/mobilelegends";
import { ALL_STUMBLE_GUYS_PRODUCTS } from "@/data/stumbleguys";
import { ALL_TIKTOK_PRODUCTS } from "@/data/tiktok";
import { ALL_MARVEL_RIVALS_PRODUCTS } from "@/data/marvelrivals";
import { ALL_POKEMON_GO_PRODUCTS } from "@/data/pokemongo";
import { ROBLOX_CATALOG } from "@/data/roblox";
import { ALL_ROCKET_LEAGUE_PRODUCTS, BULK_PRICES } from "@/data/rocketleague";
import { ALL_TFT_PRODUCTS } from "@/data/tft";
import { ALL_LOL_PRODUCTS } from "@/data/leagueoflegends";
import { ALL_BRAWL_STARS_PRODUCTS } from "@/data/brawlstars";
import { ALL_WILDRIFT_PRODUCTS } from "@/data/wildrift";
import { ALL_WW_PRODUCTS } from "@/data/wutheringwaves";
import { ALL_ZZZ_PRODUCTS } from "@/data/zenlesszonezero";
import { realNow } from "@/lib/clock";
import { baseSlug, isUkraineItem } from "@/lib/paymentProof";

interface Named {
  slug: string; name?: string; nameEN?: string; amount?: string; amountEN?: string;
  img?: string; price?: number; priceUA?: number; priceOld?: number; availableUntil?: number; offer?: FortniteOffer;
}
type Current = Pick<CartItem, "name" | "price" | "priceOld">;

const round2 = (n: number) => Math.round(n * 100) / 100;

/** Nombre del producto como lo muestran sus páginas. */
const nameOf = (p: Named, EN: boolean) =>
  (EN ? (p.nameEN || p.name) ?? (p.amountEN || p.amount) : p.name ?? p.amount) ?? "";

// Productos con precio propio, por slug (los de Wuthering Waves tienen precio por método: regla aparte).
const CATALOG = new Map<string, Named>();
for (const list of [
  ALL_FORTNITE_PRODUCTS, ALL_DISCORD_PRODUCTS, ALL_GENSHIN_PRODUCTS, ALL_HSR_PRODUCTS, ALL_HOK_PRODUCTS,
  ALL_MARVEL_RIVALS_PRODUCTS, ALL_POKEMON_GO_PRODUCTS, ROBLOX_CATALOG, ALL_ROCKET_LEAGUE_PRODUCTS,
  ALL_TFT_PRODUCTS, ALL_LOL_PRODUCTS, ALL_BRAWL_STARS_PRODUCTS, ALL_WILDRIFT_PRODUCTS, ALL_ZZZ_PRODUCTS,
  ALL_FREE_FIRE_PRODUCTS, ALL_BLOOD_STRIKE_PRODUCTS, ALL_MOBILE_LEGENDS_PRODUCTS, ALL_STUMBLE_GUYS_PRODUCTS,
  ALL_TIKTOK_PRODUCTS,
] as Named[][]) {
  for (const p of list) if (typeof p.price === "number" && !CATALOG.has(p.slug)) CATALOG.set(p.slug, p);
}

/** La foto vigente: la que se guardó puede ya no existir (se cambian de nombre al mejorarlas). */
const imgOf = (slug: string, saved: string) =>
  (CATALOG.get(baseSlug(slug)) ?? ALL_WW_PRODUCTS.find((p) => p.slug === slug.replace(/-(cuenta|uid)$/, "")))?.img || saved;

/** Slug con el que un producto de la lista de deseos entra al carrito. Wuthering Waves se vende
 *  por método ("-cuenta" / "-uid"): desde la lista entra "Vía Cuenta", el método por defecto de su página. */
export function cartSlugForWish(slug: string): string {
  return ALL_WW_PRODUCTS.some((p) => p.slug === slug) ? `${slug}-cuenta` : slug;
}

/** Lo que vale y cómo se llama hoy ese producto del carrito; null = ya no se vende. */
export function currentOf(item: CartItem, EN: boolean, now = realNow()): Current | null {
  const { slug } = item;

  // Tienda diaria de Fortnite: el precio sale de sus pavos (guardados en "format", p. ej. "1,500 V-Bucks").
  // Si el objeto ya salió de la tienda (rota a las 00:00 UTC), no se puede regalar: sale del carrito.
  if (item.tabLabel === "Tienda") {
    if (item.expiresAt && now >= item.expiresAt) return null;
    const vbucks = Number((item.format.match(/([\d.,]+)\s*V-Bucks/i)?.[1] ?? "").replace(/[.,]/g, ""));
    if (!vbucks) return { name: item.name, price: item.price, priceOld: item.priceOld };
    const price = round2((vbucks / 100) * PEN_PER_100_VBUCKS);
    // El precio tachado mantiene la misma proporción (su descuento en pavos no cambia).
    const priceOld = item.price > 0 ? round2(item.priceOld * (price / item.price)) : item.priceOld;
    return { name: item.name, price, priceOld: Math.max(priceOld, price) };
  }

  // Club de Fortnite (página "Pases y Club"): lleva cómo se activa en el nombre.
  if (slug === "club-turquia") {
    const p = CATALOG.get(slug);
    if (!p) return null;
    return { name: `${nameOf(p, EN)} · Global`, price: p.price!, priceOld: p.priceOld ?? p.price! };
  }
  // Club vía Xbox: el precio depende de los meses elegidos.
  if (slug === "club-xbox") {
    const p = CATALOG.get(slug) as (Named & { monthOptions?: { months: number; label: string; labelEN: string; price: number; priceOld: number }[] }) | undefined;
    const opts = p?.monthOptions ?? [];
    const opt = opts.find((m) => m.months === item.orderData?.months) ?? opts[0];
    if (!p || !opt) return null;
    return {
      name: `${nameOf(p, EN)} · ${EN ? "Via Xbox" : "Vía Xbox"} · ${EN ? opt.labelEN : opt.label}`,
      price: opt.price, priceOld: opt.priceOld,
    };
  }

  // Fortnite región Ucrania: "<slug>-ua", con el precio de esa región (si ya no lo tiene, sale del carrito).
  if (isUkraineItem(slug)) {
    const base = CATALOG.get(baseSlug(slug));
    if (!base || !isOnSale(base, now)) return null;
    const p = productAt(base, now);
    if (p.priceUA == null) return null;
    return { name: `${nameOf(p, EN)} · ${EN ? "Ukraine region" : "Región Ucrania"}`, price: p.priceUA, priceOld: p.priceOldUA ?? p.priceOld ?? p.priceUA };
  }

  // Wuthering Waves: "<slug>-cuenta" o "<slug>-uid", con precio distinto según el método.
  const ww = slug.match(/^(.+)-(cuenta|uid)$/);
  if (ww) {
    const p = ALL_WW_PRODUCTS.find((x) => x.slug === ww[1]);
    if (p) {
      const uid = ww[2] === "uid";
      return {
        name: `${EN ? p.nameEN || p.name : p.name} (${uid ? (EN ? "Via UID" : "Vía UID") : (EN ? "Via Account" : "Vía Cuenta")})`,
        price: uid ? p.priceUID : p.priceCuenta,
        priceOld: uid ? p.priceOldUID : p.priceOldCuenta,
      };
    }
  }

  // Rocket League por cantidad: "rl-bulk-<créditos>".
  const rl = slug.match(/^rl-bulk-(\d+)$/);
  if (rl) {
    const credits = Number(rl[1]);
    const row = BULK_PRICES.find((b) => b.credits === credits);
    if (!row) return null;
    return { name: EN ? `${credits} RL Credits (Bulk)` : `${credits} RL Créditos (Granel)`, price: row.price, priceOld: row.priceOld };
  }

  // Resto: el producto tal cual, con su slug (y su oferta, si está en marcha).
  const base = CATALOG.get(slug);
  if (!base || !isOnSale(base, now)) return null;
  const p = productAt(base, now);
  return { name: nameOf(p, EN), price: p.price!, priceOld: p.priceOld ?? p.price! };
}

/** Lista de deseos con los precios de hoy y sin lo que ya no se vende. El Club vía Xbox queda como se guardó
 *  (su precio depende de los meses, que la lista no guarda). */
export function refreshWishes(items: WishlistItem[], now = realNow()): WishlistItem[] {
  return items.flatMap((it) => {
    const img = imgOf(it.slug, it.img);
    if (it.slug === "club-xbox") return [{ ...it, img }];
    const cur = currentOf({ ...it, slug: cartSlugForWish(it.slug), quantity: 1 }, false, now);
    return cur ? [{ ...it, img, price: cur.price, priceOld: cur.priceOld }] : [];
  });
}

/** Producto que salió del carrito porque ya no se vende (terminó su oferta o rotó la tienda de Fortnite). */
export interface RemovedLine { slug: string; name: string }

/** El carrito se guarda en español (CartContext): en inglés, el nombre sale del catálogo si el producto sigue ahí. */
const goneName = (it: CartItem, EN: boolean) => { const p = EN && CATALOG.get(baseSlug(it.slug)); return p ? nameOf(p, true) : it.name; };

/** Carrito con precios y nombres vigentes, y aparte lo que se quitó porque ya no se vende (para avisarlo). */
export function refreshCartFull(items: CartItem[], EN: boolean, now = realNow()): { items: CartItem[]; removed: RemovedLine[] } {
  let changed = false;
  const out: CartItem[] = [];
  const removed: RemovedLine[] = [];
  for (const it of items) {
    const cur = currentOf(it, EN, now);
    // Sin precio (un regalo guardado a medias) tampoco se vende: el servidor rechazaría el pedido ya pagado.
    if (!cur || !(cur.price >= 0.01)) { changed = true; removed.push({ slug: it.slug, name: goneName(it, EN) }); continue; }
    const img = imgOf(it.slug, it.img);
    if (cur.name !== it.name || cur.price !== it.price || cur.priceOld !== it.priceOld || img !== it.img || it.promoEnd != null) {
      changed = true;
      out.push({ ...it, ...cur, img, promoEnd: undefined });
    } else out.push(it);
  }
  return { items: changed ? out : items, removed };
}

/** Carrito con precios y nombres vigentes; quita lo que ya no se vende. */
export const refreshCart = (items: CartItem[], EN: boolean, now = realNow()): CartItem[] => refreshCartFull(items, EN, now).items;

/** Solo imágenes que la web puede mostrar (de la propia web o de la tienda de Fortnite): con otra dirección, next/image
 *  hace fallar la página entera. */
const safeImg = (v: unknown) => typeof v === "string"
  && /^(\/(?![/\\])|https:\/\/fortnite-api\.com\/images\/|https:\/\/([a-z0-9-]+\.)+fortnite-api\.com\/)/i.test(v) ? v : "";

const DATA_TEXT = ["user", "gameName", "platform", "uid", "server", "link", "terms"] as const;

/** Lee un carrito guardado en el navegador aunque esté dañado o a medias: lo que no se entiende se descarta y el resto
 *  se conserva (antes, un solo dato roto podía dejar la página en blanco). */
export function cleanCart(raw: unknown): CartItem[] {
  if (!Array.isArray(raw)) return [];
  const text = (v: unknown) => (typeof v === "string" ? v : "");
  const time = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : undefined);
  return raw.flatMap((r): CartItem[] => {
    if (!r || typeof r !== "object") return [];
    const i = r as Record<string, unknown>;
    const slug = text(i.slug), name = text(i.name), price = Number(i.price);
    if (!slug || !name || !Number.isFinite(price) || price < 0) return [];
    const priceOld = Number(i.priceOld), quantity = Math.floor(Number(i.quantity));
    const od = i.orderData && typeof i.orderData === "object" ? i.orderData as Record<string, unknown> : null;
    const data: NonNullable<CartItem["orderData"]> = {};
    if (od) {
      for (const k of DATA_TEXT) if (typeof od[k] === "string" && od[k]) data[k] = (od[k] as string).slice(0, 300);
      if (typeof od.months === "number" && od.months > 0) data.months = od.months;
    }
    return [{
      slug, name, price, img: safeImg(i.img),
      priceOld: Number.isFinite(priceOld) ? priceOld : price,
      region: text(i.region), format: text(i.format), tabLabel: text(i.tabLabel),
      quantity: quantity >= 1 ? Math.min(quantity, 999) : 1,
      ...(time(i.promoEnd) != null ? { promoEnd: time(i.promoEnd) } : {}),
      ...(time(i.expiresAt) != null ? { expiresAt: time(i.expiresAt) } : {}),
      ...(od ? { orderData: data } : {}),
    }];
  });
}
