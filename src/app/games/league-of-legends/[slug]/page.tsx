import { notFound } from "next/navigation";
import GamePage from "@/components/game/GamePage";
import { ALL_LOL_PRODUCTS } from "@/data/leagueoflegends";
import { productMetadata } from "@/lib/gamePages";

interface Props {
  params: Promise<{ slug: string }>;
}

export const dynamicParams = false; // un producto que no existe es un 404 del servidor
export async function generateStaticParams() {
  return ALL_LOL_PRODUCTS.map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({ params }: Props) {
  const { slug } = await params;
  const product = ALL_LOL_PRODUCTS.find((p) => p.slug === slug);
  if (!product) notFound();
  // Misma página que su pestaña con el producto ya elegido: la canónica es la de la pestaña.
  return productMetadata("league-of-legends", product.tab, `${product.name} — League of Legends — KidStore`, `Compra ${product.name} para League of Legends (LAN y LAS) en soles. Entrega en minutos.`, product.slug);
}

// Cada pestaña es una sola página; el producto del enlace llega ya elegido (su pestaña = product.tab).
export default async function LeagueOfLegendsProductPage({ params }: Props) {
  const { slug } = await params;
  const product = ALL_LOL_PRODUCTS.find((p) => p.slug === slug);
  if (!product) notFound();
  return <GamePage game="league-of-legends" tab={product.tab} slug={slug} />;
}
