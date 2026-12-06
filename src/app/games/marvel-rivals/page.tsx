import MarvelRivalsBuyClient from "@/components/game/MarvelRivalsBuyClient";

export const metadata = {
  title: "Lattices — Marvel Rivals — KidStore",
  description: "Recarga Lattices de Marvel Rivals solo con tu UID, sin contraseña. Cualquier región, entrega en minutos.",
};

export default function MarvelRivalsPage() {
  return <MarvelRivalsBuyClient slug={null} />;
}
