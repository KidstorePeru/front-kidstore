// Título de cada página de juego: el de Google y el de la pestaña del navegador (60 caracteres como máximo; lo comprueba
// tests/google.test.mjs). La página principal lleva la moneda del juego; cada pestaña, su producto: así no compiten entre sí.
// Fortnite no está: sus páginas tienen los suyos (app/games/fortnite).
export const GAME_TITLES: Record<string, Record<string, string>> = {
  "free-fire": {
    diamantes: "Recargar diamantes Free Fire en Perú por ID | KidStore",
    pases: "Pase Booyah y tarjetas de Free Fire en Perú | KidStore",
  },
  "roblox": {
    usuario: "Comprar Robux en Perú con Yape y tu usuario | KidStore",
    cuenta: "Robux vía cuenta: recarga de 80 a 10.000 | KidStore",
    plus: "Roblox Plus en Perú: precio en soles | KidStore",
    grupo: "Robux por grupo en Perú, sin contraseña | KidStore",
    gamepass: "Robux por Gamepass en Perú | KidStore",
  },
  "mobile-legends": {
    diamantes: "Recargar diamantes Mobile Legends en Perú | KidStore",
    pases: "Pase Semanal de Mobile Legends en soles | KidStore",
  },
  "league-of-legends": { rp: "Comprar RP de LoL en Perú con Yape (LAN y LAS) | KidStore" },
  "wild-rift": {
    cores: "Recargar Wild Cores de Wild Rift en Perú | KidStore",
    bundles: "Bendición Celestial de Wild Rift en soles | KidStore",
  },
  "team-fight-tactics": { coins: "Comprar TFT Coins en Perú: Teamfight Tactics | KidStore" },
  "brawl-stars": {
    gemas: "Comprar gemas de Brawl Stars en Perú con Yape | KidStore",
    pases: "Brawl Pass y Brawl Pass Plus: precio en soles | KidStore",
  },
  "genshin-impact": {
    cristales: "Recarga Genshin Impact en Perú: Cristales Génesis",
    crononucleos: "Crononúcleos de Genshin Impact en Perú | KidStore",
    bendicion: "Bendición Lunar de Genshin Impact en Perú | KidStore",
  },
  "honkai-star-rail": {
    esquirla: "Recarga Honkai: Star Rail en Perú con Yape | KidStore",
    pases: "Pase de Suministros del Expreso de Honkai: Star Rail en Perú",
  },
  "zenless-zone-zero": {
    fotogramas: "Recarga Zenless Zone Zero en Perú: Fotogramas | KidStore",
    pases: "Membresía Inter-Knot de Zenless Zone Zero en Perú",
  },
  "wuthering-waves": {
    lunita: "Recarga Wuthering Waves en Perú: Lunitas | KidStore",
    pases: "Suscripción Lunita de Wuthering Waves en Perú | KidStore",
  },
  "honor-of-kings": { tokens: "Recarga Honor of Kings en Perú por ID | KidStore" },
  "blood-strike": { oro: "Recarga Blood Strike en Perú: Oro por ID | KidStore" },
  "marvel-rivals": { lattices: "Recarga Marvel Rivals en Perú: Lattices por UID | KidStore" },
  "pokemon-go": {
    coins: "Comprar Pokémonedas de Pokémon GO en Perú | KidStore",
    pases: "Pase de GO Deluxe de Pokémon GO en Perú | KidStore",
    entradas: "Entradas de eventos de Pokémon GO en Perú | KidStore",
  },
  "stumble-guys": { gemas: "Recarga Gemas de Stumble Guys en Perú por ID | KidStore" },
  "discord": {
    nitro: "Comprar Discord Nitro en Perú con Yape | KidStore",
    mejoras: "Mejoras de servidor Discord x14 en Perú | KidStore",
  },
  "rocket-league": { creditos: "Comprar créditos de Rocket League en Perú | KidStore" },
  "tiktok": { monedas: "Comprar monedas de TikTok en Perú con Yape | KidStore" },
};

/** Lo que dice la pestaña del navegador: la opción elegida o, sin nada elegido, el título de la página. */
export const pageTitle = (game: { slug: string; name: string }, tab: string, product?: { name: string } | null) =>
  product ? `${product.name} — ${game.name} — KidStore` : GAME_TITLES[game.slug][tab];
