import GamePage from "@/components/game/GamePage";
import { tabMetadata } from "@/lib/gamePages";

// Página de Genshin Impact: primera pestaña, en una página y sin nada elegido (plantilla de compra).
export const generateMetadata = () => tabMetadata("genshin-impact", "cristales");

export default function GenshinImpactPage() {
  return <GamePage game="genshin-impact" tab="cristales" />;
}
