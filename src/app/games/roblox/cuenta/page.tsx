import GamePage from "@/components/game/GamePage";
import { tabMetadata } from "@/lib/gamePages";

// Pestaña "cuenta", en una página y sin nada elegido (plantilla de compra).
export const generateMetadata = () => tabMetadata("roblox", "cuenta");

export default function RobloxCuentaPage() {
  return <GamePage game="roblox" tab="cuenta" />;
}
