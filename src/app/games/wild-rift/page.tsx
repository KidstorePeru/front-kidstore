import GamePage from "@/components/game/GamePage";
import { tabMetadata } from "@/lib/gamePages";

// Pestaña "Wild Cores": todas las cantidades en una página, sin ninguna elegida.
export const generateMetadata = () => tabMetadata("wild-rift", "cores");

export default function WildRiftPage() {
  return <GamePage game="wild-rift" tab="cores" />;
}
