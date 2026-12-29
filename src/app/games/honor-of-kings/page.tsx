import GamePage from "@/components/game/GamePage";
import { tabMetadata } from "@/lib/gamePages";

// Página de Honor of Kings: primera pestaña, en una página y sin nada elegido (plantilla de compra).
export const generateMetadata = () => tabMetadata("honor-of-kings", "tokens");

export default function HonorofKingsPage() {
  return <GamePage game="honor-of-kings" tab="tokens" />;
}
