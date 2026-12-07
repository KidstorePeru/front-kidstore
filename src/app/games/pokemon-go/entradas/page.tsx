import PokemonGoBuyClient from "@/components/game/PokemonGoBuyClient";
import { pageMetadata } from "@/lib/seo";

// Pestaña "Entradas": entradas de eventos en una página, sin ninguna elegida.
export const metadata = pageMetadata({
  title: "Entradas — Pokémon GO — KidStore",
  description: "Entradas de eventos de Pokémon GO al mejor precio. Las activamos en tu cuenta, entrega en minutos.",
  path: "/games/pokemon-go/entradas",
});

export default function PokemonGoEntradasPage() {
  return <PokemonGoBuyClient group="entradas" slug={null} />;
}
