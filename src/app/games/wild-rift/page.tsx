import WildRiftBuyClient from "@/components/game/WildRiftBuyClient";

// Pestaña "Wild Cores": todas las cantidades en una página, sin ninguna elegida.
export const metadata = {
  title: "Wild Cores — Wild Rift — KidStore",
  description: "Recarga Wild Cores de League of Legends: Wild Rift al mejor precio. Cuentas LAN y LAS, entrega en 5–10 minutos y pago seguro.",
};

export default function WildRiftPage() {
  return <WildRiftBuyClient group="cores" slug={null} />;
}
