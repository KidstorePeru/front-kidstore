import { notFound } from "next/navigation";
import FortnitePavosClient from "@/components/game/FortnitePavosClient";
import FortnitePaquetesClient from "@/components/game/FortnitePaquetesClient";
import FortnitePasesClient from "@/components/game/FortnitePasesClient";
import { ALL_FORTNITE_PRODUCTS } from "@/data/fortnite";

interface Props {
  params: Promise<{ slug: string }>;
}

export async function generateStaticParams() {
  return ALL_FORTNITE_PRODUCTS.map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({ params }: Props) {
  const { slug } = await params;
  const product = ALL_FORTNITE_PRODUCTS.find((p) => p.slug === slug);
  if (!product) notFound();
  const name = product.name ?? product.amount;
  return {
    title: `${name} — Fortnite — KidStore`,
    description: `Compra ${name} al mejor precio. Entrega rápida y pago seguro.`,
  };
}

export default async function FortniteProductPage({ params }: Props) {
  const { slug } = await params;
  // Pavos, paquetes y pases (con el Club): cada grupo es una sola página con todas sus opciones;
  // el producto del enlace llega ya elegido.
  const product = ALL_FORTNITE_PRODUCTS.find((p) => p.slug === slug);
  if (!product) notFound();
  if (product.productType === "pavos") return <FortnitePavosClient slug={slug} />;
  if (product.productType === "paquete") return <FortnitePaquetesClient slug={slug} />;
  return <FortnitePasesClient slug={slug} />;
}
