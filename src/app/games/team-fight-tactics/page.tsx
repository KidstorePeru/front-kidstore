import GamePage from "@/components/game/GamePage";
import { tabMetadata } from "@/lib/gamePages";

// Página de Teamfight Tactics: primera pestaña, en una página y sin nada elegido (plantilla de compra).
export const generateMetadata = () => tabMetadata("team-fight-tactics", "coins");

export default function TeamfightTacticsPage() {
  return <GamePage game="team-fight-tactics" tab="coins" />;
}
