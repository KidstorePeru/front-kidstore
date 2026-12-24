import { notFound } from "next/navigation";
import GameBuyClient from "@/components/game/GameBuyClient";
import { ALL_STUMBLE_GUYS_PRODUCTS } from "@/data/stumbleguys";
import { productMetadata } from "@/lib/seo";

interface Props {
  params: Promise<{ slug: string }>;
}

export const dynamicParams = false; // un producto que no existe es un 404 del servidor
export async function generateStaticParams() {
  return ALL_STUMBLE_GUYS_PRODUCTS.map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({ params }: Props) {
  const { slug } = await params;
  const product = ALL_STUMBLE_GUYS_PRODUCTS.find((p) => p.slug === slug);
  if (!product) notFound();
  // Misma página que su pestaña con el producto ya elegido: la canónica es la de la pestaña.
  return productMetadata("stumble-guys", product.tab, `${product.name} — Stumble Guys — KidStore`, `Compra ${product.name} para Stumble Guys con tu ID de usuario, sin contraseña. Entrega en minutos.`);
}

// Cada pestaña es una sola página; el producto del enlace llega ya elegido (su pestaña = product.tab).
export default async function StumbleGuysProductPage({ params }: Props) {
  const { slug } = await params;
  const product = ALL_STUMBLE_GUYS_PRODUCTS.find((p) => p.slug === slug);
  if (!product) notFound();
  return <GameBuyClient game="stumbleguys" group={product.tab} slug={slug} />;
}
