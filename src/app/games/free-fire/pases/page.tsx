import GamePage from "@/components/game/GamePage";
import { tabMetadata } from "@/lib/gamePages";

// Pestaña "pases", en una página y sin nada elegido (plantilla de compra).
export const generateMetadata = () => tabMetadata("free-fire", "pases");

export default function FreeFirePasesPage() {
  return <GamePage game="free-fire" tab="pases" />;
}
