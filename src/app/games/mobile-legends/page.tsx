import GameBuyClient from "@/components/game/GameBuyClient";
import { pageMetadata } from "@/lib/seo";

// Página de Mobile Legends: primera pestaña, en una página y sin nada elegido (plantilla de compra).
export const metadata = pageMetadata({
  title: "Diamantes — Mobile Legends — KidStore",
  description: "Recarga Diamantes de Mobile Legends con tu ID y tu Zone ID, sin contraseña. Entrega en minutos y pago seguro.",
  path: "/games/mobile-legends",
});

export default function MobileLegendsPage() {
  return <GameBuyClient game="mlbb" group="diamantes" slug={null} />;
}
