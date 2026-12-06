import GameBuyClient from "@/components/game/GameBuyClient";

// Página de Honkai: Star Rail: primera pestaña, en una página y sin nada elegido (plantilla de compra).
export const metadata = {
  title: "Esquirlas Oníricas — Honkai: Star Rail — KidStore",
  description: "Recarga Esquirlas Oníricas de Honkai: Star Rail al mejor precio. Todos los servidores, entrega en minutos.",
};

export default function HonkaiStarRailPage() {
  return <GameBuyClient game="hsr" group="esquirla" slug={null} />;
}
