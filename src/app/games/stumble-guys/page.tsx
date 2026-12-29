import GamePage from "@/components/game/GamePage";
import { tabMetadata } from "@/lib/gamePages";

// Página de Stumble Guys: primera pestaña, en una página y sin nada elegido (plantilla de compra).
export const generateMetadata = () => tabMetadata("stumble-guys", "gemas");

export default function StumbleGuysPage() {
  return <GamePage game="stumble-guys" tab="gemas" />;
}
