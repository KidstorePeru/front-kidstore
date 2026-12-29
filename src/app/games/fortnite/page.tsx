import FortnitePageClient from "@/components/game/FortnitePageClient";
import { initialShop } from "@/components/game/fortnite-shop/initialShop";
import { pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata({
  title: "Tienda de Fortnite de hoy, pavos y pases — KidStore",
  description: "Mira los objetos de la tienda de Fortnite de hoy con su precio en soles y recíbelos como regalo. También pavos, pases y paquetes.",
  path: "/games/fortnite",
  game: "fortnite",
});

// La tienda cambia cada día a las 00:00 UTC: la página se arma en cada visita con la copia de hoy (está en memoria), y
// así nunca se queda guardada la de ayer.
export const dynamic = "force-dynamic";

export default async function FortnitePage({ searchParams }: { searchParams: Promise<{ tab?: string | string[] }> }) {
  const { tab } = await searchParams;
  return <FortnitePageClient initial={tab === "bots" ? null : await initialShop()} />;
}
