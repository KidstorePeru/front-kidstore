import GameBuyClient from "@/components/game/GameBuyClient";

// Pestaña "pases", en una página y sin nada elegido (plantilla de compra).
export const metadata = {
  title: "Pase del Expreso — Honkai: Star Rail — KidStore",
  description: "Pase de Suministros del Expreso de Honkai: Star Rail al mejor precio. Entrega en minutos.",
};

export default function HonkaiStarRailPasesPage() {
  return <GameBuyClient game="hsr" group="pases" slug={null} />;
}
