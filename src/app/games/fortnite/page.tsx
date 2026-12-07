import FortnitePageClient from "@/components/game/FortnitePageClient";
import { pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata({
  title: "Fortnite — KidStore",
  description: "V-Bucks, pases y paquetes de Fortnite al mejor precio. Entrega rápida.",
  path: "/games/fortnite",
});

export default function FortnitePage() {
  return <FortnitePageClient />;
}
