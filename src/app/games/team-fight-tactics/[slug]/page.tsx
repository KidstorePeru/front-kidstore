import { notFound } from "next/navigation";
import GameBuyClient from "@/components/game/GameBuyClient";
import { ALL_TFT_PRODUCTS } from "@/data/tft";

interface Props {
  params: Promise<{ slug: string }>;
}

export async function generateStaticParams() {
  return ALL_TFT_PRODUCTS.map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({ params }: Props) {
  const { slug } = await params;
  const product = ALL_TFT_PRODUCTS.find((p) => p.slug === slug);
  if (!product) notFound();
  return {
    title: `${product.name} — Teamfight Tactics — KidStore`,
    description: `Compra ${product.name} para Teamfight Tactics al mejor precio. Entrega en minutos.`,
  };
}

// Cada pestaña es una sola página; el producto del enlace llega ya elegido (su pestaña = product.tab).
export default async function TeamfightTacticsProductPage({ params }: Props) {
  const { slug } = await params;
  const product = ALL_TFT_PRODUCTS.find((p) => p.slug === slug);
  if (!product) notFound();
  return <GameBuyClient game="tft" group={product.tab} slug={slug} />;
}
