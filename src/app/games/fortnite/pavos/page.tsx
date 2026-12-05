import FortnitePavosClient from "@/components/game/FortnitePavosClient";

// Página de la pestaña "Recarga de Pavos": todas las cantidades, sin ninguna elegida.
export const metadata = {
  title: "Recarga de pavos — Fortnite — KidStore",
  description: "Recarga pavos (V-Bucks) de Fortnite al mejor precio. Directo a tu cuenta, entrega en 5–10 minutos y pago seguro.",
};

export default function FortnitePavosPage() {
  return <FortnitePavosClient slug={null} />;
}
