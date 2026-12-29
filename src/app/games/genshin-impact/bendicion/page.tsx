import GamePage from "@/components/game/GamePage";
import { tabMetadata } from "@/lib/gamePages";

// Pestaña "bendicion", en una página y sin nada elegido (plantilla de compra).
export const generateMetadata = () => tabMetadata("genshin-impact", "bendicion");

export default function GenshinImpactBendicionPage() {
  return <GamePage game="genshin-impact" tab="bendicion" />;
}
