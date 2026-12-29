import AllGamesClient from "@/components/game/AllGamesClient";
import { VisibilityFromServer } from "@/context/VisibilityContext";
import { pageMetadata } from "@/lib/seo";
import { siteConfig } from "@/lib/siteConfig";

export const metadata = pageMetadata({
  title: "Todos los juegos para recargar en soles | KidStore",
  description:
    "Elige tu juego y recarga en soles: Roblox, Free Fire, Mobile Legends, LoL, " +
    "Genshin Impact, Fortnite y más. Paga con Yape, Plin o transferencia.",
  path: "/games",
});

export default async function AllGamesPage() {
  return <VisibilityFromServer initial={await siteConfig()}><AllGamesClient /></VisibilityFromServer>;
}
