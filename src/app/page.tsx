import HomePageClient from "@/components/home/HomePageClient";
import { pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata({
  title: "KidStore — Recarga tus juegos favoritos al mejor precio",
  description:
    "Recarga V-Bucks, Robux, Cristales Génesis, Wild Cores y más al mejor precio de Perú. " +
    "Entrega rápida y pago 100% seguro.",
  path: "/",
});

export default function HomePage() {
  return <HomePageClient />;
}
