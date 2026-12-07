import { Suspense } from "react";
import AllGamesClient from "@/components/game/AllGamesClient";
import { pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata({
  title: "Todos los juegos — KidStore",
  description:
    "Explora el catálogo completo de recargas de KidStore: Fortnite, Roblox, Genshin Impact, " +
    "Wild Rift, Marvel Rivals y más. Entrega rápida y pago seguro.",
  path: "/games",
});

export default function AllGamesPage() {
  // AllGamesClient lee los filtros de la URL (useSearchParams).
  return (
    <Suspense>
      <AllGamesClient />
    </Suspense>
  );
}
