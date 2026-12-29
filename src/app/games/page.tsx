import AllGamesClient from "@/components/game/AllGamesClient";
import { pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata({
  title: "Todos los juegos para recargar en soles | KidStore",
  description:
    "Elige tu juego y recarga en soles: Roblox, Free Fire, Mobile Legends, League of Legends, " +
    "Genshin Impact, Fortnite y más. Paga con Yape, Plin o transferencia.",
  path: "/games",
});

export default function AllGamesPage() {
  return <AllGamesClient />;
}
