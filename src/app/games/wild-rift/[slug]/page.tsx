import { notFound } from "next/navigation";
import WildRiftBuyClient from "@/components/game/WildRiftBuyClient";
import { ALL_WILDRIFT_PRODUCTS } from "@/data/wildrift";

interface Props {
  params: Promise<{ slug: string }>;
}

export async function generateStaticParams() {
  return ALL_WILDRIFT_PRODUCTS.map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({ params }: Props) {
  const { slug } = await params;
  const product = ALL_WILDRIFT_PRODUCTS.find((p) => p.slug === slug);
  if (!product) notFound();
  return {
    title: `${product.name} — Wild Rift — KidStore`,
    description: `Compra ${product.name} para Wild Rift al mejor precio. Cuentas LAN y LAS, entrega en 5–10 minutos.`,
  };
}

// Cada grupo (Wild Cores / Paquetes) es una sola página; el producto del enlace llega ya elegido.
export default async function WildRiftProductPage({ params }: Props) {
  const { slug } = await params;
  const product = ALL_WILDRIFT_PRODUCTS.find((p) => p.slug === slug);
  if (!product) notFound();
  return <WildRiftBuyClient group={product.productType === "bundle" ? "bundles" : "cores"} slug={slug} />;
}
