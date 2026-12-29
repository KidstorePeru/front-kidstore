import GamePage from "@/components/game/GamePage";
import { tabMetadata } from "@/lib/gamePages";

// Pestaña "pases", en una página y sin nada elegido (plantilla de compra).
export const generateMetadata = () => tabMetadata("wuthering-waves", "pases");

export default function WutheringWavesPasesPage() {
  return <GamePage game="wuthering-waves" tab="pases" />;
}
