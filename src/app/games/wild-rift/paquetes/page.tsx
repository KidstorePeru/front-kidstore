import GamePage from "@/components/game/GamePage";
import { tabMetadata } from "@/lib/gamePages";

// Pestaña "Paquetes": todos los paquetes en una página, sin ninguno elegido.
export const generateMetadata = () => tabMetadata("wild-rift", "bundles");

export default function WildRiftPaquetesPage() {
  return <GamePage game="wild-rift" tab="bundles" />;
}
