import { notFound } from "next/navigation";
import GamePage from "@/components/game/GamePage";
import { ALL_DISCORD_PRODUCTS } from "@/data/discord";
import { productMetadata } from "@/lib/gamePages";

interface Props {
  params: Promise<{ slug: string }>;
}

export const dynamicParams = false; // un producto que no existe es un 404 del servidor
export async function generateStaticParams() {
  return ALL_DISCORD_PRODUCTS.map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({ params }: Props) {
  const { slug } = await params;
  const product = ALL_DISCORD_PRODUCTS.find((p) => p.slug === slug);
  if (!product) notFound();
  // Misma página que su pestaña con el producto ya elegido: la canónica es la de la pestaña.
  return productMetadata("discord", product.tab, `${product.name} — Discord — KidStore`, `Compra ${product.name} en soles. Entrega de 1 a 12 horas y pago seguro.`, product.slug);
}

// Cada pestaña es una sola página; el producto del enlace llega ya elegido (su pestaña = product.tab).
export default async function DiscordProductPage({ params }: Props) {
  const { slug } = await params;
  const product = ALL_DISCORD_PRODUCTS.find((p) => p.slug === slug);
  if (!product) notFound();
  return <GamePage game="discord" tab={product.tab} slug={slug} />;
}
