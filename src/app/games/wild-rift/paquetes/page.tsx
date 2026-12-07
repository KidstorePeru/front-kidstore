import WildRiftBuyClient from "@/components/game/WildRiftBuyClient";
import { pageMetadata } from "@/lib/seo";

// Pestaña "Paquetes": todos los paquetes en una página, sin ninguno elegido.
export const metadata = pageMetadata({
  title: "Paquetes — Wild Rift — KidStore",
  description: "Paquetes de League of Legends: Wild Rift al mejor precio. Cuentas LAN y LAS, entrega en 5–10 minutos y pago seguro.",
  path: "/games/wild-rift/paquetes",
});

export default function WildRiftPaquetesPage() {
  return <WildRiftBuyClient group="bundles" slug={null} />;
}
