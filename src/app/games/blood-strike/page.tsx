import GameBuyClient from "@/components/game/GameBuyClient";
import { pageMetadata } from "@/lib/seo";

// Página de Blood Strike: primera pestaña, en una página y sin nada elegido (plantilla de compra).
export const metadata = pageMetadata({
  title: "Oro — Blood Strike — KidStore",
  description: "Recarga Oro de Blood Strike con tu ID de jugador, sin contraseña. Entrega en minutos y pago seguro.",
  path: "/games/blood-strike",
});

export default function BloodStrikePage() {
  return <GameBuyClient game="bloodstrike" group="oro" slug={null} />;
}
