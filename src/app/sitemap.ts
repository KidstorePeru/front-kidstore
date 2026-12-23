import type { MetadataRoute } from "next";
import { SITE_URL } from "@/config/site";
import { CATALOG } from "@/config/catalog";
import { gameKey, isVisible, productKey, tabKey, type VisibilityOverrides } from "@/config/visibility";
import { games } from "@/data";
import { categories } from "@/data/categories";
import { ALL_FORTNITE_PRODUCTS, isOnSale } from "@/data/fortnite";
import { GROUP_PAGES } from "@/lib/seo";

// Se rehace cada hora: así sigue lo que el admin oculta desde el panel y si ya hay reseñas.
export const revalidate = 3600;

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "";
const API_KEY = process.env.NEXT_PUBLIC_API_KEY ?? "";

/** JSON del backend; null si no hay backend o falla (entonces el sitemap sale como antes). */
async function backendJson<T>(path: string, headers: Record<string, string> = {}): Promise<T | null> {
  if (!API_URL) return null;
  try {
    const res = await fetch(`${API_URL}${path}`, {
      headers, signal: AbortSignal.timeout(8_000), next: { revalidate: 3600 },
    });
    return res.ok ? ((await res.json()) as T) : null;
  } catch {
    return null;
  }
}

/** Lo que el admin ocultó (misma fuente que VisibilityContext vía /api/site-config). */
async function siteConfig(): Promise<VisibilityOverrides> {
  const json = await backendJson<{ success?: boolean; config?: VisibilityOverrides }>(
    "/site-config", { "x-api-key": API_KEY });
  return json?.success && json.config && typeof json.config === "object" ? json.config : {};
}

/** ¿Hay reseñas publicadas? null si no se pudo saber (se deja /resenas). */
async function hasReviews(): Promise<boolean | null> {
  const json = await backendJson<{ success?: boolean; total?: number }>("/reviews?limit=1");
  return json?.success && typeof json.total === "number" ? json.total > 0 : null;
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [overrides, reviews] = await Promise.all([siteConfig(), hasReviews()]);
  const show = (key: string) => isVisible(key, overrides);
  const url = (path: string) => `${SITE_URL}${path}`;
  const now = Date.now();

  const pages: MetadataRoute.Sitemap = [
    { url: url("/"),      changeFrequency: "daily",  priority: 1 },
    { url: url("/games"), changeFrequency: "daily",  priority: 0.9 },
    ...(reviews === false ? [] : [{ url: url("/resenas"), changeFrequency: "daily" as const, priority: 0.7 }]),
  ];

  // Juegos visibles y la página de cada pestaña que tenga algo a la venta. Las páginas de producto
  // (/games/<juego>/<slug>) no van: su dirección canónica es la de su pestaña (lib/seo.ts).
  const seen = new Set<string>();
  for (const g of CATALOG) {
    if (!show(gameKey(g.slug))) continue;
    // Fortnite: /games/fortnite es la tienda diaria (cambia cada día).
    if (g.slug === "fortnite") {
      seen.add("/games/fortnite");
      pages.push({ url: url("/games/fortnite"), changeFrequency: "daily", priority: 0.9 });
    }
    for (const tab of g.tabs) {
      const path = GROUP_PAGES[g.slug]?.[tab.id];
      if (!path || seen.has(path) || !show(tabKey(g.slug, tab.id))) continue;
      const onSale = g.products.some((p) => p.tab === tab.id && show(productKey(g.slug, p.slug))
        && (g.slug !== "fortnite" || ALL_FORTNITE_PRODUCTS.some((f) => f.slug === p.slug && isOnSale(f, now))));
      if (!onSale) continue;
      seen.add(path);
      pages.push({
        url: url(path), changeFrequency: "weekly",
        priority: path === `/games/${g.slug}` ? 0.8 : 0.85,
      });
    }
  }

  pages.push(
    ...["/faq", "/contact", "/terms", "/privacy", "/refunds", "/libro-de-reclamaciones"].map((p) => ({
      url: url(p), changeFrequency: "monthly" as const, priority: 0.4,
    })),
    // Solo categorías con algún juego visible (si no, la página dice "Próximamente").
    ...categories
      .filter((c) => games.some((g) => g.category === c.slug && show(gameKey(g.slug))))
      .map((c) => ({ url: url(`/category/${c.slug}`), changeFrequency: "weekly" as const, priority: 0.6 })),
  );
  return pages;
}
