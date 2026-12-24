import GameBuyClient from "@/components/game/GameBuyClient";
import { pageMetadata } from "@/lib/seo";

// Pestaña "pases", en una página y sin nada elegido (plantilla de compra).
export const metadata = pageMetadata({
  title: "Pase Booyah y tarjetas — Free Fire — KidStore",
  description: "Pase Booyah, Tarjeta Semanal y Tarjeta Mensual de Free Fire con tu ID de jugador, sin contraseña. Cuentas de Latinoamérica, entrega en minutos.",
  path: "/games/free-fire/pases",
});

export default function FreeFirePasesPage() {
  return <GameBuyClient game="freefire" group="pases" slug={null} />;
}
