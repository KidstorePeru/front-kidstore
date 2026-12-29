import GamePage from "@/components/game/GamePage";
import { tabMetadata } from "@/lib/gamePages";

// Página de Honkai: Star Rail: primera pestaña, en una página y sin nada elegido (plantilla de compra).
export const generateMetadata = () => tabMetadata("honkai-star-rail", "esquirla");

export default function HonkaiStarRailPage() {
  return <GamePage game="honkai-star-rail" tab="esquirla" />;
}
