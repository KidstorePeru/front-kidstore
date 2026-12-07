import GameBuyClient from "@/components/game/GameBuyClient";
import { pageMetadata } from "@/lib/seo";

// Pestaña "pases", en una página y sin nada elegido (plantilla de compra).
export const metadata = pageMetadata({
  title: "Pase del Expreso — Honkai: Star Rail — KidStore",
  description: "Pase de Suministros del Expreso de Honkai: Star Rail al mejor precio. Entrega en minutos.",
  path: "/games/honkai-star-rail/pases",
});

export default function HonkaiStarRailPasesPage() {
  return <GameBuyClient game="hsr" group="pases" slug={null} />;
}
