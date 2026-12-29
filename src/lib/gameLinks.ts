// Enlaces entre juegos: «Otras recargas» al final de cada página y las pestañas de cada juego en /games. El texto dice qué
// se vende, para el cliente y para Google. Lo que el panel oculta no se enlaza.
type L2 = readonly [es: string, en: string];

/** Lo principal de cada juego, con el texto de su enlace. */
const MAIN: Record<string, { path?: string; text: L2 }> = {
  "fortnite": { path: "/games/fortnite/pavos", text: ["Pavos de Fortnite", "Fortnite V-Bucks"] },
  "roblox": { text: ["Robux para Roblox", "Robux for Roblox"] },
  "free-fire": { text: ["Diamantes de Free Fire", "Free Fire Diamonds"] },
  "blood-strike": { text: ["Oro de Blood Strike", "Blood Strike Gold"] },
  "mobile-legends": { text: ["Diamantes de Mobile Legends", "Mobile Legends Diamonds"] },
  "honor-of-kings": { text: ["Tokens de Honor of Kings", "Honor of Kings Tokens"] },
  "league-of-legends": { text: ["RP de League of Legends", "League of Legends RP"] },
  "wild-rift": { text: ["Wild Cores de Wild Rift", "Wild Rift Wild Cores"] },
  "team-fight-tactics": { text: ["TFT Coins de Teamfight Tactics", "Teamfight Tactics TFT Coins"] },
  "brawl-stars": { text: ["Gemas de Brawl Stars", "Brawl Stars Gems"] },
  "stumble-guys": { text: ["Gemas de Stumble Guys", "Stumble Guys Gems"] },
  "pokemon-go": { text: ["Pokémonedas de Pokémon GO", "Pokémon GO PokéCoins"] },
  "genshin-impact": { text: ["Cristales Génesis de Genshin Impact", "Genshin Impact Genesis Crystals"] },
  "honkai-star-rail": { text: ["Esquirlas Oníricas de Honkai: Star Rail", "Honkai: Star Rail Oneiric Shards"] },
  "zenless-zone-zero": { text: ["Fotogramas de Zenless Zone Zero", "Zenless Zone Zero Monochrome"] },
  "wuthering-waves": { text: ["Lunitas de Wuthering Waves", "Wuthering Waves Lunite"] },
  "marvel-rivals": { text: ["Lattices de Marvel Rivals", "Marvel Rivals Lattices"] },
  "discord": { text: ["Discord Nitro", "Discord Nitro"] },
  "rocket-league": { text: ["Créditos de Rocket League", "Rocket League Credits"] },
  "tiktok": { text: ["Monedas de TikTok", "TikTok Coins"] },
};

/** Juegos parecidos, del más al menos parecido. */
const SIMILAR: Record<string, string[]> = {
  "fortnite": ["roblox", "free-fire", "brawl-stars", "marvel-rivals", "league-of-legends", "blood-strike"],
  "roblox": ["fortnite", "brawl-stars", "stumble-guys", "free-fire", "pokemon-go", "discord"],
  "free-fire": ["blood-strike", "mobile-legends", "fortnite", "brawl-stars", "honor-of-kings", "stumble-guys"],
  "blood-strike": ["free-fire", "fortnite", "mobile-legends", "marvel-rivals", "honor-of-kings", "brawl-stars"],
  "mobile-legends": ["honor-of-kings", "wild-rift", "league-of-legends", "free-fire", "team-fight-tactics", "brawl-stars"],
  "honor-of-kings": ["mobile-legends", "wild-rift", "league-of-legends", "team-fight-tactics", "free-fire", "marvel-rivals"],
  "league-of-legends": ["wild-rift", "team-fight-tactics", "mobile-legends", "honor-of-kings", "marvel-rivals", "discord"],
  "wild-rift": ["league-of-legends", "team-fight-tactics", "mobile-legends", "honor-of-kings", "brawl-stars", "free-fire"],
  "team-fight-tactics": ["league-of-legends", "wild-rift", "honor-of-kings", "mobile-legends", "marvel-rivals", "discord"],
  "brawl-stars": ["stumble-guys", "free-fire", "roblox", "pokemon-go", "mobile-legends", "fortnite"],
  "stumble-guys": ["brawl-stars", "roblox", "pokemon-go", "free-fire", "fortnite", "blood-strike"],
  "pokemon-go": ["brawl-stars", "roblox", "genshin-impact", "stumble-guys", "zenless-zone-zero", "fortnite"],
  "genshin-impact": ["honkai-star-rail", "zenless-zone-zero", "wuthering-waves", "pokemon-go", "marvel-rivals", "honor-of-kings"],
  "honkai-star-rail": ["genshin-impact", "zenless-zone-zero", "wuthering-waves", "marvel-rivals", "team-fight-tactics", "honor-of-kings"],
  "zenless-zone-zero": ["genshin-impact", "honkai-star-rail", "wuthering-waves", "marvel-rivals", "pokemon-go", "league-of-legends"],
  "wuthering-waves": ["genshin-impact", "honkai-star-rail", "zenless-zone-zero", "marvel-rivals", "honor-of-kings", "pokemon-go"],
  "marvel-rivals": ["fortnite", "league-of-legends", "blood-strike", "honor-of-kings", "genshin-impact", "discord"],
  "discord": ["roblox", "fortnite", "league-of-legends", "marvel-rivals", "team-fight-tactics", "genshin-impact"],
  "rocket-league": ["fortnite", "marvel-rivals", "league-of-legends", "roblox", "team-fight-tactics", "discord"],
  "tiktok": ["roblox", "free-fire", "discord", "brawl-stars", "fortnite", "stumble-guys"],
};

export const similarTopUps = (game: string) =>
  (SIMILAR[game] ?? []).map((slug) => ({ slug, href: MAIN[slug].path ?? `/games/${slug}`, text: MAIN[slug].text }));

/** Texto corto de las pestañas que no son la principal (la tarjeta del juego ya lleva a ella). */
export const SUB_TABS: Record<string, Record<string, L2>> = {
  "fortnite": { pavos: ["Pavos", "V-Bucks"], paquetes: ["Paquetes", "Bundles"], pases: ["Pases y Club", "Passes & Crew"] },
  "roblox": {
    cuenta: ["Robux vía cuenta", "Robux via account"], plus: ["Roblox Plus", "Roblox Plus"],
    grupo: ["Robux por grupo", "Robux via group"], gamepass: ["Robux por Gamepass", "Robux via Gamepass"],
  },
  "free-fire": { pases: ["Pase Booyah y tarjetas", "Booyah Pass & memberships"] },
  "mobile-legends": { pases: ["Pase Semanal", "Weekly Pass"] },
  "wild-rift": { bundles: ["Paquetes", "Bundles"] },
  "brawl-stars": { pases: ["Brawl Pass", "Brawl Pass"] },
  "pokemon-go": { pases: ["Pase GO Deluxe", "GO Pass Deluxe"], entradas: ["Entradas", "Tickets"] },
  "genshin-impact": { crononucleos: ["Crononúcleos", "Chronal Nexus"], bendicion: ["Bendición Lunar", "Welkin Moon"] },
  "honkai-star-rail": { pases: ["Pase del Expreso", "Express Supply Pass"] },
  "zenless-zone-zero": { pases: ["Membresía Inter-Knot", "Inter-Knot Membership"] },
  "wuthering-waves": { pases: ["Suscripción Lunita", "Lunite Subscription"] },
  "discord": { mejoras: ["Mejoras (boosts)", "Server boosts"] },
};
