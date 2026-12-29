import type { MetadataRoute } from "next";
import { SITE_URL } from "@/config/site";
import { gameKey, isVisible } from "@/config/visibility";
import { tabPages } from "@/lib/gamePages";
import { backendJson, siteConfig } from "@/lib/siteConfig";

// Se rehace cada hora: así sigue lo que el admin muestra u oculta desde el panel y si ya hay reseñas.
export const revalidate = 3600;

/** ¿Hay reseñas publicadas? null si no se pudo saber (se deja /resenas). */
async function hasReviews(): Promise<boolean | null> {
  const json = await backendJson<{ success?: boolean; total?: number }>("/reviews?limit=1");
  return json?.success && typeof json.total === "number" ? json.total > 0 : null;
}

// Solo direcciones: Google no usa «priority» ni «changefreq», y no hay una fecha real de cambio de cada página.
// Los juegos salen de la misma lista que usa la web (lib/gamePages.ts): cada pestaña con algo a la venta. Las páginas de
// producto (/games/<juego>/<slug>) no van: su dirección canónica es la de su pestaña.
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [overrides, reviews] = await Promise.all([siteConfig(), hasReviews()]);
  const paths = [
    "/", "/games",
    ...(reviews === false ? [] : ["/resenas"]),
    ...(isVisible(gameKey("fortnite"), overrides) ? ["/games/fortnite"] : []), // su tienda diaria no es una pestaña de compra
    ...tabPages(overrides).map((p) => p.path),
    "/faq", "/contact", "/terms", "/privacy", "/refunds", "/libro-de-reclamaciones",
  ];
  return paths.map((path) => ({ url: `${SITE_URL}${path}` }));
}
