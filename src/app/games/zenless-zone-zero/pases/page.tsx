import GameBuyClient from "@/components/game/GameBuyClient";

// Pestaña "pases", en una página y sin nada elegido (plantilla de compra).
export const metadata = {
  title: "Inter-Knot Membership — Zenless Zone Zero — KidStore",
  description: "Inter-Knot Membership de Zenless Zone Zero al mejor precio. Entrega en minutos.",
};

export default function ZenlessZoneZeroPasesPage() {
  return <GameBuyClient game="zzz" group="pases" slug={null} />;
}
