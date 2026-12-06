import GameBuyClient from "@/components/game/GameBuyClient";

// Página de Honor of Kings: primera pestaña, en una página y sin nada elegido (plantilla de compra).
export const metadata = {
  title: "Tokens — Honor of Kings — KidStore",
  description: "Recarga Tokens de Honor of Kings con tu ID de jugador, sin contraseña. Entrega en minutos y pago seguro.",
};

export default function HonorofKingsPage() {
  return <GameBuyClient game="hok" group="tokens" slug={null} />;
}
