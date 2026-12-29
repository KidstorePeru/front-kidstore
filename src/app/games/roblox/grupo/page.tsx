import GamePage from "@/components/game/GamePage";
import { tabMetadata } from "@/lib/gamePages";

// Pestaña "grupo", en una página y sin nada elegido (plantilla de compra).
export const generateMetadata = () => tabMetadata("roblox", "grupo");

export default function RobloxGrupoPage() {
  return <GamePage game="roblox" tab="grupo" />;
}
