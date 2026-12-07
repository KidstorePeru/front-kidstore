import GameBuyClient from "@/components/game/GameBuyClient";
import { pageMetadata } from "@/lib/seo";

// Pestaña "pases", en una página y sin nada elegido (plantilla de compra).
export const metadata = pageMetadata({
  title: "Inter-Knot Membership — Zenless Zone Zero — KidStore",
  description: "Inter-Knot Membership de Zenless Zone Zero al mejor precio. Entrega en minutos.",
  path: "/games/zenless-zone-zero/pases",
});

export default function ZenlessZoneZeroPasesPage() {
  return <GameBuyClient game="zzz" group="pases" slug={null} />;
}
