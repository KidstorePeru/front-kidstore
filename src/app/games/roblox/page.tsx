import GameBuyClient from "@/components/game/GameBuyClient";

// Página de Roblox: primera pestaña, en una página y sin nada elegido (plantilla de compra).
export const metadata = {
  title: "Robux — Roblox — KidStore",
  description: "Robux para tu cuenta de Roblox al mejor precio. Pago seguro.",
};

export default function RobloxPage() {
  return <GameBuyClient game="roblox" group="cuenta" slug={null} />;
}
