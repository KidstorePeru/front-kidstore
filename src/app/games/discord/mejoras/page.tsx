import GameBuyClient from "@/components/game/GameBuyClient";
import { pageMetadata } from "@/lib/seo";

// Pestaña "mejoras", en una página y sin nada elegido (plantilla de compra).
export const metadata = pageMetadata({
  title: "Mejoras de servidor — Discord — KidStore",
  description: "Mejoras (Server Boosts) x14 para tu servidor de Discord. Entrega de 1 a 12 horas.",
  path: "/games/discord/mejoras",
});

export default function DiscordMejorasPage() {
  return <GameBuyClient game="discord" group="mejoras" slug={null} />;
}
