import { notFound } from "next/navigation";
import GamePage from "@/components/game/GamePage";
import { ALL_BLOOD_STRIKE_PRODUCTS } from "@/data/bloodstrike";
import { productMetadata } from "@/lib/gamePages";

interface Props {
  params: Promise<{ slug: string }>;
}

export const dynamicParams = false; // un producto que no existe es un 404 del servidor
export async function generateStaticParams() {
  return ALL_BLOOD_STRIKE_PRODUCTS.map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({ params }: Props) {
  const { slug } = await params;
  const product = ALL_BLOOD_STRIKE_PRODUCTS.find((p) => p.slug === slug);
  if (!product) notFound();
  // Misma página que su pestaña con el producto ya elegido: la canónica es la de la pestaña.
  return productMetadata("blood-strike", product.tab, `${product.name} — Blood Strike — KidStore`, `Compra ${product.name} para Blood Strike con tu ID de jugador, sin contraseña. Entrega en minutos.`, product.slug);
}

// Cada pestaña es una sola página; el producto del enlace llega ya elegido (su pestaña = product.tab).
export default async function BloodStrikeProductPage({ params }: Props) {
  const { slug } = await params;
  const product = ALL_BLOOD_STRIKE_PRODUCTS.find((p) => p.slug === slug);
  if (!product) notFound();
  return <GamePage game="blood-strike" tab={product.tab} slug={slug} />;
}
