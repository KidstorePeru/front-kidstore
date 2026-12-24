import { notFound } from "next/navigation";
import GameBuyClient from "@/components/game/GameBuyClient";
import { ALL_WW_PRODUCTS } from "@/data/wutheringwaves";
import { productMetadata } from "@/lib/seo";

interface Props {
  params: Promise<{ slug: string }>;
}

export const dynamicParams = false; // un producto que no existe es un 404 del servidor
export async function generateStaticParams() {
  return ALL_WW_PRODUCTS.map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({ params }: Props) {
  const { slug } = await params;
  const product = ALL_WW_PRODUCTS.find((p) => p.slug === slug);
  if (!product) notFound();
  // Misma página que su pestaña con el producto ya elegido: la canónica es la de la pestaña.
  return productMetadata("wuthering-waves", product.tab, `${product.name} — Wuthering Waves — KidStore`, `Compra ${product.name} para Wuthering Waves en soles. Por cuenta o solo con tu UID, entrega en minutos.`);
}

// Cada pestaña es una sola página; el producto del enlace llega ya elegido (su pestaña = product.tab).
export default async function WutheringWavesProductPage({ params }: Props) {
  const { slug } = await params;
  const product = ALL_WW_PRODUCTS.find((p) => p.slug === slug);
  if (!product) notFound();
  return <GameBuyClient game="wuwa" group={product.tab} slug={slug} />;
}
