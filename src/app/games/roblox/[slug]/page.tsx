import { notFound } from "next/navigation";
import GameBuyClient from "@/components/game/GameBuyClient";
import { ALL_ROBLOX_PRODUCTS } from "@/data/roblox";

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
  return {
    title: `${product.name} — Roblox — KidStore`,
    description: `Compra ${product.name} para Roblox al mejor precio. Pago seguro.`,
  };
}

// Cada pestaña es una sola página; el producto del enlace llega ya elegido (su pestaña = product.tab).
export default async function RobloxProductPage({ params }: Props) {
  const { slug } = await params;
  const product = ALL_ROBLOX_PRODUCTS.find((p) => p.slug === slug);
  if (!product) notFound();
  return <GameBuyClient game="roblox" group={product.tab} slug={slug} />;
}
