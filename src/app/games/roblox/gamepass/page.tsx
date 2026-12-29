import GamePage from "@/components/game/GamePage";
import { tabMetadata } from "@/lib/gamePages";

// Pestaña "gamepass", en una página y sin nada elegido (plantilla de compra).
export const generateMetadata = () => tabMetadata("roblox", "gamepass");

export default function RobloxGamepassPage() {
  return <GamePage game="roblox" tab="gamepass" />;
}
