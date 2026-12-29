import GamePage from "@/components/game/GamePage";
import { tabMetadata } from "@/lib/gamePages";

// Página de Blood Strike: primera pestaña, en una página y sin nada elegido (plantilla de compra).
export const generateMetadata = () => tabMetadata("blood-strike", "oro");

export default function BloodStrikePage() {
  return <GamePage game="blood-strike" tab="oro" />;
}
