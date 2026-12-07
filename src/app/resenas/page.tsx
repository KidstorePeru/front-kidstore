import ReviewsPageClient from "@/components/reviews/ReviewsPageClient";
import { pageMetadata } from "@/lib/seo";

// Todas las reseñas publicadas (por juego y por estrellas).
export const metadata = pageMetadata({
  title: "Reseñas de clientes — KidStore",
  description: "Reseñas reales de clientes de KidStore: calificación promedio, desglose de 5 a 1 estrellas y opiniones por juego.",
  path: "/resenas",
});

export default function ResenasPage() {
  return <ReviewsPageClient />;
}
