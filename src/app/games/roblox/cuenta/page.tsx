import GameBuyClient from "@/components/game/GameBuyClient";
import { pageMetadata } from "@/lib/seo";

// Pestaña "cuenta", en una página y sin nada elegido (plantilla de compra).
export const metadata = pageMetadata({
  title: "Robux vía cuenta — Roblox — KidStore",
  description: "Robux entrando a tu cuenta de Roblox, desde 80 hasta 10.000. El acceso va cifrado y se borra al terminar.",
  path: "/games/roblox/cuenta",
});

export default function RobloxCuentaPage() {
  return <GameBuyClient game="roblox" group="cuenta" slug={null} />;
}
