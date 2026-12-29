import GamePage from "@/components/game/GamePage";
import { tabMetadata } from "@/lib/gamePages";

// Página de Zenless Zone Zero: primera pestaña, en una página y sin nada elegido (plantilla de compra).
export const generateMetadata = () => tabMetadata("zenless-zone-zero", "fotogramas");

export default function ZenlessZoneZeroPage() {
  return <GamePage game="zenless-zone-zero" tab="fotogramas" />;
}
