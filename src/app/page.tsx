import HomePageClient from "@/components/home/HomePageClient";
import { fortniteClock } from "@/data/fortnite";
import { firstReviews } from "@/lib/reviewsServer";
import { pageMetadata } from "@/lib/seo";

// Se rehace cada 5 minutos: así llega ya con las ofertas con fecha y las reseñas del momento.
export const revalidate = 300;

export const metadata = pageMetadata({
  title: "KidStore — Recarga tus juegos favoritos al mejor precio",
  description:
    "Recarga V-Bucks, Robux, Cristales de Génesis, Wild Cores y más al mejor precio de Perú. " +
    "Entrega rápida y pago 100% seguro.",
  path: "/",
});

export default async function HomePage() {
  return <HomePageClient clock={fortniteClock()} reviews={await firstReviews(3)} />;
}
