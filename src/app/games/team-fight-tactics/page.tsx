import GameBuyClient from "@/components/game/GameBuyClient";

// Página de Teamfight Tactics: primera pestaña, en una página y sin nada elegido (plantilla de compra).
export const metadata = {
  title: "TFT Coins — Teamfight Tactics — KidStore",
  description: "Recarga TFT Coins de Teamfight Tactics al mejor precio. Entrega en minutos y pago seguro.",
};

export default function TeamfightTacticsPage() {
  return <GameBuyClient game="tft" group="coins" slug={null} />;
}
