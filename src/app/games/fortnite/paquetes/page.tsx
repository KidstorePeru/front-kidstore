import FortnitePaquetesClient from "@/components/game/FortnitePaquetesClient";
import { fortniteClock } from "@/data/fortnite";
import { pageMetadata } from "@/lib/seo";

// Se regenera cada hora: así sale ya con las ofertas y los retiros del momento.
export const revalidate = 3600;

// Página de la pestaña "Paquetes": todos los paquetes, sin ninguno elegido.
export const metadata = pageMetadata({
  title: "Paquetes — Fortnite — KidStore",
  description: "Compra paquetes de Fortnite en soles. Directo a tu cuenta, entrega en 5–10 minutos y pago seguro.",
  path: "/games/fortnite/paquetes",
  game: "fortnite",
});

export default function FortnitePaquetesPage() {
  return <FortnitePaquetesClient slug={null} clock={fortniteClock()} />;
}
