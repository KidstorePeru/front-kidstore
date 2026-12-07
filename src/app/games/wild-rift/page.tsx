import WildRiftBuyClient from "@/components/game/WildRiftBuyClient";
import { pageMetadata } from "@/lib/seo";

// Pestaña "Wild Cores": todas las cantidades en una página, sin ninguna elegida.
export const metadata = pageMetadata({
  title: "Wild Cores — Wild Rift — KidStore",
  description: "Recarga Wild Cores de League of Legends: Wild Rift al mejor precio. Cuentas LAN y LAS, entrega en 5–10 minutos y pago seguro.",
  path: "/games/wild-rift",
});

export default function WildRiftPage() {
  return <WildRiftBuyClient group="cores" slug={null} />;
}
