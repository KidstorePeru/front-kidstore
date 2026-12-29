// Todos los productos de la tienda en una sola lista (juego, pestaña, precio de hoy e imagen): la usan el buscador y las
// ofertas de la portada. Salen de src/data; aquí no se escribe ningún precio.
import { ALL_FORTNITE_PRODUCTS, fortniteClock, isOnSale, productAt, urlSlug } from "@/data/fortnite";
import { ALL_WILDRIFT_PRODUCTS } from "@/data/wildrift";
import { ALL_MARVEL_RIVALS_PRODUCTS } from "@/data/marvelrivals";
import { ALL_POKEMON_GO_PRODUCTS } from "@/data/pokemongo";
import { ALL_ROBLOX_PRODUCTS, ROBLOX_CATALOG } from "@/data/roblox";
import { ALL_GENSHIN_PRODUCTS } from "@/data/genshinimpact";
import { ALL_ZZZ_PRODUCTS } from "@/data/zenlesszonezero";
import { ALL_HSR_PRODUCTS } from "@/data/honkaistarrail";
import { ALL_WW_PRODUCTS } from "@/data/wutheringwaves";
import { ALL_HOK_PRODUCTS } from "@/data/honorofkings";
import { ALL_FREE_FIRE_PRODUCTS } from "@/data/freefire";
import { ALL_BLOOD_STRIKE_PRODUCTS } from "@/data/bloodstrike";
import { ALL_MOBILE_LEGENDS_PRODUCTS } from "@/data/mobilelegends";
import { ALL_STUMBLE_GUYS_PRODUCTS } from "@/data/stumbleguys";
import { ALL_TFT_PRODUCTS } from "@/data/tft";
import { ALL_LOL_PRODUCTS } from "@/data/leagueoflegends";
import { ALL_BRAWL_STARS_PRODUCTS } from "@/data/brawlstars";
import { ALL_DISCORD_PRODUCTS } from "@/data/discord";
import { ALL_TIKTOK_PRODUCTS } from "@/data/tiktok";
import { ALL_ROCKET_LEAGUE_PRODUCTS } from "@/data/rocketleague";
import { gameKey, productKey, tabKey } from "@/config/visibility";
import type { Game } from "@/types";

export interface StoreProduct {
  game: string; slug: string; tab: string;
  name: string; nameEN: string;
  /** Pestaña o forma de entrega («Recarga de Pavos», «Vía Cuenta»). */
  kind: string; kindEN: string;
  img: string; price: number; priceOld: number; region: string; format: string;
  /** Fin de su oferta con fecha (ms). */
  offerEnd?: number;
  /** Prueba con requisitos (no cualquiera puede usarla): no se anuncia como rebaja. */
  trial?: boolean;
}

interface Raw {
  slug: string; name?: string; nameEN?: string; amount?: string; amountEN?: string; tab?: string;
  tabLabel?: string; tabLabelEN?: string; subtitle?: string; subtitleEN?: string; productType?: string; img: string;
  price?: number; priceOld?: number; priceCuenta?: number; priceOldCuenta?: number; priceUID?: number; priceOldUID?: number;
  offerEnd?: number; isTrialProduct?: boolean; region?: string; format?: string;
}

function toProduct(game: string, fallbackTab: string, p: Raw): StoreProduct {
  // Wuthering Waves tiene un precio por cada método: se muestra el menor, con su propio tachado.
  const byUid = p.price == null && p.priceUID != null && p.priceUID < (p.priceCuenta ?? Infinity);
  const price = p.price ?? (byUid ? p.priceUID : p.priceCuenta) ?? 0;
  const name = p.name ?? p.amount ?? p.slug;
  const club = p.productType?.startsWith("club-");
  return {
    game, slug: p.slug, tab: p.tab ?? fallbackTab, name, nameEN: p.nameEN ?? p.amountEN ?? name,
    kind: (club ? p.subtitle : p.tabLabel) ?? "", kindEN: (club ? p.subtitleEN : p.tabLabelEN ?? p.tabLabel) ?? "",
    img: p.img, price, priceOld: p.priceOld ?? (byUid ? p.priceOldUID : p.priceOldCuenta) ?? price,
    region: p.region ?? "", format: p.format ?? "",
    offerEnd: p.offerEnd, trial: p.isTrialProduct,
  };
}

// Las cantidades con tarjeta grande van primero: al buscar «robux» no salen 10, 20 y 30.
const ROBLOX = [...ALL_ROBLOX_PRODUCTS, ...ROBLOX_CATALOG.filter((p) => !ALL_ROBLOX_PRODUCTS.includes(p))];

const FIXED: StoreProduct[] = ([
  ["roblox", "usuario", ROBLOX], ["free-fire", "diamantes", ALL_FREE_FIRE_PRODUCTS],
  ["league-of-legends", "rp", ALL_LOL_PRODUCTS], ["brawl-stars", "gemas", ALL_BRAWL_STARS_PRODUCTS],
  ["genshin-impact", "cristales", ALL_GENSHIN_PRODUCTS], ["mobile-legends", "diamantes", ALL_MOBILE_LEGENDS_PRODUCTS],
  ["marvel-rivals", "lattices", ALL_MARVEL_RIVALS_PRODUCTS], ["wild-rift", "cores", ALL_WILDRIFT_PRODUCTS],
  ["pokemon-go", "coins", ALL_POKEMON_GO_PRODUCTS], ["zenless-zone-zero", "fotogramas", ALL_ZZZ_PRODUCTS],
  ["honkai-star-rail", "esquirla", ALL_HSR_PRODUCTS], ["wuthering-waves", "lunita", ALL_WW_PRODUCTS],
  ["honor-of-kings", "tokens", ALL_HOK_PRODUCTS], ["blood-strike", "oro", ALL_BLOOD_STRIKE_PRODUCTS],
  ["stumble-guys", "gemas", ALL_STUMBLE_GUYS_PRODUCTS], ["team-fight-tactics", "coins", ALL_TFT_PRODUCTS],
  ["discord", "nitro", ALL_DISCORD_PRODUCTS], ["rocket-league", "creditos", ALL_ROCKET_LEAGUE_PRODUCTS],
  ["tiktok", "monedas", ALL_TIKTOK_PRODUCTS],
] as [string, string, Raw[]][]).flatMap(([game, tab, list]) => list.map((p) => toProduct(game, tab, p)));

const cache = new Map<number, StoreProduct[]>();

/** Lo que se vende en el instante `clock` (useFortniteClock): solo Fortnite tiene productos y ofertas con fecha. */
export function storeProducts(clock: number = fortniteClock()): StoreProduct[] {
  let all = cache.get(clock);
  if (!all) {
    const fortnite = ALL_FORTNITE_PRODUCTS.filter((p) => isOnSale(p, clock)).map((p) => toProduct("fortnite", "pavos", productAt(p, clock)));
    cache.set(clock, (all = [...fortnite, ...FIXED]));
  }
  return all;
}

/** ¿Se puede comprar? (ni el juego, ni su pestaña, ni el producto están ocultos desde el panel). */
export const productShown = (p: StoreProduct, isVisible: (key: string) => boolean) =>
  isVisible(gameKey(p.game)) && isVisible(tabKey(p.game, p.tab)) && isVisible(productKey(p.game, p.slug));

/** Precio «desde» y mayor rebaja de un juego, sin lo que está oculto desde el panel (no se anuncia un precio que no se vende). */
export function gamePrices(game: Game, isVisible: (key: string) => boolean): { from: number; best: number } {
  const shown = game.products.filter((p) => (!p.tab || isVisible(tabKey(game.slug, p.tab))) && isVisible(productKey(game.slug, p.slug)));
  const list = shown.length ? shown : game.products;
  return { from: Math.min(...list.map((p) => p.price)), best: Math.max(0, ...list.map((p) => p.discount ?? 0)) };
}

export const productHref = (p: Pick<StoreProduct, "game" | "slug">) => `/games/${p.game}/${urlSlug(p.slug)}`;
/** Al revés: qué opción dice la dirección (null = ninguna de esa página). */
export const slugInPath = (items: readonly { slug: string }[], path: string) => {
  const last = path.split("/").pop();
  return items.find((i) => urlSlug(i.slug) === last)?.slug ?? null;
};

/** Descuento real en %, o 0. */
export const discountOf = (p: Pick<StoreProduct, "price" | "priceOld">) =>
  p.priceOld > p.price ? Math.round((1 - p.price / p.priceOld) * 100) : 0;

/**
 * Las mejores rebajas de verdad (≥ 5 %). Primero las que tienen fecha de fin; después, la mayor de cada pestaña, con dos
 * por juego como mucho para que haya variedad.
 */
export function bestDeals(products: StoreProduct[], limit = 10): StoreProduct[] {
  const order = (a: StoreProduct, b: StoreProduct) => discountOf(b) - discountOf(a) || a.price - b.price;
  const all = products.filter((p) => discountOf(p) >= 5 && !p.trial).sort(order);
  const out = all.filter((p) => p.offerEnd);
  const tabs = new Set<string>(), names = new Set<string>(), perGame = new Map<string, number>();
  for (const p of all) {
    if (p.offerEnd) continue;
    const tab = `${p.game}:${p.tab}`, name = `${p.game}:${p.name}`, n = perGame.get(p.game) ?? 0;
    if (tabs.has(tab) || names.has(name) || n >= 2) continue;
    tabs.add(tab); names.add(name); perGame.set(p.game, n + 1);
    out.push(p);
  }
  return out.slice(0, limit);
}
