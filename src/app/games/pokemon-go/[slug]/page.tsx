import { notFound } from "next/navigation";
import PokemonGoBuyClient from "@/components/game/PokemonGoBuyClient";
import { ALL_POKEMON_GO_PRODUCTS } from "@/data/pokemongo";
import { isVisible, tabKey } from "@/config/visibility";
import { productMetadata } from "@/lib/seo";

interface Props {
  params: Promise<{ slug: string }>;
}

export const dynamicParams = false; // un producto que no existe es un 404 del servidor
export async function generateStaticParams() {
  return ALL_POKEMON_GO_PRODUCTS.map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({ params }: Props) {
  const { slug } = await params;
  const product = ALL_POKEMON_GO_PRODUCTS.find((p) => p.slug === slug);
  if (!product) notFound();
  // Misma página que su pestaña con el producto ya elegido: la canónica es la de la pestaña.
  return {
    ...productMetadata("pokemon-go", product.tab, `${product.name} — Pokémon GO — KidStore`, `Compra ${product.name} para Pokémon GO en soles. Cuentas de cualquier región, entrega en minutos.`),
    // Pestaña oculta desde el código (config/visibility.ts): Google no la guarda.
    ...(!isVisible(tabKey("pokemon-go", product.tab)) ? { robots: { index: false, follow: true } } : {}),
  };
}

// Cada grupo (Pokémonedas / Pases / Entradas) es una sola página; el producto del enlace llega ya elegido.
export default async function PokemonGoProductPage({ params }: Props) {
  const { slug } = await params;
  const product = ALL_POKEMON_GO_PRODUCTS.find((p) => p.slug === slug);
  if (!product) notFound();
  const group = product.productType === "pase" ? "pases" : product.productType === "entrada" ? "entradas" : "coins";
  return <PokemonGoBuyClient group={group} slug={slug} />;
}
