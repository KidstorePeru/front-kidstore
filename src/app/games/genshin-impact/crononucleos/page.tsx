import GamePage from "@/components/game/GamePage";
import { tabMetadata } from "@/lib/gamePages";

// Pestaña "crononucleos", en una página y sin nada elegido (plantilla de compra).
export const generateMetadata = () => tabMetadata("genshin-impact", "crononucleos");

export default function GenshinImpactCrononucleosPage() {
  return <GamePage game="genshin-impact" tab="crononucleos" />;
}
