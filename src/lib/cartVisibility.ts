// ¿Un producto del carrito está oculto desde el panel (Visibilidad)? Un carrito guardado puede tener
// algo que después se ocultó (sin stock, por ejemplo): en la caja no se deja comprar.
import { CATALOG } from "@/config/catalog";
import { gameKey, tabKey, productKey, isVisible, type VisibilityOverrides } from "@/config/visibility";
import { baseSlug } from "@/lib/paymentProof";

// slug del producto → juego y pestaña donde se vende (según el árbol del panel).
const WHERE = new Map<string, { game: string; tab: string }>();
for (const g of CATALOG) for (const p of g.products) if (!WHERE.has(p.slug)) WHERE.set(p.slug, { game: g.slug, tab: p.tab });

export function hiddenInStore(item: { slug: string; tabLabel: string }, overrides: VisibilityOverrides): boolean {
  const off = (key: string) => !isVisible(key, overrides);
  // Regalos de la tienda diaria de Fortnite.
  if (item.tabLabel === "Tienda") return off(gameKey("fortnite")) || off(tabKey("fortnite", "tienda"));
  // "-ua" (región Ucrania) y "-cuenta" / "-uid" (método de Wuthering Waves) son el mismo producto.
  const base = baseSlug(item.slug);
  const slug = WHERE.has(base) ? base : base.replace(/-(cuenta|uid)$/, "");
  const w = WHERE.get(slug);
  if (!w) return false;
  return off(gameKey(w.game)) || off(tabKey(w.game, w.tab)) || off(productKey(w.game, slug));
}
