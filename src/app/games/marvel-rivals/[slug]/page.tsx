import { notFound } from "next/navigation";
import GamePage from "@/components/game/GamePage";
import { ALL_MARVEL_RIVALS_PRODUCTS } from "@/data/marvelrivals";
import { productMetadata } from "@/lib/gamePages";

interface Props {
  params: Promise<{ slug: string }>;
}

export const dynamicParams = false; // un producto que no existe es un 404 del servidor
export async function generateStaticParams() {
  return ALL_MARVEL_RIVALS_PRODUCTS.map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({ params }: Props) {
  const { slug } = await params;
  const product = ALL_MARVEL_RIVALS_PRODUCTS.find((p) => p.slug === slug);
  if (!product) notFound();
  // Misma página que su pestaña con el producto ya elegido: la canónica es la de la pestaña.
  return productMetadata("marvel-rivals", "lattices", `${product.name} — Marvel Rivals — KidStore`, `Compra ${product.name} para Marvel Rivals solo con tu UID, sin contraseña. Entrega en minutos.`, product.slug);
}

// Todos los Lattices son una sola página; la cantidad del enlace llega ya elegida.
export default async function MarvelRivalsProductPage({ params }: Props) {
  const { slug } = await params;
  if (!ALL_MARVEL_RIVALS_PRODUCTS.some((p) => p.slug === slug)) notFound();
  return <GamePage game="marvel-rivals" tab="lattices" slug={slug} />;
}
