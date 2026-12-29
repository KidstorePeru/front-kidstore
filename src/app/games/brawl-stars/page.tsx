import GamePage from "@/components/game/GamePage";
import { tabMetadata } from "@/lib/gamePages";

// Página de Brawl Stars: primera pestaña, en una página y sin nada elegido (plantilla de compra).
export const generateMetadata = () => tabMetadata("brawl-stars", "gemas");

export default function BrawlStarsPage() {
  return <GamePage game="brawl-stars" tab="gemas" />;
}
