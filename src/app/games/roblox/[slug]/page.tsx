import { notFound } from "next/navigation";
import GameBuyClient from "@/components/game/GameBuyClient";
import { ALL_ROBLOX_PRODUCTS } from "@/data/roblox";
import { productMetadata } from "@/lib/seo";

interface Props {
  params: Promise<{ slug: string }>;
}

export async function generateStaticParams() {
  return ALL_ROBLOX_PRODUCTS.map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({ params }: Props) {
  const { slug } = await params;
  const product = ALL_ROBLOX_PRODUCTS.find((p) => p.slug === slug);
  if (!product) notFound();
  // Misma página que su pestaña con el producto ya elegido: la canónica es la de la pestaña.
  return productMetadata("roblox", product.tab, `${product.name} — Roblox — KidStore`, `Compra ${product.name} para Roblox al mejor precio. Pago seguro.`);
}

// Cada pestaña es una sola página; el producto del enlace llega ya elegido (su pestaña = product.tab).
export default async function RobloxProductPage({ params }: Props) {
  const { slug } = await params;
  const product = ALL_ROBLOX_PRODUCTS.find((p) => p.slug === slug);
  if (!product) notFound();
  return <GameBuyClient game="roblox" group={product.tab} slug={slug} />;
}
