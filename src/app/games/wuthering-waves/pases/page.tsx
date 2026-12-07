import GameBuyClient from "@/components/game/GameBuyClient";
import { pageMetadata } from "@/lib/seo";

// Pestaña "pases", en una página y sin nada elegido (plantilla de compra).
export const metadata = pageMetadata({
  title: "Suscripción Mensual — Wuthering Waves — KidStore",
  description: "Suscripción Mensual de Wuthering Waves al mejor precio. Entrega en minutos.",
  path: "/games/wuthering-waves/pases",
});

export default function WutheringWavesPasesPage() {
  return <GameBuyClient game="wuwa" group="pases" slug={null} />;
}
