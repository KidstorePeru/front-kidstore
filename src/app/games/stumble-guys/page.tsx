import GameBuyClient from "@/components/game/GameBuyClient";
import { pageMetadata } from "@/lib/seo";

// Página de Stumble Guys: primera pestaña, en una página y sin nada elegido (plantilla de compra).
export const metadata = pageMetadata({
  title: "Gemas — Stumble Guys — KidStore",
  description: "Recarga Gemas de Stumble Guys con tu ID de usuario, sin contraseña. Entrega en minutos y pago seguro.",
  path: "/games/stumble-guys",
});

export default function StumbleGuysPage() {
  return <GameBuyClient game="stumbleguys" group="gemas" slug={null} />;
}
