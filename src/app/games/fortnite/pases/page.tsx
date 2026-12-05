import FortnitePasesClient from "@/components/game/FortnitePasesClient";

// Página de la pestaña "Pases": pases de temporada (regalo) y Club de Fortnite, sin nada elegido.
export const metadata = {
  title: "Pases y Club — Fortnite — KidStore",
  description: "Pases de Fortnite como regalo en el juego y el Club de Fortnite al mejor precio. Pago seguro.",
};

export default function FortnitePasesPage() {
  return <FortnitePasesClient slug={null} />;
}
