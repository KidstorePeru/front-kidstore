import PokemonGoBuyClient from "@/components/game/PokemonGoBuyClient";
import { pageMetadata } from "@/lib/seo";

// Pestaña "Pases": todos los pases en una página, sin ninguno elegido.
export const metadata = pageMetadata({
  title: "Pases — Pokémon GO — KidStore",
  description: "Pases de Pokémon GO (GO Deluxe, Paquete de iniciación) al mejor precio. Entrega en minutos y pago seguro.",
  path: "/games/pokemon-go/pases",
});

export default function PokemonGoPasesPage() {
  return <PokemonGoBuyClient group="pases" slug={null} />;
}
