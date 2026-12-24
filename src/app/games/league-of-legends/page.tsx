import GameBuyClient from "@/components/game/GameBuyClient";
import { pageMetadata } from "@/lib/seo";

// Página de League of Legends: primera pestaña, en una página y sin nada elegido (plantilla de compra).
export const metadata = pageMetadata({
  title: "RP — League of Legends — KidStore",
  description: "Recarga RP de League of Legends en soles para cuentas de LAN y LAS. Entrega en minutos y pago seguro.",
  path: "/games/league-of-legends",
});

export default function LeagueOfLegendsPage() {
  return <GameBuyClient game="lol" group="rp" slug={null} />;
}
