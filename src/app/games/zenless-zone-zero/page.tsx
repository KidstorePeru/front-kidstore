import GameBuyClient from "@/components/game/GameBuyClient";
import { pageMetadata } from "@/lib/seo";

// Página de Zenless Zone Zero: primera pestaña, en una página y sin nada elegido (plantilla de compra).
export const metadata = pageMetadata({
  title: "Fotogramas — Zenless Zone Zero — KidStore",
  description: "Recarga Fotogramas (Monochrome) de Zenless Zone Zero al mejor precio. Servidor América, entrega en minutos.",
  path: "/games/zenless-zone-zero",
});

export default function ZenlessZoneZeroPage() {
  return <GameBuyClient game="zzz" group="fotogramas" slug={null} />;
}
