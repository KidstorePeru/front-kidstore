import PokemonGoBuyClient from "@/components/game/PokemonGoBuyClient";
import { isVisible, tabKey } from "@/config/visibility";
import { pageMetadata } from "@/lib/seo";

// Pestaña "Entradas": entradas de eventos en una página, sin ninguna elegida.
export const metadata = pageMetadata({
  title: "Entradas — Pokémon GO — KidStore",
  description: "Entradas de eventos de Pokémon GO en soles. Las activamos en tu cuenta, entrega en minutos.",
  path: "/games/pokemon-go/entradas",
  noIndex: !isVisible(tabKey("pokemon-go", "entradas")), // sin eventos a la venta: Google no la guarda (la página lleva al juego)
});

export default function PokemonGoEntradasPage() {
  return <PokemonGoBuyClient group="entradas" slug={null} />;
}
