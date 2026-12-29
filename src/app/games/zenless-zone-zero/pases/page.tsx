import GamePage from "@/components/game/GamePage";
import { tabMetadata } from "@/lib/gamePages";

// Pestaña "pases", en una página y sin nada elegido (plantilla de compra).
export const generateMetadata = () => tabMetadata("zenless-zone-zero", "pases");

export default function ZenlessZoneZeroPasesPage() {
  return <GamePage game="zenless-zone-zero" tab="pases" />;
}
