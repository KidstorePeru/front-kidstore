import ReviewsPageClient from "@/components/reviews/ReviewsPageClient";
import { firstReviews } from "@/lib/reviewsServer";
import { pageMetadata } from "@/lib/seo";

// Todas las reseñas publicadas (por juego y por estrellas). La primera página ya sale del servidor y se renueva cada 5 minutos.
export const revalidate = 300;

export const metadata = pageMetadata({
  title: "Reseñas de clientes — KidStore",
  description: "Reseñas reales de clientes de KidStore: calificación promedio, desglose de 5 a 1 estrellas y opiniones por juego.",
  path: "/resenas",
});

export default async function ResenasPage() {
  return <ReviewsPageClient initial={await firstReviews(12)} />;
}
