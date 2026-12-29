import GamePage from "@/components/game/GamePage";
import { tabMetadata } from "@/lib/gamePages";

// Pestaña "Pases": todos los pases en una página, sin ninguno elegido.
export const generateMetadata = () => tabMetadata("pokemon-go", "pases");

export default function PokemonGoPasesPage() {
  return <GamePage game="pokemon-go" tab="pases" />;
}
