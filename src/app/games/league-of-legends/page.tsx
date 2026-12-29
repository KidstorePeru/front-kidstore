import GamePage from "@/components/game/GamePage";
import { tabMetadata } from "@/lib/gamePages";

// Página de League of Legends: primera pestaña, en una página y sin nada elegido (plantilla de compra).
export const generateMetadata = () => tabMetadata("league-of-legends", "rp");

export default function LeagueOfLegendsPage() {
  return <GamePage game="league-of-legends" tab="rp" />;
}
