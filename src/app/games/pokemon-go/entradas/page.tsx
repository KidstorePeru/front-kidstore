import PokemonGoBuyClient from "@/components/game/PokemonGoBuyClient";

// Pestaña "Entradas": entradas de eventos en una página, sin ninguna elegida.
export const metadata = {
  title: "Entradas — Pokémon GO — KidStore",
  description: "Entradas de eventos de Pokémon GO al mejor precio. Las activamos en tu cuenta, entrega en minutos.",
};

export default function PokemonGoEntradasPage() {
  return <PokemonGoBuyClient group="entradas" slug={null} />;
}
