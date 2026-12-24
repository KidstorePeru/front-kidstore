import GameBuyClient from "@/components/game/GameBuyClient";
import { isVisible, tabKey } from "@/config/visibility";
import { pageMetadata } from "@/lib/seo";

// Pestaña "gamepass", en una página y sin nada elegido (plantilla de compra).
export const metadata = pageMetadata({
  title: "Robux por Gamepass — Roblox — KidStore",
  description: "Robux por Gamepass: creas un pase en Roblox, lo compramos y recibes tus Robux. Sin contraseña.",
  path: "/games/roblox/gamepass",
  noIndex: !isVisible(tabKey("roblox", "gamepass")), // en pausa: Google no la guarda (la página dice «No disponible por ahora»)
});

export default function RobloxGamepassPage() {
  return <GameBuyClient game="roblox" group="gamepass" slug={null} />;
}
