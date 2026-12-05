import FortnitePaquetesClient from "@/components/game/FortnitePaquetesClient";

// Página de la pestaña "Paquetes": todos los paquetes, sin ninguno elegido.
export const metadata = {
  title: "Paquetes — Fortnite — KidStore",
  description: "Compra paquetes de Fortnite al mejor precio. Directo a tu cuenta, entrega en 5–10 minutos y pago seguro.",
};

export default function FortnitePaquetesPage() {
  return <FortnitePaquetesClient slug={null} />;
}
