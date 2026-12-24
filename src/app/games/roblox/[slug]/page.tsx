import { notFound } from "next/navigation";
import GameBuyClient from "@/components/game/GameBuyClient";
import { ROBLOX_CATALOG } from "@/data/roblox";
import { isVisible, tabKey } from "@/config/visibility";
import { productMetadata } from "@/lib/seo";

interface Props {
  params: Promise<{ slug: string }>;
}

export const dynamicParams = false; // un producto que no existe es un 404 del servidor
export async function generateStaticParams() {
  return ROBLOX_CATALOG.map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({ params }: Props) {
  const { slug } = await params;
  const product = ROBLOX_CATALOG.find((p) => p.slug === slug);
  if (!product) notFound();
  // Misma página que su pestaña con el producto ya elegido: la canónica es la de la pestaña.
  return {
    ...productMetadata("roblox", product.tab, `${product.name} — Roblox — KidStore`, `Compra ${product.name} para Roblox en soles. Pago seguro.`),
    // Pestaña en pausa (Gamepass): Google no guarda sus productos.
    ...(product.tab && !isVisible(tabKey("roblox", product.tab)) ? { robots: { index: false, follow: true } } : {}),
  };
}

// Cada pestaña es una sola página; el producto del enlace llega ya elegido (su pestaña = product.tab).
export default async function RobloxProductPage({ params }: Props) {
  const { slug } = await params;
  const product = ROBLOX_CATALOG.find((p) => p.slug === slug);
  if (!product) notFound();
  return <GameBuyClient game="roblox" group={product.tab} slug={slug} />;
}
