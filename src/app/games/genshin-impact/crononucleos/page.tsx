import GameBuyClient from "@/components/game/GameBuyClient";
import { pageMetadata } from "@/lib/seo";

// Pestaña "crononucleos", en una página y sin nada elegido (plantilla de compra).
export const metadata = pageMetadata({
  title: "Crononúcleos — Genshin Impact — KidStore",
  description: "Recarga Crononúcleos (Chronal Nexus) de Genshin Impact al mejor precio. Todos los servidores, entrega en minutos y pago seguro.",
  path: "/games/genshin-impact/crononucleos",
});

export default function GenshinImpactCrononucleosPage() {
  return <GameBuyClient game="genshin" group="crononucleos" slug={null} />;
}
