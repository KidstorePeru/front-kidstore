import GameBuyClient from "@/components/game/GameBuyClient";
import { pageMetadata } from "@/lib/seo";

// Página de Brawl Stars: primera pestaña, en una página y sin nada elegido (plantilla de compra).
export const metadata = pageMetadata({
  title: "Gemas — Brawl Stars — KidStore",
  description: "Recarga Gemas de Brawl Stars en soles. Entramos a tu cuenta con un código, sin contraseña. Entrega en minutos y pago seguro.",
  path: "/games/brawl-stars",
});

export default function BrawlStarsPage() {
  return <GameBuyClient game="brawl" group="gemas" slug={null} />;
}
