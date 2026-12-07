import GameBuyClient from "@/components/game/GameBuyClient";
import { pageMetadata } from "@/lib/seo";

// Página de Wuthering Waves: primera pestaña, en una página y sin nada elegido (plantilla de compra).
export const metadata = pageMetadata({
  title: "Lunita — Wuthering Waves — KidStore",
  description: "Recarga Lunita de Wuthering Waves al mejor precio: por cuenta o solo con tu UID. Entrega en minutos.",
  path: "/games/wuthering-waves",
});

export default function WutheringWavesPage() {
  return <GameBuyClient game="wuwa" group="lunita" slug={null} />;
}
