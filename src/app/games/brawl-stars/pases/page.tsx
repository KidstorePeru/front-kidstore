import GamePage from "@/components/game/GamePage";
import { tabMetadata } from "@/lib/gamePages";

export const generateMetadata = () => tabMetadata("brawl-stars", "pases");

export default function BrawlStarsPassesPage() {
  return <GamePage game="brawl-stars" tab="pases" />;
}
