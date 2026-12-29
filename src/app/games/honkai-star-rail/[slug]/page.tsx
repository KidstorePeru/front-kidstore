import { notFound } from "next/navigation";
import GamePage from "@/components/game/GamePage";
import { ALL_HSR_PRODUCTS } from "@/data/honkaistarrail";
import { productMetadata } from "@/lib/gamePages";

interface Props {
  params: Promise<{ slug: string }>;
}

export const dynamicParams = false; // un producto que no existe es un 404 del servidor
export async function generateStaticParams() {
  return ALL_HSR_PRODUCTS.map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({ params }: Props) {
  const { slug } = await params;
  const product = ALL_HSR_PRODUCTS.find((p) => p.slug === slug);
  if (!product) notFound();
  // Misma página que su pestaña con el producto ya elegido: la canónica es la de la pestaña.
  return productMetadata("honkai-star-rail", product.tab, `${product.name} — Honkai: Star Rail — KidStore`, `Compra ${product.name} para Honkai: Star Rail en soles. Todos los servidores, entrega en minutos.`, product.slug);
}

// Cada pestaña es una sola página; el producto del enlace llega ya elegido (su pestaña = product.tab).
export default async function HonkaiStarRailProductPage({ params }: Props) {
  const { slug } = await params;
  const product = ALL_HSR_PRODUCTS.find((p) => p.slug === slug);
  if (!product) notFound();
  return <GamePage game="honkai-star-rail" tab={product.tab} slug={slug} />;
}
