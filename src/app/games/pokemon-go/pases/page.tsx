import PokemonGoBuyClient from "@/components/game/PokemonGoBuyClient";

// Pestaña "Pases": todos los pases en una página, sin ninguno elegido.
export const metadata = {
  title: "Pases — Pokémon GO — KidStore",
  description: "Pases de Pokémon GO (GO Deluxe, Iniciación) al mejor precio. Entrega en minutos y pago seguro.",
};

export default function PokemonGoPasesPage() {
  return <PokemonGoBuyClient group="pases" slug={null} />;
}
