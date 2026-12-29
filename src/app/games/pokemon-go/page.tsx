import GamePage from "@/components/game/GamePage";
import { tabMetadata } from "@/lib/gamePages";

export const generateMetadata = () => tabMetadata("pokemon-go", "coins");

export default function PokemonGoPage() {
  return <GamePage game="pokemon-go" tab="coins" />;
}
