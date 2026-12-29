import FortnitePavosClient from "@/components/game/FortnitePavosClient";
import { pageMetadata } from "@/lib/seo";

// Página de la pestaña "Recarga de Pavos": todas las cantidades, sin ninguna elegida.
export const metadata = pageMetadata({
  title: "Recarga de pavos — Fortnite — KidStore",
  description: "Recarga pavos (V-Bucks) de Fortnite en soles. Directo a tu cuenta, entrega en 5–10 minutos y pago seguro.",
  path: "/games/fortnite/pavos",
  game: "fortnite",
});

export default function FortnitePavosPage() {
  return <FortnitePavosClient slug={null} />;
}
