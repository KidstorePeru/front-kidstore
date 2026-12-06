import GameBuyClient from "@/components/game/GameBuyClient";

// Página de Genshin Impact: primera pestaña, en una página y sin nada elegido (plantilla de compra).
export const metadata = {
  title: "Cristales de Génesis — Genshin Impact — KidStore",
  description: "Recarga Cristales de Génesis de Genshin Impact al mejor precio. Todos los servidores, entrega en minutos y pago seguro.",
};

export default function GenshinImpactPage() {
  return <GameBuyClient game="genshin" group="cristales" slug={null} />;
}
