// Qué es de verdad un producto de un pedido: su nombre, imagen y precio salen del CATÁLOGO según el código, no de lo que
// mandó el navegador del comprador (los pedidos entran por una API pública y ese nombre se puede cambiar).
import type { CartItem } from "@/context/CartContext";
import { ALL_BLOOD_STRIKE_PRODUCTS } from "@/data/bloodstrike";
import { ALL_DISCORD_PRODUCTS } from "@/data/discord";
import { ALL_FORTNITE_PRODUCTS, PEN_PER_100_VBUCKS } from "@/data/fortnite";
import { ALL_FREE_FIRE_PRODUCTS } from "@/data/freefire";
import { ALL_GENSHIN_PRODUCTS } from "@/data/genshinimpact";
import { ALL_HSR_PRODUCTS } from "@/data/honkaistarrail";
import { ALL_HOK_PRODUCTS } from "@/data/honorofkings";
import { ALL_MARVEL_RIVALS_PRODUCTS } from "@/data/marvelrivals";
import { ALL_MOBILE_LEGENDS_PRODUCTS } from "@/data/mobilelegends";
import { ALL_POKEMON_GO_PRODUCTS } from "@/data/pokemongo";
import { ROBLOX_CATALOG } from "@/data/roblox";
import { ALL_ROCKET_LEAGUE_PRODUCTS } from "@/data/rocketleague";
import { ALL_STUMBLE_GUYS_PRODUCTS } from "@/data/stumbleguys";
import { ALL_TFT_PRODUCTS } from "@/data/tft";
import { ALL_TIKTOK_PRODUCTS } from "@/data/tiktok";
import { ALL_LOL_PRODUCTS } from "@/data/leagueoflegends";
import { ALL_BRAWL_STARS_PRODUCTS } from "@/data/brawlstars";
import { ALL_WILDRIFT_PRODUCTS } from "@/data/wildrift";
import { ALL_WW_PRODUCTS } from "@/data/wutheringwaves";
import { ALL_ZZZ_PRODUCTS } from "@/data/zenlesszonezero";
import { currentOf } from "@/lib/cartRefresh";
import { baseSlug } from "@/lib/paymentProof";

export interface OrderLine { slug?: string; name: string; price?: number; quantity: number }

/** Un regalo de la tienda diaria de Fortnite, tal como está en la tienda (chat/shop.ts). */
export interface ShopGift { name: string; nameEN?: string; vbucks: number; img: string | null }
/** Tienda diaria por código de oferta (en minúsculas). `en`: ya trae también los nombres en inglés. */
export interface ShopIndex { gifts: Map<string, ShopGift>; en: boolean }

// Imagen y fecha de retiro de cada producto. Wuthering Waves va sin su "-cuenta" / "-uid".
const BASE = new Map<string, { img?: string; availableUntil?: number }>();
for (const list of [
  ALL_FORTNITE_PRODUCTS, ALL_DISCORD_PRODUCTS, ALL_GENSHIN_PRODUCTS, ALL_HSR_PRODUCTS, ALL_HOK_PRODUCTS, ALL_MARVEL_RIVALS_PRODUCTS,
  ALL_POKEMON_GO_PRODUCTS, ROBLOX_CATALOG, ALL_ROCKET_LEAGUE_PRODUCTS, ALL_TFT_PRODUCTS, ALL_LOL_PRODUCTS, ALL_BRAWL_STARS_PRODUCTS, ALL_WILDRIFT_PRODUCTS, ALL_ZZZ_PRODUCTS,
  ALL_FREE_FIRE_PRODUCTS, ALL_BLOOD_STRIKE_PRODUCTS, ALL_MOBILE_LEGENDS_PRODUCTS, ALL_STUMBLE_GUYS_PRODUCTS, ALL_TIKTOK_PRODUCTS, ALL_WW_PRODUCTS,
] as { slug: string; img?: string; availableUntil?: number }[][]) {
  for (const p of list) if (!BASE.has(p.slug)) BASE.set(p.slug, p);
}
const baseOf = (slug: string) => BASE.get(baseSlug(slug)) ?? BASE.get(slug.replace(/-(cuenta|uid)$/, ""));

/** Regalos de la tienda diaria de Fortnite (id "v2:/…" de fortnite-api.com): no están en el catálogo. Otro código con «/» es
 *  inventado: si pasara por regalo, se perdonaría su precio. */
export const isShopGift = (slug?: string) => !!slug && /^v2:\/[0-9a-f]+$/i.test(slug);
export const round2 = (n: number) => Math.round(n * 100) / 100;
/** Lo que cobra la web por un regalo de esos pavos (S/ 1.30 cada 100). */
export const giftPrice = (vbucks: number) => round2((vbucks / 100) * PEN_PER_100_VBUCKS);
/** …y al revés: a cuántos pavos equivale lo que se pagó. */
export const giftVbucks = (price: number) => Math.round((price / PEN_PER_100_VBUCKS) * 100);

// ── Texto escrito por el comprador ──
const HIDDEN = /[\u0000-\u0009\u000b-\u001f\u007f\u00ad\u034f\u061c\u17b4\u17b5\u180b-\u180e\u200b-\u200f\u2028-\u202e\u2060-\u2064\u2066-\u206f\ufeff\ufff9-\ufffb\u{e0000}-\u{e007f}]/gu;
/** Letras que se ven como un espacio en blanco: en un usuario pueden ser suyas, pero un texto hecho solo de ellas está vacío. */
const ONLY_BLANK = /^[\s\u115f\u1160\u2800\u3164\uffa0]*$/;
/** Quita letras invisibles y las que dan la vuelta al texto («12345\u202e9876» se leía al revés): lo que se ve es lo que se copia. */
export const cleanText = (s?: string | null) => { const t = String(s ?? "").replace(HIDDEN, "").trim(); return ONLY_BLANK.test(t) ? "" : t; };
/** ¿Trae letras que cambian el orden en que se lee? (nadie las escribe sin querer) */
export const hasReversedText = (s?: string | null) => /[\u202d\u202e\u2066-\u2069]/.test(String(s ?? ""));

// ── Comparar nombres ──
/** Palabras que no cambian el producto: pueden faltar o sobrar. */
const FILLER = new Set(["region", "global", "via", "cuenta", "account", "uid", "de", "del", "la", "el", "los", "the", "of", "en", "con", "x1"]);
/** Pueden FALTAR en lo que llegó (el código ya lo dice), pero si sobran sí cambian lo que se entrega. */
const MAY_MISS = new Set(["ucrania", "ukraine", "granel", "bulk"]);
const SAME_WORD: Record<string, string> = { pavos: "vbucks", vbuck: "vbucks", pokecoins: "pokemonedas", mes: "meses", month: "months" };
/** Nombres que esos productos tuvieron antes (carritos y pedidos de ese tiempo). */
const OLD_NAMES: Record<string, string[]> = {
  "club-turquia": ["Club de Fortnite Turquía", "Fortnite Crew Turkey"],
  "pase-iniciacion": ["Iniciación"],
  "pase-go-deluxe": ["Pase de GO Deluxe"],
};

function words(s: string): string[] {
  return cleanText(s).normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase()
    .replace(/(\d)[.,\u00a0](?=\d{3}(?!\d))/g, "$1") // 12.500 = 12,500 = 12500
    .replace(/v[\s-]?bucks/g, "vbucks")
    .split(/[^\p{L}\p{N}]+/u).filter(Boolean).map((w) => SAME_WORD[w] ?? w);
}

/** ¿Es el mismo producto con otra escritura? (mayúsculas, tildes, puntos de millar, «Vía Cuenta», región…) */
export function sameName(received: string, real: string): boolean {
  const a = words(received), b = words(real);
  if (!a.length) return false;
  if ((a.includes("uid") && b.includes("cuenta")) || (a.includes("cuenta") && b.includes("uid"))) return false;
  return a.every((w) => FILLER.has(w) || b.includes(w)) && b.every((w) => FILLER.has(w) || MAY_MISS.has(w) || a.includes(w));
}

// ── El producto real ──
export interface RealItem {
  /** Nombre que se muestra: el del catálogo (o la tienda) y, si no se conoce el código, el que llegó. */
  name: string;
  /** Nombre que mandó el cliente, solo si es otro producto de verdad. */
  received: string | null;
  /** La del catálogo o la tienda. null = no se sabe (un regalo que ya no está) · "" = código desconocido: la que mandó el
   *  cliente no se enseña, podría ser la de otro producto. */
  img: string | null;
  /** catalog: existe · retired: ya no se vende · gift: regalo de la tienda · unknown: ese código no existe. */
  kind: "catalog" | "retired" | "gift" | "unknown";
  /** Precio por unidad en soles según el catálogo o la tienda (null = no se puede saber). */
  price: number | null;
  /** Regalo encontrado en la tienda: sus pavos. */
  vbucks?: number;
}

const cartItem = (it: OrderLine, extra: Partial<CartItem> = {}): CartItem => ({
  slug: it.slug ?? "", name: it.name, img: "", price: it.price ?? 0, priceOld: it.price ?? 0,
  region: "", format: "", quantity: it.quantity, tabLabel: "", ...extra,
});

/** Club vía Xbox: el código no dice los meses. Se sacan del nombre que llegó y, si no cuadra con ninguno, del precio. */
export function clubXboxOption(it: OrderLine, at: number): { name: string; price: number; byName: boolean } | null {
  const seen = new Map<string, { name: string; price: number; byName: boolean }>();
  for (let months = 1; months <= 24; months++) {
    const es = currentOf(cartItem(it, { orderData: { months } }), false, at), en = currentOf(cartItem(it, { orderData: { months } }), true, at);
    if (!es || seen.has(es.name)) continue;
    seen.set(es.name, { name: es.name, price: es.price, byName: sameName(it.name, es.name) || (!!en && sameName(it.name, en.name)) });
  }
  const all = [...seen.values()];
  return all.find((o) => o.byName) ?? all.find((o) => Math.abs(o.price - (it.price ?? 0)) <= 0.05) ?? null;
}

/** Robux con solo el usuario que el equipo pasó a «Vía Cuenta» (después de pagar): conservan su nombre y su precio. */
export const movedSlug = (slug?: string) => { const n = slug?.match(/^cuenta-(\d+)-robux$/)?.[1]; return n ? `usuario-${n}-robux` : null; };

/**
 * El producto según su código. `at`: cuándo se hizo el pedido (hay ofertas y productos con fecha). `paid`: pago ya
 * confirmado. `shop`: la tienda del día, para los regalos (sin ella, un regalo se muestra con el nombre que llegó).
 */
export function realItem(it: OrderLine, { at = Date.now(), paid = false, shop }: { at?: number; paid?: boolean; shop?: ShopIndex | null } = {}): RealItem {
  const slug = it.slug ?? "", received = cleanText(it.name) || "(sin nombre)";
  const none: RealItem = { name: received, received: null, img: "", kind: "unknown", price: null };
  if (isShopGift(slug)) {
    const g = shop?.gifts.get(slug.toLowerCase());
    if (!g) return { ...none, img: null, kind: "gift" };
    const same = sameName(received, g.name) || (!!g.nameEN && sameName(received, g.nameEN));
    // Sin los nombres en inglés aún no se puede decir que sea otro (la compra pudo hacerse en inglés).
    return { name: g.name, received: same || !shop?.en ? null : received, img: g.img, kind: "gift", price: giftPrice(g.vbucks), vbucks: g.vbucks };
  }
  const base = slug ? baseOf(slug) : undefined;
  const retired = !!base?.availableUntil && at >= base.availableUntil;
  const when = retired ? base!.availableUntil! - 1 : at;
  const img = base?.img ?? (/^rl-bulk-/.test(slug) ? BASE.get("creditos-500")?.img ?? ALL_ROCKET_LEAGUE_PRODUCTS[0]?.img : undefined) ?? null;

  if (slug === "club-xbox") {
    const o = clubXboxOption(it, when);
    if (!o) return { ...none, name: "Club de Fortnite · Vía Xbox", received, img, kind: "catalog" };
    return { name: o.name, received: o.byName ? null : received, img, kind: "catalog", price: o.price };
  }
  const moved = paid ? movedSlug(slug) : null;
  const from = moved ? currentOf(cartItem({ ...it, slug: moved }), false, when) : null;
  const es = slug ? currentOf(cartItem(it), false, when) : null;
  if (!es) {
    if (!from || !moved) return none;
    // Una cantidad que por cuenta no se vende: solo pudo llegar aquí con «Pasar a Vía Cuenta».
    return { name: `${from.name} · Vía Cuenta`, received: sameName(received, from.name) ? null : received, img: baseOf(moved)?.img ?? null, kind: "catalog", price: from.price };
  }
  const en = currentOf(cartItem(it), true, when);
  const fine = [es.name, en?.name, ...(OLD_NAMES[slug] ?? [])].some((n) => !!n && sameName(received, n));
  if (!fine && from && sameName(received, from.name)) return { name: `${from.name} · Vía Cuenta`, received: null, img, kind: "catalog", price: es.price };
  return { name: es.name, received: fine ? null : received, img, kind: retired ? "retired" : "catalog", price: es.price };
}

/** Nombre que se muestra y se copia de un producto del pedido. */
export const itemName = (it: OrderLine, at?: string, paid = true, shop?: ShopIndex | null): string => {
  const t = at ? Date.parse(at) : NaN;
  return realItem(it, { at: Number.isNaN(t) ? undefined : t, paid, shop }).name;
};
