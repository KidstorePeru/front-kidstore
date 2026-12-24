import GameBuyClient from "@/components/game/GameBuyClient";
import { pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata({
  title: "Brawl Pass — Brawl Stars — KidStore",
  description: "Brawl Pass, Brawl Pass Plus y Brawl Cup - Pro Pass de Brawl Stars en soles. Entrega en minutos y pago seguro.",
  path: "/games/brawl-stars/pases",
});

export default function BrawlStarsPassesPage() {
  return <GameBuyClient game="brawl" group="pases" slug={null} />;
}
