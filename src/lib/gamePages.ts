// Páginas de juego para Google: qué pestañas están a la venta y con qué descripción. Lo usan el sitemap, los metadatos y
// los datos estructurados, así nunca dicen cosas distintas. Los precios y cantidades salen de src/data, nunca a mano.
import { gameKey, isVisible, productKey, tabKey, type VisibilityOverrides } from "@/config/visibility";
import { CATALOG } from "@/config/catalog";
import { GAME_TITLES } from "@/lib/gameTitles";
import { amountText } from "@/lib/money";
import { GROUP_PAGES, groupPath, pageMetadata } from "@/lib/seo";
import { siteConfig } from "@/lib/siteConfig";
import { productShown, storeProducts, type StoreProduct } from "@/lib/storeProducts";

const inTab = (game: string, tab: string) => storeProducts().filter((p) => p.game === game && p.tab === tab);

/** Lo que se puede comprar ahora en una pestaña (nada, si el panel la oculta). */
export const onSale = (game: string, tab: string, overrides: VisibilityOverrides = {}) =>
  inTab(game, tab).filter((p) => productShown(p, (key) => isVisible(key, overrides)));

/** Todas las pestañas con página propia que tienen algo a la venta, en el orden del catálogo. */
export const tabPages = (overrides: VisibilityOverrides = {}) => CATALOG.flatMap((g) =>
  g.tabs.filter((t) => GROUP_PAGES[g.slug]?.[t.id] && onSale(g.slug, t.id, overrides).length)
    .map((t) => ({ game: g.slug, tab: t.id, path: GROUP_PAGES[g.slug][t.id] })));

const soles = (n: number) => `S/ ${amountText(n)}`;
const join = (list: string[]) => list.join(", ").replace(/, ([^,]+)$/, " y $1");

/** Lo que una descripción puede contar de su pestaña. */
class Sale {
  constructor(private list: StoreProduct[]) {}
  /** «desde S/ 3.30» */
  get from() { return `desde ${soles(Math.min(...this.list.map((p) => p.price)))}`; }
  /** «de 80 a 8.000»: la menor y la mayor cantidad, escritas como en sus nombres (sin lo que viene de extra tras un «+»). */
  get range() {
    const all = this.list.flatMap((p) => p.name.split(" + ")[0].match(/\d[\d.]*/g) ?? []).sort((a, b) => units(a) - units(b));
    return all.length > 1 ? `de ${all[0]} a ${all.at(-1)}` : `de ${all[0]}`;
  }
  has(slug: string) { return this.list.some((p) => p.slug === slug); }
  /** «Pase Booyah a S/ 11.00 y Tarjeta Semanal a S/ 8.00»: solo lo que está a la venta. */
  prices(names: Record<string, string>) {
    return join(this.list.filter((p) => names[p.slug]).map((p) => `${names[p.slug]} a ${soles(p.price)}`));
  }
  /** Nombres de lo que está a la venta. */
  names(names: Record<string, string>) { return join(this.list.filter((p) => names[p.slug]).map((p) => names[p.slug])); }
}
const units = (text: string) => Number(text.replace(/\./g, ""));

// Descripción de cada pestaña (155 caracteres como máximo; lo comprueba tests/google.test.mjs). «Con tu ID» y «sin
// contraseña» solo donde no entramos a la cuenta.
const DESCRIPTIONS: Record<string, Record<string, (s: Sale) => string>> = {
  "free-fire": {
    diamantes: (s) => `Diamantes de Free Fire ${s.from} con tu ID, sin contraseña. Para cuentas de Latinoamérica, en minutos. Paga con Yape, Plin o transferencia.`,
    pases: (s) => `${s.prices({ "ff-pase-booyah": "Pase Booyah", "ff-tarjeta-semanal": "Tarjeta Semanal", "ff-tarjeta-mensual": "Tarjeta Mensual" })} con tu ID, sin contraseña. Cuentas de Latinoamérica. Paga con Yape o Plin.`,
  },
  "roblox": {
    usuario: (s) => `${cap(s.range)} Robux en soles con solo tu usuario, sin contraseña. Para cuentas de 18+ con verificación en dos pasos. Paga con Yape, Plin o PayPal.`,
    cuenta: (s) => `Entramos a tu cuenta de Roblox y cargamos ${s.range} Robux. El acceso va cifrado y se borra al terminar. Paga con Yape, Plin o transferencia.`,
    plus: (s) => {
      const robux = s.names({ "roblox-plus-500": "500", "roblox-plus-1000": "1.000", "roblox-plus-2000": "2.000" }).replace(" y ", " o ");
      return `Roblox Plus por 1 mes ${s.from}${robux && `, solo o con ${robux} Robux`}. Lo activamos entrando a tu cuenta, con acceso cifrado. Paga con Yape o Plin.`;
    },
    grupo: (s) => `${s.prices({ "grupo-1000-robux": "1.000 Robux por grupo" })}, solo con tu usuario y sin contraseña. Requisito: llevar 14 días o más dentro del grupo. Paga con Yape, Plin o PayPal.`,
    gamepass: () => "Robux por Gamepass: creas un pase en Roblox, lo compramos y recibes tus Robux. Sin contraseña. Paga con Yape, Plin o transferencia.",
  },
  "mobile-legends": {
    diamantes: (s) => `Diamantes de Mobile Legends ${s.from} con tu ID y Zone ID, sin contraseña. Para cuentas de región Global. Paga con Yape, Plin o transferencia.`,
    pases: (s) => `${s.prices({ "ml-pase-semanal": "Pase Semanal de Mobile Legends" })} con tu ID y Zone ID: hasta 220 Diamantes en 7 días. Cuentas de región Global, nivel 5 o más. Paga con Yape.`,
  },
  "league-of-legends": {
    rp: (s) => `RP de League of Legends ${s.from}, solo para cuentas LAN y LAS. Entramos a tu cuenta con acceso cifrado. Paga con Yape, Plin o transferencia.`,
  },
  "wild-rift": {
    cores: (s) => `Wild Cores ${s.from} para cuentas de Latinoamérica, en 5–10 minutos. Los cargamos entrando a tu cuenta, con acceso cifrado. Paga con Yape o Plin.`,
    bundles: (s) => `${s.names({ "bendicion-celestial": "Bendición Celestial", "regalo-estelacornio": "Regalo de Estelacornio" })} de Wild Rift en soles, solo cuentas de Latinoamérica. Entrega en 5–10 minutos. Paga con Yape o Plin.`,
  },
  "team-fight-tactics": {
    coins: (s) => `TFT Coins de Teamfight Tactics ${s.from}, en cualquier región. Las cargamos entrando a tu cuenta, con acceso cifrado. Paga con Yape o Plin.`,
  },
  "brawl-stars": {
    gemas: (s) => `Gemas de Brawl Stars ${s.from}. Entramos con el correo de tu Supercell ID y un código, sin contraseña. Paga con Yape, Plin o transferencia.`,
    pases: (s) => `${s.prices({ "brawl-pass": "Brawl Pass", "brawl-pass-plus": "Brawl Pass Plus", "brawl-cup-pro-pass": "Pro Pass" })}. Entramos con el correo de tu Supercell ID y un código. Paga con Yape o Plin.`,
  },
  "genshin-impact": {
    cristales: () => "Compra Cristales Génesis en soles y paga con Yape o Plin. Servidores América, Europa, Asia y HK/MO/TW. La recarga se hace con acceso a tu cuenta.",
    crononucleos: () => "Crononúcleos para Miliastra Wonderland, en soles y con Yape o Plin. Se recargan con acceso a tu cuenta de HoYoverse. Para Protogemas, elige Cristales.",
    bendicion: () => "Compra la Bendición Lunar (Welkin) de Genshin Impact en soles y paga con Yape o Plin. Todos los servidores. Se activa con acceso a tu cuenta.",
  },
  "honkai-star-rail": {
    esquirla: (s) => `Esquirlas Oníricas de Honkai: Star Rail en soles, ${s.range}. Paga con Yape o Plin. Todos los servidores, con acceso a tu cuenta de HoYoverse.`,
    pases: () => "Compra el Pase de Suministros del Expreso en soles, con Yape o Plin. América, Europa, Asia y HK/MO/TW. Se activa con acceso a tu cuenta de HoYoverse.",
  },
  "zenless-zone-zero": {
    fotogramas: () => "Compra Fotogramas (Monochrome) de Zenless Zone Zero en soles, con Yape o Plin. Solo servidor América y con acceso a tu cuenta de HoYoverse.",
    pases: () => "Inter-Knot Membership de Zenless Zone Zero en soles. Paga con Yape o Plin. Solo servidor América y con acceso a tu cuenta de HoYoverse.",
  },
  "wuthering-waves": {
    lunita: () => "Compra Lunitas de Wuthering Waves en soles y paga con Yape o Plin. Elige recarga solo con tu UID, sin contraseña, o con acceso a tu cuenta.",
    pases: () => "Suscripción mensual de Wuthering Waves en soles. Paga con Yape o Plin y elige: solo con tu UID, sin contraseña, o con acceso a tu cuenta.",
  },
  "honor-of-kings": {
    tokens: (s) => `Compra Tokens (fichas) de Honor of Kings en soles, ${s.range}, solo con tu ID de jugador y sin contraseña. Paga con Yape, Plin o transferencia.`,
  },
  "blood-strike": {
    oro: (s) => `Oro de Blood Strike en soles, ${s.range} con el regalo incluido. Solo con tu ID de jugador, sin contraseña. Paga con Yape, Plin o transferencia.`,
  },
  "marvel-rivals": {
    lattices: (s) => `Compra Lattices (celosías) de Marvel Rivals en soles, ${s.range}. Solo con tu UID, sin contraseña y para cualquier región. Paga con Yape o Plin.`,
  },
  "pokemon-go": {
    coins: (s) => `Pokémonedas de Pokémon GO en soles, ${s.range}. Paga con Yape o Plin. Cuentas de cualquier región; la recarga se hace con acceso a tu cuenta.`,
    pases: (s) => `Compra ${s.names({ "pase-go-deluxe": "el Pase de GO Deluxe", "pase-go-deluxe-plus": "el de + 10 niveles", "pase-iniciacion": "el Paquete de iniciación" })} en soles. Paga con Yape o Plin. Se activa con acceso a tu cuenta.`,
    entradas: () => "Entradas de eventos de Pokémon GO en soles. Paga con Yape o Plin. Las activamos en tu cuenta, de cualquier región.",
  },
  "stumble-guys": {
    // Sin nombrar las Fichas: el juego ya no las tiene.
    gemas: (s) => `Gemas de Stumble Guys en soles, ${s.range}. Solo con tu ID de usuario, sin contraseña. Paga con Yape, Plin, transferencia o PayPal.`,
  },
  "discord": {
    nitro: (s) => {
      const trial = s.has("discord-nitro-boost-3-meses");
      const plans = s.names({ "discord-nitro-boost-mensual": "1 mes", "discord-nitro-boost-1-ano": "1 año" }).replace(" y ", " o ");
      return plans
        ? `Discord Nitro de ${plans} en soles${trial ? ", y prueba de 3 meses si nunca tuviste Nitro" : ""}. Paga con Yape o Plin. Entrega de 1 a 12 horas.`
        : `${s.prices({ "discord-nitro-boost-3-meses": "Prueba de Discord Nitro de 3 meses" })}, si tu cuenta nunca tuvo Nitro. Te enviamos el enlace para activarla, sin contraseña. Paga con Yape.`;
    },
    mejoras: () => "14 mejoras (boosts) para tu servidor de Discord por 1 o 3 meses, en soles. Sin contraseña: solo el enlace de invitación. Entrega de 1 a 12 horas.",
  },
  "rocket-league": {
    creditos: (s) => `Créditos de Rocket League en soles, ${s.range}, con Yape o Plin. Región Turquía: hacemos el cambio con acceso a tu cuenta de Epic Games.`,
  },
  "tiktok": {
    monedas: (s) => `Monedas de TikTok en soles, ${s.range}, ${s.from}. Sin contraseña: apruebas desde tu app de TikTok. Cuentas de Perú. Paga con Yape o Plin.`,
  },
};
const cap = (s: string) => s[0].toUpperCase() + s.slice(1);

/** Descripción de una pestaña con los precios de hoy. Sin nada a la venta (oculta), la de siempre: Google no la guarda. */
export function tabDescription(game: string, tab: string, overrides: VisibilityOverrides = {}): string {
  const sale = onSale(game, tab, overrides);
  return DESCRIPTIONS[game][tab](new Sale(sale.length ? sale : inTab(game, tab)));
}

/** Metadatos de una pestaña. Oculta en el panel o sin nada a la venta: Google no la guarda; al volver a mostrarla, sí. */
export async function tabMetadata(game: string, tab: string) {
  const overrides = await siteConfig();
  return pageMetadata({
    title: GAME_TITLES[game][tab], description: tabDescription(game, tab, overrides), path: groupPath(game, tab), game,
    noIndex: !onSale(game, tab, overrides).length,
  });
}

/**
 * Página de un producto (/games/<juego>/<slug>): muestra lo mismo que la página de su pestaña con el producto ya elegido,
 * así que su dirección canónica es la de la pestaña.
 */
export async function productMetadata(game: string, tab: string | undefined, title: string, description: string, slug?: string) {
  const overrides = await siteConfig();
  const hidden = !isVisible(gameKey(game), overrides) || (!!tab && !isVisible(tabKey(game, tab), overrides));
  // Producto oculto: los textos de su pestaña. Fortnite no está en GAME_TITLES: sus títulos no se tocan.
  const own = tab ? GAME_TITLES[game]?.[tab] : undefined;
  if (slug && tab && own && !isVisible(productKey(game, slug), overrides)) { title = own; description = tabDescription(game, tab, overrides); }
  return pageMetadata({ title, description, path: groupPath(game, tab), game, noIndex: hidden });
}
