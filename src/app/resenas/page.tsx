import ReviewsPageClient from "@/components/reviews/ReviewsPageClient";

// Todas las reseñas publicadas (por juego y por estrellas).
export const metadata = {
  title: "Reseñas de clientes — KidStore",
  description: "Reseñas reales de clientes de KidStore: calificación promedio, desglose de 5 a 1 estrellas y opiniones por juego.",
};

export default function ResenasPage() {
  return <ReviewsPageClient />;
}
