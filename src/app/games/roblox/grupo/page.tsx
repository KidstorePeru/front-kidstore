import GameBuyClient from "@/components/game/GameBuyClient";

// Pestaña "grupo", en una página y sin nada elegido (plantilla de compra).
export const metadata = {
  title: "Robux vía grupo — Roblox — KidStore",
  description: "Robux vía grupo, sin contraseña: solo tu usuario de Roblox (requisito: 14 días en el grupo).",
};

export default function RobloxGrupoPage() {
  return <GameBuyClient game="roblox" group="grupo" slug={null} />;
}
