import { notFound } from "next/navigation";
import GamePage from "@/components/game/GamePage";
import { ALL_MOBILE_LEGENDS_PRODUCTS } from "@/data/mobilelegends";
import { productMetadata } from "@/lib/gamePages";

interface Props {
  params: Promise<{ slug: string }>;
}

export const dynamicParams = false; // un producto que no existe es un 404 del servidor
export async function generateStaticParams() {
  return ALL_MOBILE_LEGENDS_PRODUCTS.map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({ params }: Props) {
  const { slug } = await params;
  const product = ALL_MOBILE_LEGENDS_PRODUCTS.find((p) => p.slug === slug);
  if (!product) notFound();
  // Misma página que su pestaña con el producto ya elegido: la canónica es la de la pestaña.
  return productMetadata("mobile-legends", product.tab, `${product.name} — Mobile Legends — KidStore`, `Compra ${product.name} para Mobile Legends con tu ID y tu Zone ID, sin contraseña. Entrega en minutos.`, product.slug);
}

// Cada pestaña es una sola página; el producto del enlace llega ya elegido (su pestaña = product.tab).
export default async function MobileLegendsProductPage({ params }: Props) {
  const { slug } = await params;
  const product = ALL_MOBILE_LEGENDS_PRODUCTS.find((p) => p.slug === slug);
  if (!product) notFound();
  return <GamePage game="mobile-legends" tab={product.tab} slug={slug} />;
}
