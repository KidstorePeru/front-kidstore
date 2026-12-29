import FortnitePasesClient from "@/components/game/FortnitePasesClient";
import { pageMetadata } from "@/lib/seo";

// Página de la pestaña "Pases": pases de temporada (regalo) y Club de Fortnite, sin nada elegido.
export const metadata = pageMetadata({
  title: "Pases y Club — Fortnite — KidStore",
  description: "Pases de Fortnite como regalo en el juego y el Club de Fortnite en soles. Pago seguro.",
  path: "/games/fortnite/pases",
  game: "fortnite",
});

export default function FortnitePasesPage() {
  return <FortnitePasesClient slug={null} />;
}
