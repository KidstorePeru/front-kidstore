import { notFound } from "next/navigation";
import FortnitePavosClient from "@/components/game/FortnitePavosClient";
import FortnitePaquetesClient from "@/components/game/FortnitePaquetesClient";
import FortnitePasesClient from "@/components/game/FortnitePasesClient";
import { VisibilityFromServer } from "@/context/VisibilityContext";
import { ALL_FORTNITE_PRODUCTS, fortniteClock, urlSlug } from "@/data/fortnite";
import { productMetadata } from "@/lib/gamePages";
import { siteConfig } from "@/lib/siteConfig";

// Se regenera cada hora: así los paquetes salen ya con las ofertas y los retiros del momento.
export const revalidate = 3600;

interface Props {
  params: Promise<{ slug: string }>;
}

export const dynamicParams = false; // un producto que no existe es un 404 del servidor
export async function generateStaticParams() {
  return ALL_FORTNITE_PRODUCTS.map((p) => ({ slug: urlSlug(p.slug) }));
}

const productOf = (slug: string) => ALL_FORTNITE_PRODUCTS.find((p) => urlSlug(p.slug) === slug);

export async function generateMetadata({ params }: Props) {
  const { slug } = await params;
  const product = productOf(slug);
  if (!product) notFound();
  // Los dos Club de Fortnite se llaman igual: el título dice cuál es.
  const CLUB_SUFFIX: Record<string, string> = { "club-turquia": " (Global)", "club-xbox": " (vía Xbox)" };
  const name = `${product.name ?? product.amount}${CLUB_SUFFIX[product.slug] ?? ""}`;
  // Misma página que su pestaña con el producto ya elegido: la canónica es la de la pestaña.
  return productMetadata("fortnite", product.tab, `${name} — Fortnite — KidStore`, `Compra ${name} en soles. Entrega rápida y pago seguro.`);
}

export default async function FortniteProductPage({ params }: Props) {
  const { slug } = await params;
  // Pavos, paquetes y pases (con el Club): cada grupo es una sola página con todas sus opciones;
  // el producto del enlace llega ya elegido.
  const product = productOf(slug);
  if (!product) notFound();
  return (
    <VisibilityFromServer initial={await siteConfig()}>
      {product.productType === "pavos" ? <FortnitePavosClient slug={product.slug} />
        : product.productType === "paquete" ? <FortnitePaquetesClient slug={product.slug} clock={fortniteClock()} />
        : <FortnitePasesClient slug={product.slug} />}
    </VisibilityFromServer>
  );
}
