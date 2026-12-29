import type { Category, Game } from "@/types";
import { SOLO_USUARIO } from "@/data/roblox";
import type { StoreProduct } from "@/lib/storeProducts";

/** Más largo que esto no es una búsqueda. */
export const MAX_QUERY = 80;

/** Texto en minúsculas y sin tildes ("Pokémon" → "pokemon"). */
export const normalizeText = (s: string) =>
  s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();

// Cómo busca la gente cada moneda aunque no salga así en el nombre del producto.
const KEYWORDS: Record<string, string> = {
  "fortnite":           "pavos vbucks v-bucks tienda skins club pase",
  "roblox":             `robux robucks premium ${SOLO_USUARIO.map((p) => p.robux).join(" ")}`, // «600 robux» también lo encuentra
  "genshin-impact":     "cristales genesis primogemas protogemas crononucleos chronal nexus miliastra welkin bendicion",
  "honkai-star-rail":   "hsr jade esquirlas oniricas expreso",
  "zenless-zone-zero":  "zzz monocromo fotogramas",
  "wuthering-waves":    "lunita astrita",
  "marvel-rivals":      "lattice",
  "wild-rift":          "lol league of legends riot games wild cores",
  "pokemon-go":         "pokecoins pokemonedas",
  "honor-of-kings":     "hok tokens",
  "free-fire":          "ff freefire frifire garena diamantes pase booyah pass tarjeta membresia semanal mensual",
  "blood-strike":       "bloodstrike oro gold",
  "mobile-legends":     "ml mlbb bang diamantes pase semanal",
  "stumble-guys":       "stumble gemas",
  "team-fight-tactics": "tft riot games coins",
  "league-of-legends":  "lol leagueoflegends riot games points rp lan las",
  "brawl-stars":        "brawlstars bs supercell pase",
  "discord":            "nitro boost",
  "rocket-league":      "creditos credits",
  "tiktok":             "tik tok monedas coins live regalos",
};

/** Sin separador de miles: "10.000" y "10,000" se buscan igual que "10000". */
const plainNumbers = (s: string) => s.replace(/(\d)[.,](?=\d{3}(?!\d))/g, "$1");

const clean = (s: string) => plainNumbers(normalizeText(s));
const words = (query: string) => clean(query).split(/\s+/).filter(Boolean);

const gameText = new Map<string, string>();
function haystackOf(game: Game): string {
  let text = gameText.get(game.slug);
  if (text === undefined) {
    text = clean([game.name, game.slug.replace(/-/g, " "), KEYWORDS[game.slug] ?? "", ...game.products.flatMap((p) => [p.name, p.nameEN ?? ""])].join(" "));
    gameText.set(game.slug, text);
  }
  return text;
}

/** ¿El juego coincide con la búsqueda? Busca en el nombre, sus productos y palabras clave. */
export function gameMatches(game: Game, query: string): boolean {
  const haystack = haystackOf(game);
  return words(query).every((word) => haystack.includes(word));
}

/** ¿Está en el nombre del juego? («free fire» sí; «pase» solo está en sus productos). */
export const nameMatches = (game: Game, query: string) => {
  const name = clean(game.name);
  return words(query).every((word) => name.includes(word));
};

const productText = new WeakMap<StoreProduct, { own: string; set: Set<string> }>();
function textOf(p: StoreProduct) {
  let t = productText.get(p);
  if (!t) {
    const own = clean([p.name, p.nameEN, p.kind, p.kindEN].join(" "));
    const all = `${own} ${own.replace(/-/g, "")}`; // «vbucks» encuentra «V-Bucks»
    productText.set(p, (t = { own: all, set: new Set(all.split(/[^a-z0-9]+/)) }));
  }
  return t;
}

/**
 * Productos que coinciden: «pase booyah» o «600 robux» llevan directo a su página. Todas las palabras tienen que estar en el
 * producto o en su juego, y se quedan los que más se parecen (una cantidad exacta gana a «1000» cuando se busca «100»).
 */
export function searchProducts(products: StoreProduct[], query: string, games: Game[]): StoreProduct[] {
  const list = words(query);
  if (!list.length) return [];
  // Si solo se escribió el nombre del juego, basta con el juego.
  const byGame = new Map(games.filter((g) => !nameMatches(g, query)).map((g) => [g.slug, clean(`${g.name} ${KEYWORDS[g.slug] ?? ""}`)]));
  let best = 0;
  const found: { p: StoreProduct; score: number }[] = [];
  for (const p of products) {
    const game = byGame.get(p.game);
    if (game === undefined) continue;
    const t = textOf(p);
    let score = 0;
    const ok = list.every((w) => {
      if (t.set.has(w)) { score += 3; return true; }
      if (t.own.includes(w)) { score += /^\d+$/.test(w) ? 1 : 2; return true; }
      return game.includes(w);
    });
    if (!ok || score === 0) continue; // solo coincide el juego: ya sale el juego
    best = Math.max(best, score);
    found.push({ p, score });
  }
  return found.filter((f) => f.score === best).map((f) => f.p);
}

/** Una letra de más, de menos, cambiada o en otro orden; dos si la palabra tiene ocho o más. */
function almost(a: string, b: string): boolean {
  const max = b.length >= 8 ? 2 : 1;
  if (a[0] !== b[0] || Math.abs(a.length - b.length) > max) return false;
  const d = Array.from({ length: a.length + 1 }, (_, i) => Array.from({ length: b.length + 1 }, (_, j) => (i && j ? 0 : i + j)));
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) {
    d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
  }
  return d[a.length][b.length] <= max;
}

/** «fornite» → «fortnite», «pabos» → «pavos». Solo palabras de cinco letras o más; null si no hay nada parecido. */
function fixTypos(query: string, games: Game[]): string | null {
  const known = [...new Set(games.flatMap((g) => haystackOf(g).split(/[^a-z]+/)))].filter((w) => w.length >= 5);
  const fixed = words(query).map((w) => (w.length < 5 || known.some((k) => k.includes(w)) ? w : known.find((k) => almost(w, k)) ?? w)).join(" ");
  return fixed === words(query).join(" ") ? null : fixed;
}

/**
 * Juegos y productos para una búsqueda. Si no hay nada: sin la cantidad, que quizá no existe («100 diamantes»), y luego con
 * las faltas corregidas (`fixed` dice qué se buscó de verdad).
 */
export function searchStore(query: string, games: Game[], products: StoreProduct[]): { games: Game[]; products: StoreProduct[]; fixed?: string } {
  const run = (q: string) => {
    const at = (text: string) => ({ games: games.filter((g) => gameMatches(g, text)), products: searchProducts(products, text, games) });
    const found = at(q);
    if (found.games.length || found.products.length) return found;
    const noNumbers = words(q).filter((w) => !/^\d+$/.test(w)).join(" ");
    return noNumbers && noNumbers !== words(q).join(" ") ? at(noNumbers) : found;
  };
  const found = run(query);
  if (found.games.length || found.products.length) return found;
  const fixed = fixTypos(query, games);
  const again = fixed ? run(fixed) : found;
  return fixed && (again.games.length || again.products.length) ? { ...again, fixed } : found;
}

/** Categorías con algún juego a la vista (las vacías llevaban a «Próximamente»). */
export const visibleCategories = (categories: Category[], shownGames: Game[]) =>
  categories.filter((c) => shownGames.some((g) => g.category === c.slug));
