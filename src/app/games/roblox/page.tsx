import GameBuyClient from "@/components/game/GameBuyClient";
import { pageMetadata } from "@/lib/seo";

// Página de Roblox: primera pestaña, en una página y sin nada elegido (plantilla de compra).
export const metadata = pageMetadata({
  title: "Robux — Roblox — KidStore",
  description: "Robux para tu cuenta de Roblox al mejor precio. Pago seguro.",
  path: "/games/roblox",
});

export default function RobloxPage() {
  return <GameBuyClient game="roblox" group="cuenta" slug={null} />;
}
