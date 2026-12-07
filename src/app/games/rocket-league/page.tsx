import GameBuyClient from "@/components/game/GameBuyClient";
import { pageMetadata } from "@/lib/seo";

// Página de Rocket League: primera pestaña, en una página y sin nada elegido (plantilla de compra).
export const metadata = pageMetadata({
  title: "Créditos — Rocket League — KidStore",
  description: "Créditos de Rocket League al mejor precio (región Turquía). Entrega en minutos y pago seguro.",
  path: "/games/rocket-league",
});

export default function RocketLeaguePage() {
  return <GameBuyClient game="rocketleague" group="creditos" slug={null} />;
}
