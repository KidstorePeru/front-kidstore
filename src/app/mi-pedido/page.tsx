import { Suspense } from "react";
import type { Metadata, Viewport } from "next";
import OrderShell from "@/components/orders/OrderShell";
import OrderSkeleton, { NoScript } from "@/components/orders/OrderSkeleton";
import OrderTrackClient from "@/components/orders/OrderTrackClient";

// Seguimiento del pedido sin cuenta: /mi-pedido?c=<código>. El código lo da el servidor al
// guardar el pedido (pantalla final y correos). Página privada: no la indexan los buscadores.
export const metadata: Metadata = {
  title: "Mi pedido — KidStore",
  description: "Estado de tu pedido en KidStore.",
  robots: { index: false, follow: false },
  manifest: "/mi-pedido/app.webmanifest",
  appleWebApp: { capable: true, title: "KidStore", statusBarStyle: "default" },
};

// Instalada en el iPhone, la caja de escribir queda por encima de la franja de gestos.
export const viewport: Viewport = { viewportFit: "cover" };

export default function MiPedidoPage() {
  return (
    <OrderShell>
      <NoScript />
      {/* El código va en la dirección: hasta que el navegador la lee se ve la forma de la página, no un hueco. */}
      <Suspense fallback={<OrderSkeleton />}><OrderTrackClient /></Suspense>
    </OrderShell>
  );
}
