import GamePage from "@/components/game/GamePage";
import { tabMetadata } from "@/lib/gamePages";

// Página de Wuthering Waves: primera pestaña, en una página y sin nada elegido (plantilla de compra).
export const generateMetadata = () => tabMetadata("wuthering-waves", "lunita");

export default function WutheringWavesPage() {
  return <GamePage game="wuthering-waves" tab="lunita" />;
}
