import GamePage from "@/components/game/GamePage";
import { tabMetadata } from "@/lib/gamePages";

// Página de Free Fire: primera pestaña, en una página y sin nada elegido (plantilla de compra).
export const generateMetadata = () => tabMetadata("free-fire", "diamantes");

export default function FreeFirePage() {
  return <GamePage game="free-fire" tab="diamantes" />;
}
