import GameBuyClient from "@/components/game/GameBuyClient";
import { pageMetadata } from "@/lib/seo";

// Página de Free Fire: primera pestaña, en una página y sin nada elegido (plantilla de compra).
export const metadata = pageMetadata({
  title: "Diamantes — Free Fire — KidStore",
  description: "Recarga Diamantes de Free Fire con tu ID de jugador, sin contraseña. Cuentas de Latinoamérica, entrega en minutos y pago seguro.",
  path: "/games/free-fire",
});

export default function FreeFirePage() {
  return <GameBuyClient game="freefire" group="diamantes" slug={null} />;
}
