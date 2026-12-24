import GameBuyClient from "@/components/game/GameBuyClient";
import { pageMetadata } from "@/lib/seo";

// Página de Honkai: Star Rail: primera pestaña, en una página y sin nada elegido (plantilla de compra).
export const metadata = pageMetadata({
  title: "Esquirlas Oníricas — Honkai: Star Rail — KidStore",
  description: "Recarga Esquirlas Oníricas de Honkai: Star Rail en soles. Todos los servidores, entrega en minutos.",
  path: "/games/honkai-star-rail",
});

export default function HonkaiStarRailPage() {
  return <GameBuyClient game="hsr" group="esquirla" slug={null} />;
}
