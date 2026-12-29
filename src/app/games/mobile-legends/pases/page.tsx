import GamePage from "@/components/game/GamePage";
import { tabMetadata } from "@/lib/gamePages";

// Pestaña "pases", en una página y sin nada elegido (plantilla de compra).
export const generateMetadata = () => tabMetadata("mobile-legends", "pases");

export default function MobileLegendsPasesPage() {
  return <GamePage game="mobile-legends" tab="pases" />;
}
