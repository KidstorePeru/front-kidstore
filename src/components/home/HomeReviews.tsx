"use client";
// Inicio → reseñas de toda la tienda: promedio, barras 5-4-3-2-1 (cada barra lleva a /resenas filtrado)
// y las reseñas con más prioridad (destacadas → más estrellas → con comentario o captura → recientes).
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, BadgeCheck } from "lucide-react";
import { ReviewCard, ReviewSummary, ReviewZoom } from "@/components/reviews/ReviewParts";
import { useReviews, type PublicReview } from "@/lib/reviews";

export default function HomeReviews({ EN }: { EN: boolean }) {
  const data = useReviews({ limit: 3 });
  const router = useRouter();
  const [zoom, setZoom] = useState<PublicReview | null>(null);
  if (!data || data.stats.count === 0) return null;

  return (
    <section className="py-8 season-section" aria-labelledby="home-reviews">
      <div className="flex items-end justify-between gap-3 flex-wrap mb-5">
        <div>
          <h2 id="home-reviews" className="section-title">{EN ? "What our customers say" : "Lo que dicen nuestros clientes"}</h2>
          <p className="text-xs mt-1 flex items-center gap-1" style={{ color: "var(--text-subtle)" }}>
            <BadgeCheck size={13} style={{ color: "#059669" }} />
            {EN ? "Real reviews from delivered orders" : "Reseñas reales de pedidos entregados"}
          </p>
        </div>
        <Link href="/resenas" className="arrow-link text-xs font-semibold hover:opacity-80" style={{ color: "var(--primary)" }}>
          {EN ? "See all reviews" : "Ver todas las reseñas"} <span>→</span>
        </Link>
      </div>
      <div className="grid gap-4 lg:grid-cols-[360px_minmax(0,1fr)] items-start">
        <div className="rounded-2xl p-5" style={{ background: "var(--card)", border: "1px solid var(--border)" }}>
          <ReviewSummary stats={data.stats} EN={EN} compact onPick={(n) => router.push(n ? `/resenas?estrellas=${n}` : "/resenas")} />
          <Link href="/resenas" className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold hover:underline" style={{ color: "var(--primary)" }}>
            {EN ? "Read reviews by game" : "Leer reseñas por juego"} <ArrowRight size={14} />
          </Link>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {data.reviews.map((r) => <ReviewCard key={r.id} r={r} EN={EN} onZoom={setZoom} showGame />)}
        </div>
      </div>
      <ReviewZoom r={zoom} EN={EN} onClose={() => setZoom(null)} />
    </section>
  );
}
