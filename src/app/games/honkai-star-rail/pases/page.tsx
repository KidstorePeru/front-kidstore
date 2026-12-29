import GamePage from "@/components/game/GamePage";
import { tabMetadata } from "@/lib/gamePages";

// Pestaña "pases", en una página y sin nada elegido (plantilla de compra).
export const generateMetadata = () => tabMetadata("honkai-star-rail", "pases");

export default function HonkaiStarRailPasesPage() {
  return <GamePage game="honkai-star-rail" tab="pases" />;
}
