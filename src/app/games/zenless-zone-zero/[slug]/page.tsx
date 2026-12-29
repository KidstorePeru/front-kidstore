import { notFound } from "next/navigation";
import GamePage from "@/components/game/GamePage";
import { ALL_ZZZ_PRODUCTS } from "@/data/zenlesszonezero";
import { productMetadata } from "@/lib/gamePages";

interface Props {
  params: Promise<{ slug: string }>;
}

export const dynamicParams = false; // un producto que no existe es un 404 del servidor
export async function generateStaticParams() {
  return ALL_ZZZ_PRODUCTS.map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({ params }: Props) {
  const { slug } = await params;
  const product = ALL_ZZZ_PRODUCTS.find((p) => p.slug === slug);
  if (!product) notFound();
  // Misma página que su pestaña con el producto ya elegido: la canónica es la de la pestaña.
  return productMetadata("zenless-zone-zero", product.tab, `${product.name} — Zenless Zone Zero — KidStore`, `Compra ${product.name} para Zenless Zone Zero en soles. Servidor América, entrega en minutos.`, product.slug);
}

// Cada pestaña es una sola página; el producto del enlace llega ya elegido (su pestaña = product.tab).
export default async function ZenlessZoneZeroProductPage({ params }: Props) {
  const { slug } = await params;
  const product = ALL_ZZZ_PRODUCTS.find((p) => p.slug === slug);
  if (!product) notFound();
  return <GamePage game="zenless-zone-zero" tab={product.tab} slug={slug} />;
}
