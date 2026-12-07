import PokemonGoBuyClient from "@/components/game/PokemonGoBuyClient";
import { pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata({
  title: "Pokémonedas — Pokémon GO — KidStore",
  description: "Recarga Pokémonedas de Pokémon GO al mejor precio. Cuentas de cualquier región, entrega en minutos y pago seguro.",
  path: "/games/pokemon-go",
});

export default function PokemonGoPage() {
  return <PokemonGoBuyClient group="coins" slug={null} />;
}
