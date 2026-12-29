import GamePage from "@/components/game/GamePage";
import { tabMetadata } from "@/lib/gamePages";

// Página de Rocket League: primera pestaña, en una página y sin nada elegido (plantilla de compra).
export const generateMetadata = () => tabMetadata("rocket-league", "creditos");

export default function RocketLeaguePage() {
  return <GamePage game="rocket-league" tab="creditos" />;
}
