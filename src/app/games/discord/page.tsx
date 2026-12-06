import GameBuyClient from "@/components/game/GameBuyClient";

// Página de Discord: primera pestaña, en una página y sin nada elegido (plantilla de compra).
export const metadata = {
  title: "Discord Nitro — KidStore",
  description: "Discord Nitro al mejor precio. Entrega de 1 a 12 horas y pago seguro.",
};

export default function DiscordPage() {
  return <GameBuyClient game="discord" group="nitro" slug={null} />;
}
