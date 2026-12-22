import GameBuyClient from "@/components/game/GameBuyClient";
import { pageMetadata } from "@/lib/seo";

// Página de Roblox: primera pestaña (solo con el usuario), en una página y sin nada elegido (plantilla de compra).
export const metadata = pageMetadata({
  title: "Robux — Roblox — KidStore",
  description: "De 10 a 5.000 Robux con solo tu usuario de Roblox, sin contraseña (cuentas de 18 años o más con verificación en dos pasos). Paga con Yape, Plin, PayPal o Binance Pay.",
  path: "/games/roblox",
});

export default function RobloxPage() {
  return <GameBuyClient game="roblox" group="usuario" slug={null} />;
}
