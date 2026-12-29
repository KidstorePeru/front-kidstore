import GamePage from "@/components/game/GamePage";
import { tabMetadata } from "@/lib/gamePages";

// Pestaña "mejoras", en una página y sin nada elegido (plantilla de compra).
export const generateMetadata = () => tabMetadata("discord", "mejoras");

export default function DiscordMejorasPage() {
  return <GamePage game="discord" tab="mejoras" />;
}
