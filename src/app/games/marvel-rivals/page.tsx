import GamePage from "@/components/game/GamePage";
import { tabMetadata } from "@/lib/gamePages";

export const generateMetadata = () => tabMetadata("marvel-rivals", "lattices");

export default function MarvelRivalsPage() {
  return <GamePage game="marvel-rivals" tab="lattices" />;
}
