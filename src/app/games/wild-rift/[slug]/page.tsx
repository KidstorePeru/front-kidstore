import { notFound } from "next/navigation";
import GamePage from "@/components/game/GamePage";
import { ALL_WILDRIFT_PRODUCTS } from "@/data/wildrift";
import { productMetadata } from "@/lib/gamePages";

interface Props {
  params: Promise<{ slug: string }>;
}

export const dynamicParams = false; // un producto que no existe es un 404 del servidor
export async function generateStaticParams() {
  return ALL_WILDRIFT_PRODUCTS.map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({ params }: Props) {
  const { slug } = await params;
  const product = ALL_WILDRIFT_PRODUCTS.find((p) => p.slug === slug);
  if (!product) notFound();
  // Misma página que su pestaña con el producto ya elegido: la canónica es la de la pestaña.
  return productMetadata("wild-rift", product.tab, `${product.name} — Wild Rift — KidStore`, `Compra ${product.name} para Wild Rift en soles. Cuentas de Latinoamérica, entrega en 5–10 minutos.`, product.slug);
}

// Cada grupo (Wild Cores / Paquetes) es una sola página; el producto del enlace llega ya elegido.
export default async function WildRiftProductPage({ params }: Props) {
  const { slug } = await params;
  const product = ALL_WILDRIFT_PRODUCTS.find((p) => p.slug === slug);
  if (!product) notFound();
  return <GamePage game="wild-rift" tab={product.tab} slug={slug} />;
}
