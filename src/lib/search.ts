import type { Game } from "@/types";
import { SOLO_USUARIO } from "@/data/roblox";

/** Texto en minúsculas y sin tildes ("Pokémon" → "pokemon"). */
export const normalizeText = (s: string) =>
  s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();

// Cómo busca la gente cada moneda aunque no salga así en el nombre del producto.
const KEYWORDS: Record<string, string> = {
  "fortnite":           "pavos vbucks v-bucks tienda skins club pase",
  "roblox":             `robux premium ${SOLO_USUARIO.map((p) => p.robux).join(" ")}`, // «600 robux» también lo encuentra
  "genshin-impact":     "cristales genesis primogemas protogemas crononucleos chronal nexus miliastra welkin bendicion",
  "honkai-star-rail":   "hsr jade esquirlas oniricas expreso",
  "zenless-zone-zero":  "zzz monocromo fotogramas",
  "wuthering-waves":    "lunita astrita",
  "marvel-rivals":      "lattice",
  "wild-rift":          "lol league of legends wild cores",
  "pokemon-go":         "pokecoins pokemonedas entrada ticket area silvestre wild area",
  "honor-of-kings":     "hok tokens",
  "free-fire":          "ff freefire garena diamantes pase booyah pass tarjeta membresia semanal mensual",
  "blood-strike":       "bloodstrike oro gold",
  "mobile-legends":     "ml mlbb bang diamantes pase semanal",
  "stumble-guys":       "stumble gemas fichas",
  "team-fight-tactics": "tft coins",
  "discord":            "nitro boost",
  "rocket-league":      "creditos credits",
};

/** Sin separador de miles: "10.000" y "10,000" se buscan igual que "10000". */
const plainNumbers = (s: string) => s.replace(/(\d)[.,](?=\d{3}(?!\d))/g, "$1");

/** ¿El juego coincide con la búsqueda? Busca en el nombre, sus productos y palabras clave. */
export function gameMatches(game: Game, query: string): boolean {
  const q = plainNumbers(normalizeText(query));
  if (!q) return true;
  const haystack = plainNumbers(normalizeText(
    [game.name, game.slug.replace(/-/g, " "), KEYWORDS[game.slug] ?? "", ...game.products.flatMap((p) => [p.name, p.nameEN ?? ""])].join(" "),
  ));
  return q.split(/\s+/).every((word) => haystack.includes(word));
}
