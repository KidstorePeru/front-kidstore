import GameBuyClient from "@/components/game/GameBuyClient";
import { pageMetadata } from "@/lib/seo";

// Página de Roblox: primera pestaña (solo con el usuario), en una página y sin nada elegido (plantilla de compra).
export const metadata = pageMetadata({
  title: "Robux — Roblox — KidStore",
  description: "Robux con solo tu usuario de Roblox, sin contraseña. Llegan en minutos y pagas con Yape, Plin, PayPal o Binance Pay.",
  path: "/games/roblox",
});

export default function RobloxPage() {
  return <GameBuyClient game="roblox" group="usuario" slug={null} />;
}
