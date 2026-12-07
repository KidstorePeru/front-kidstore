import MarvelRivalsBuyClient from "@/components/game/MarvelRivalsBuyClient";
import { pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata({
  title: "Lattices — Marvel Rivals — KidStore",
  description: "Recarga Lattices de Marvel Rivals solo con tu UID, sin contraseña. Cualquier región, entrega en minutos.",
  path: "/games/marvel-rivals",
});

export default function MarvelRivalsPage() {
  return <MarvelRivalsBuyClient slug={null} />;
}
