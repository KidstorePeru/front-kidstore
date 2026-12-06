import { notFound } from "next/navigation";
import GameBuyClient from "@/components/game/GameBuyClient";
import { ALL_GENSHIN_PRODUCTS } from "@/data/genshinimpact";

interface Props {
  params: Promise<{ slug: string }>;
}

export async function generateStaticParams() {
  return ALL_GENSHIN_PRODUCTS.map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({ params }: Props) {
  const { slug } = await params;
  const product = ALL_GENSHIN_PRODUCTS.find((p) => p.slug === slug);
  if (!product) notFound();
  return {
    title: `${product.name} — Genshin Impact — KidStore`,
    description: `Compra ${product.name} para Genshin Impact al mejor precio. Todos los servidores, entrega en minutos.`,
  };
}

// Cada pestaña es una sola página; el producto del enlace llega ya elegido (su pestaña = product.tab).
export default async function GenshinImpactProductPage({ params }: Props) {
  const { slug } = await params;
  const product = ALL_GENSHIN_PRODUCTS.find((p) => p.slug === slug);
  if (!product) notFound();
  return <GameBuyClient game="genshin" group={product.tab} slug={slug} />;
}
