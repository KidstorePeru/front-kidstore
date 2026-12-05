import { Suspense } from "react";
import OrderTrackClient from "@/components/orders/OrderTrackClient";

// Seguimiento del pedido sin cuenta: /mi-pedido?c=<código>. El código lo da el servidor al
// guardar el pedido (pantalla final y correos). Página privada: no la indexan los buscadores.
export const metadata = {
  title: "Mi pedido — KidStore",
  description: "Estado de tu pedido en KidStore.",
  robots: { index: false, follow: false },
};

export default function MiPedidoPage() {
  return (
    <Suspense>
      <OrderTrackClient />
    </Suspense>
  );
}
