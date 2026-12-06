import PokemonGoBuyClient from "@/components/game/PokemonGoBuyClient";

export const metadata = {
  title: "Pokémonedas — Pokémon GO — KidStore",
  description: "Recarga Pokémonedas de Pokémon GO al mejor precio. Cuentas de cualquier región, entrega en minutos y pago seguro.",
};

export default function PokemonGoPage() {
  return <PokemonGoBuyClient group="coins" slug={null} />;
}
