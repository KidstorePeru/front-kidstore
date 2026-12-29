import GamePage from "@/components/game/GamePage";
import { tabMetadata } from "@/lib/gamePages";

// Página de TikTok: su única pestaña, en una página y sin nada elegido (plantilla de compra).
export const generateMetadata = () => tabMetadata("tiktok", "monedas");

export default function TiktokPage() {
  return <GamePage game="tiktok" tab="monedas" />;
}
