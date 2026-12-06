import GameBuyClient from "@/components/game/GameBuyClient";

// Pestaña "plus", en una página y sin nada elegido (plantilla de compra).
export const metadata = {
  title: "Roblox Plus — Roblox — KidStore",
  description: "Roblox Plus para tu cuenta al mejor precio. Activación en 10 min – 2 horas.",
};

export default function RobloxPlusPage() {
  return <GameBuyClient game="roblox" group="plus" slug={null} />;
}
