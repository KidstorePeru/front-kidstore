import GameBuyClient from "@/components/game/GameBuyClient";
import { pageMetadata } from "@/lib/seo";

// Pestaña "plus", en una página y sin nada elegido (plantilla de compra).
export const metadata = pageMetadata({
  title: "Roblox Plus — Roblox — KidStore",
  description: "Roblox Plus para tu cuenta al mejor precio. Activación en 10 min – 2 horas.",
  path: "/games/roblox/plus",
});

export default function RobloxPlusPage() {
  return <GameBuyClient game="roblox" group="plus" slug={null} />;
}
