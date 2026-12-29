import FortnitePasesClient from "@/components/game/FortnitePasesClient";
import { VisibilityFromServer } from "@/context/VisibilityContext";
import { pageMetadata } from "@/lib/seo";
import { siteConfig } from "@/lib/siteConfig";

// Página de la pestaña "Pases": pases de temporada (regalo) y Club de Fortnite, sin nada elegido.
export const metadata = pageMetadata({
  title: "Pases y Club — Fortnite — KidStore",
  description: "Pases de Fortnite como regalo en el juego y el Club de Fortnite en soles. Pago seguro.",
  path: "/games/fortnite/pases",
  game: "fortnite",
});

export default async function FortnitePasesPage() {
  return <VisibilityFromServer initial={await siteConfig()}><FortnitePasesClient slug={null} /></VisibilityFromServer>;
}
