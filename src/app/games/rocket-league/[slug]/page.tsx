import { notFound } from "next/navigation";
import GamePage from "@/components/game/GamePage";
import { ALL_ROCKET_LEAGUE_PRODUCTS } from "@/data/rocketleague";
import { productMetadata } from "@/lib/gamePages";

interface Props {
  params: Promise<{ slug: string }>;
}

export const dynamicParams = false; // un producto que no existe es un 404 del servidor
export async function generateStaticParams() {
  return ALL_ROCKET_LEAGUE_PRODUCTS.map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({ params }: Props) {
  const { slug } = await params;
  const product = ALL_ROCKET_LEAGUE_PRODUCTS.find((p) => p.slug === slug);
  if (!product) notFound();
  // Misma página que su pestaña con el producto ya elegido: la canónica es la de la pestaña.
  return productMetadata("rocket-league", product.tab, `${product.name} — Rocket League — KidStore`, `Compra ${product.name} para Rocket League en soles (región Turquía). Entrega en minutos.`, product.slug);
}

// Cada pestaña es una sola página; el producto del enlace llega ya elegido (su pestaña = product.tab).
export default async function RocketLeagueProductPage({ params }: Props) {
  const { slug } = await params;
  const product = ALL_ROCKET_LEAGUE_PRODUCTS.find((p) => p.slug === slug);
  if (!product) notFound();
  return <GamePage game="rocket-league" tab={product.tab} slug={slug} />;
}
