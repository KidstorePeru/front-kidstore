import GamePage from "@/components/game/GamePage";
import { tabMetadata } from "@/lib/gamePages";

// Pestaña "plus", en una página y sin nada elegido (plantilla de compra).
export const generateMetadata = () => tabMetadata("roblox", "plus");

export default function RobloxPlusPage() {
  return <GamePage game="roblox" tab="plus" />;
}
