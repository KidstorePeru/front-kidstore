import GamePage from "@/components/game/GamePage";
import { tabMetadata } from "@/lib/gamePages";

// Página de Mobile Legends: primera pestaña, en una página y sin nada elegido (plantilla de compra).
export const generateMetadata = () => tabMetadata("mobile-legends", "diamantes");

export default function MobileLegendsPage() {
  return <GamePage game="mobile-legends" tab="diamantes" />;
}
