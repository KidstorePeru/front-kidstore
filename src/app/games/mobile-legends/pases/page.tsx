import GameBuyClient from "@/components/game/GameBuyClient";
import { pageMetadata } from "@/lib/seo";

// Pestaña "pases", en una página y sin nada elegido (plantilla de compra).
export const metadata = pageMetadata({
  title: "Pase Semanal de Diamantes — Mobile Legends — KidStore",
  description: "Pase Semanal de Diamantes de Mobile Legends con tu ID y tu Zone ID, sin contraseña. Entrega en minutos.",
  path: "/games/mobile-legends/pases",
});

export default function MobileLegendsPasesPage() {
  return <GameBuyClient game="mlbb" group="pases" slug={null} />;
}
