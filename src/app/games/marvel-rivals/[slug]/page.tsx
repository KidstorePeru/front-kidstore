import { notFound } from "next/navigation";
import MarvelRivalsBuyClient from "@/components/game/MarvelRivalsBuyClient";
import { ALL_MARVEL_RIVALS_PRODUCTS } from "@/data/marvelrivals";

interface Props {
  params: Promise<{ slug: string }>;
}

export async function generateStaticParams() {
  return ALL_MARVEL_RIVALS_PRODUCTS.map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({ params }: Props) {
  const { slug } = await params;
  const product = ALL_MARVEL_RIVALS_PRODUCTS.find((p) => p.slug === slug);
  if (!product) notFound();
  return {
    title: `${product.name} — Marvel Rivals — KidStore`,
    description: `Compra ${product.name} para Marvel Rivals solo con tu UID, sin contraseña. Entrega en minutos.`,
  };
}

// Todos los Lattices son una sola página; la cantidad del enlace llega ya elegida.
export default async function MarvelRivalsProductPage({ params }: Props) {
  const { slug } = await params;
  if (!ALL_MARVEL_RIVALS_PRODUCTS.some((p) => p.slug === slug)) notFound();
  return <MarvelRivalsBuyClient slug={slug} />;
}
