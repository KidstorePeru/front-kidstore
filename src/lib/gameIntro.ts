// Línea bajo el título de cada página de compra: que se paga en soles desde Perú y, si la gente busca el producto con otro
// nombre, también ese nombre (así lo encuentra y sabe que es lo mismo).
type L2 = readonly [string, string];

const ALSO: Record<string, L2> = {
  "genshin-impact/cristales": ["Cristales Génesis", "Genesis Crystals"],
  "genshin-impact/crononucleos": ["Crononúcleos (Chronal Nexus)", "Chronal Nexus"],
  "genshin-impact/bendicion": ["Bendición Lunar (Welkin)", "Welkin Moon blessing"],
  "zenless-zone-zero/fotogramas": ["Fotogramas (Monochrome)", "Monochrome"],
  "zenless-zone-zero/pases": ["Membresía Inter-Knot", "Inter-Knot Membership"],
  "wuthering-waves/lunita": ["Lunitas", "Lunite"],
  "wuthering-waves/pases": ["Suscripción Lunita", "Lunite Subscription"],
  "marvel-rivals/lattices": ["Lattices (celosías)", "Lattices"],
  "honor-of-kings/tokens": ["Tokens (fichas)", "Tokens"],
  "wild-rift/cores": ["Wild Cores (Núcleos Salvajes)", "Wild Cores"],
  "league-of-legends/rp": ["RP de LoL (Riot Points)", "LoL RP (Riot Points)"],
  "discord/mejoras": ["Mejoras (boosts)", "Server boosts"],
  "tiktok/monedas": ["Monedas de TikTok", "TikTok Coins"],
};

export function introLine(game: string, tab: string | undefined, EN: boolean): string {
  const also = ALSO[`${game}/${tab}`];
  if (EN) return also ? `${also[1]} in soles: pay from Peru with Yape, Plin or bank transfer.` : "Pay in soles from Peru with Yape, Plin or bank transfer.";
  return also ? `${also[0]} en soles: paga desde Perú con Yape, Plin o transferencia.` : "Paga en soles desde Perú con Yape, Plin o transferencia.";
}
