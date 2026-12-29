import type { Metadata } from "next";

// Metadatos de cada página: título, descripción, dirección canónica y Open Graph propios
// (la base https://www.kidstoreperu.com la pone `metadataBase` en el layout raíz).
// Si una página define su `openGraph`, Next reemplaza ENTERO el del layout raíz: por eso aquí se
// repiten el tipo, el idioma, el nombre del sitio y la imagen (app/opengraph-image.png).

// La portada (y las páginas sin título propio). Primero los juegos que esta web quiere mostrar en Google; Fortnite, después.
export const HOME_TITLE = "Recarga de juegos en Perú con Yape y Plin | KidStore";
export const HOME_DESCRIPTION =
  "Robux, Diamantes de Free Fire, RP de League of Legends y más juegos en soles. También pavos de Fortnite. Paga con Yape, Plin, transferencia o PayPal.";

const SHARE = { width: 1200, height: 630 };
const OG_IMAGE = { url: "/opengraph-image.png", ...SHARE, alt: "KidStore" };

export function pageMetadata({ title, description, path, game, noIndex = false }: {
  title: string;
  description: string;
  /** Ruta canónica, p. ej. "/faq" o "/games/fortnite/pavos". */
  path: string;
  /** Juego de la página: al compartir el enlace sale su imagen (public/og, scripts/gen-og-images.mjs). */
  game?: string;
  /** Páginas privadas o sin contenido propio para buscadores. */
  noIndex?: boolean;
}): Metadata {
  return {
    title,
    description,
    alternates: { canonical: path },
    openGraph: {
      type: "website", locale: "es_PE", siteName: "KidStore",
      title, description, url: path, images: [game ? { url: `/og/${game}.jpg`, ...SHARE, alt: title } : OG_IMAGE],
    },
    ...(noIndex ? { robots: { index: false, follow: true } } : {}),
  };
}

/**
 * Página de cada pestaña de compra (juego → pestaña → ruta). La primera pestaña de cada juego es
 * /games/<juego>; Fortnite tiene su tienda diaria ahí y pavos/paquetes/pases en páginas propias.
 * Los ids de pestaña son los de los datos (`tab`) y los de config/catalog.ts.
 */
export const GROUP_PAGES: Record<string, Record<string, string>> = {
  "fortnite":           { pavos: "/games/fortnite/pavos", paquetes: "/games/fortnite/paquetes", pases: "/games/fortnite/pases" },
  "wild-rift":          { cores: "/games/wild-rift", bundles: "/games/wild-rift/paquetes" },
  "marvel-rivals":      { lattices: "/games/marvel-rivals" },
  "pokemon-go":         { coins: "/games/pokemon-go", pases: "/games/pokemon-go/pases", entradas: "/games/pokemon-go/entradas" },
  "roblox":             { usuario: "/games/roblox", cuenta: "/games/roblox/cuenta", plus: "/games/roblox/plus", grupo: "/games/roblox/grupo", gamepass: "/games/roblox/gamepass" },
  "genshin-impact":     { cristales: "/games/genshin-impact", crononucleos: "/games/genshin-impact/crononucleos", bendicion: "/games/genshin-impact/bendicion" },
  "zenless-zone-zero":  { fotogramas: "/games/zenless-zone-zero", pases: "/games/zenless-zone-zero/pases" },
  "honkai-star-rail":   { esquirla: "/games/honkai-star-rail", pases: "/games/honkai-star-rail/pases" },
  "wuthering-waves":    { lunita: "/games/wuthering-waves", pases: "/games/wuthering-waves/pases" },
  "honor-of-kings":     { tokens: "/games/honor-of-kings" },
  "free-fire":          { diamantes: "/games/free-fire", pases: "/games/free-fire/pases" },
  "blood-strike":       { oro: "/games/blood-strike" },
  "mobile-legends":     { diamantes: "/games/mobile-legends", pases: "/games/mobile-legends/pases" },
  "stumble-guys":       { gemas: "/games/stumble-guys" },
  "team-fight-tactics": { coins: "/games/team-fight-tactics" },
  "league-of-legends":  { rp: "/games/league-of-legends" },
  "brawl-stars":        { gemas: "/games/brawl-stars", pases: "/games/brawl-stars/pases" },
  "discord":            { nitro: "/games/discord", mejoras: "/games/discord/mejoras" },
  "rocket-league":      { creditos: "/games/rocket-league" },
  "tiktok":             { monedas: "/games/tiktok" },
};

/** Ruta de la página de una pestaña (si no tiene página propia, la del juego). */
export const groupPath = (game: string, tab: string | undefined) =>
  (tab && GROUP_PAGES[game]?.[tab]) || `/games/${game}`;
