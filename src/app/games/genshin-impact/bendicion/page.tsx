import GameBuyClient from "@/components/game/GameBuyClient";

// Pestaña "bendicion", en una página y sin nada elegido (plantilla de compra).
export const metadata = {
  title: "Bendición Welkin — Genshin Impact — KidStore",
  description: "Bendición de la Luna Welkin para Genshin Impact al mejor precio. Entrega en minutos.",
};

export default function GenshinImpactBendicionPage() {
  return <GameBuyClient game="genshin" group="bendicion" slug={null} />;
}
