import GameBuyClient from "@/components/game/GameBuyClient";

// Pestaña "pases", en una página y sin nada elegido (plantilla de compra).
export const metadata = {
  title: "Suscripción Mensual — Wuthering Waves — KidStore",
  description: "Suscripción Mensual de Wuthering Waves al mejor precio. Entrega en minutos.",
};

export default function WutheringWavesPasesPage() {
  return <GameBuyClient game="wuwa" group="pases" slug={null} />;
}
