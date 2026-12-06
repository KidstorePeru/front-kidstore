import GameBuyClient from "@/components/game/GameBuyClient";

// Página de Zenless Zone Zero: primera pestaña, en una página y sin nada elegido (plantilla de compra).
export const metadata = {
  title: "Fotogramas — Zenless Zone Zero — KidStore",
  description: "Recarga Fotogramas (Monochrome) de Zenless Zone Zero al mejor precio. Servidor América, entrega en minutos.",
};

export default function ZenlessZoneZeroPage() {
  return <GameBuyClient game="zzz" group="fotogramas" slug={null} />;
}
