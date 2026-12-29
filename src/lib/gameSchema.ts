// Datos para Google (JSON-LD) de cada página de juego: la ruta que se ve y lo que se vende, con los precios de src/data.
// Sin estrellas ni reseñas (son de la tienda, no de cada producto). Fortnite, la portada, /games y /category no llevan.
import { SITE_URL } from "@/config/site";
import type { VisibilityOverrides } from "@/config/visibility";
import { games } from "@/data";
import { ALL_WW_PRODUCTS } from "@/data/wutheringwaves";
import { onSale, tabDescription } from "@/lib/gamePages";
import { groupPath } from "@/lib/seo";
import { productHref, type StoreProduct } from "@/lib/storeProducts";

/**
 * Cada pestaña: cómo se llama en la ruta de la página y qué vende.
 *  - "cantidades": lo mismo en varias cantidades (un grupo con una variante por cantidad);
 *  - "uno": un solo pase o suscripción;
 *  - "varios": productos distintos. Google solo admite datos de producto en páginas de uno solo o de sus variantes, así
 *    que aquí va únicamente la ruta.
 */
type Kind = "cantidades" | "uno" | "varios";
export const TAB_SCHEMA: Record<string, Record<string, { section: string; kind: Kind }>> = {
  "wild-rift": { cores: { section: "Wild Cores", kind: "cantidades" }, bundles: { section: "Paquetes", kind: "varios" } },
  "marvel-rivals": { lattices: { section: "Lattices", kind: "cantidades" } },
  "pokemon-go": { coins: { section: "Pokémonedas", kind: "cantidades" }, pases: { section: "Pases", kind: "varios" }, entradas: { section: "Entradas", kind: "varios" } },
  "roblox": {
    usuario: { section: "Robux con tu usuario", kind: "cantidades" }, cuenta: { section: "Robux vía cuenta", kind: "cantidades" },
    plus: { section: "Roblox Plus", kind: "varios" }, grupo: { section: "Robux vía grupo", kind: "cantidades" },
    gamepass: { section: "Robux por Gamepass", kind: "cantidades" },
  },
  "genshin-impact": {
    cristales: { section: "Cristales de Génesis", kind: "cantidades" }, crononucleos: { section: "Crononúcleos", kind: "cantidades" },
    bendicion: { section: "Bendición Welkin", kind: "uno" },
  },
  "zenless-zone-zero": { fotogramas: { section: "Fotogramas", kind: "cantidades" }, pases: { section: "Inter-Knot Membership", kind: "uno" } },
  "honkai-star-rail": { esquirla: { section: "Esquirlas Oníricas", kind: "cantidades" }, pases: { section: "Pase del Expreso", kind: "uno" } },
  "wuthering-waves": { lunita: { section: "Lunita", kind: "cantidades" }, pases: { section: "Suscripción Mensual", kind: "uno" } },
  "honor-of-kings": { tokens: { section: "Tokens", kind: "cantidades" } },
  "free-fire": { diamantes: { section: "Diamantes", kind: "cantidades" }, pases: { section: "Pases y tarjetas", kind: "varios" } },
  "blood-strike": { oro: { section: "Oro", kind: "cantidades" } },
  "mobile-legends": { diamantes: { section: "Diamantes", kind: "cantidades" }, pases: { section: "Pase Semanal", kind: "uno" } },
  "stumble-guys": { gemas: { section: "Gemas", kind: "cantidades" } },
  "team-fight-tactics": { coins: { section: "TFT Coins", kind: "cantidades" } },
  "league-of-legends": { rp: { section: "RP", kind: "cantidades" } },
  "brawl-stars": { gemas: { section: "Gemas", kind: "cantidades" }, pases: { section: "Pases", kind: "varios" } },
  "discord": { nitro: { section: "Discord Nitro", kind: "varios" }, mejoras: { section: "Mejoras de servidor", kind: "varios" } },
  "rocket-league": { creditos: { section: "Créditos", kind: "cantidades" } },
  "tiktok": { monedas: { section: "Monedas", kind: "cantidades" } },
};

const url = (path: string) => encodeURI(`${SITE_URL}${path}`);
/** En Wuthering Waves, el precio que se ve al abrir la página (con acceso a la cuenta), no el de solo UID. */
const OPEN_PRICE: Record<string, number> = Object.fromEntries(ALL_WW_PRODUCTS.map((p) => [p.slug, p.priceCuenta]));

const product = (p: StoreProduct, gameName: string) => ({
  "@type": "Product",
  name: p.name.includes(gameName) ? p.name : `${p.name} de ${gameName}`,
  sku: p.slug,
  image: url(p.img),
  offers: {
    "@type": "Offer", url: url(productHref(p)), priceCurrency: "PEN",
    price: (OPEN_PRICE[p.slug] ?? p.price).toFixed(2), availability: "https://schema.org/InStock",
  },
});

/** Lo de una pestaña. Vacío si es de Fortnite o si ahora no se vende nada en ella. */
export function gameSchema(game: string, tab: string, overrides: VisibilityOverrides = {}): object[] {
  const info = TAB_SCHEMA[game]?.[tab];
  const sale = onSale(game, tab, overrides);
  if (!info || !sale.length) return [];
  const gameName = games.find((g) => g.slug === game)!.name;
  const path = groupPath(game, tab);
  const crumbs = {
    "@context": "https://schema.org", "@type": "BreadcrumbList",
    itemListElement: [["Inicio", "/"], [gameName, `/games/${game}`], [info.section, path]]
      .map(([name, item], i) => ({ "@type": "ListItem", position: i + 1, name, item: url(item) })),
  };
  if (info.kind === "varios") return [crumbs];
  const description = tabDescription(game, tab, overrides);
  if (info.kind === "uno") return [crumbs, { "@context": "https://schema.org", ...product(sale[0], gameName), description }];
  return [crumbs, {
    "@context": "https://schema.org", "@type": "ProductGroup",
    name: `${info.section} de ${gameName}`, description, url: url(path),
    productGroupID: `${game}-${tab}`, variesBy: ["https://schema.org/size"],
    hasVariant: sale.map((p) => ({ ...product(p, gameName), size: p.name })),
  }];
}
