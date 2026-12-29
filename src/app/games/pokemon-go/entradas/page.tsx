import GamePage from "@/components/game/GamePage";
import { tabMetadata } from "@/lib/gamePages";

// Pestaña "Entradas": entradas de eventos en una página, sin ninguna elegida.
export const generateMetadata = () => tabMetadata("pokemon-go", "entradas");

export default function PokemonGoEntradasPage() {
  return <GamePage game="pokemon-go" tab="entradas" />;
}
