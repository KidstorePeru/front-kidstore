import GamePage from "@/components/game/GamePage";
import { tabMetadata } from "@/lib/gamePages";

// Página de Roblox: primera pestaña (solo con el usuario), en una página y sin nada elegido (plantilla de compra).
export const generateMetadata = () => tabMetadata("roblox", "usuario");

export default function RobloxPage() {
  return <GamePage game="roblox" tab="usuario" />;
}
