"use client";
// Portada → reseñas de toda la tienda: promedio, barras 5-4-3-2-1 (cada barra lleva a /resenas filtrado)
// y las reseñas con más prioridad (destacadas → más estrellas → con comentario o captura → recientes).
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, BadgeCheck } from "lucide-react";
import { ReviewCard, ReviewSummary, ReviewZoom } from "@/components/reviews/ReviewParts";
import { LinkIcon } from "@/components/ui/LinkPending";
import type { PublicReview, ReviewsResponse } from "@/lib/reviews";

export default function HomeReviews({ EN, data }: { EN: boolean; data: ReviewsResponse }) {
  const router = useRouter();
  const [zoom, setZoom] = useState<PublicReview | null>(null);

  return (
    <div className="mx-auto max-w-[1400px] px-4 py-10 lg:px-6 lg:py-14">
      <section className="season-section season-grid" aria-labelledby="home-reviews">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-x-6 gap-y-1">
          <div>
            <h2 id="home-reviews" className="section-title">{EN ? "What our customers say" : "Lo que dicen nuestros clientes"}</h2>
            <p className="mt-1.5 flex items-center gap-1.5 text-sm text-muted">
              <BadgeCheck size={16} className="flex-shrink-0 text-ok" aria-hidden />
              {EN ? "Real reviews from delivered orders" : "Reseñas reales de pedidos entregados"}
            </p>
          </div>
          <Link href="/resenas" className="inline-flex min-h-11 items-center gap-1.5 text-sm font-bold text-primary hover:underline">
            {EN ? "See all reviews" : "Ver todas las reseñas"} <LinkIcon size={15}><ArrowRight size={15} aria-hidden /></LinkIcon>
          </Link>
        </div>
        <div className="grid items-start gap-5 lg:grid-cols-[300px_minmax(0,1fr)] lg:gap-8">
          <ReviewSummary stats={data.stats} EN={EN} compact onPick={(n) => router.push(n ? `/resenas?estrellas=${n}` : "/resenas")} />
          <div className="relative -mx-4 flex snap-x snap-mandatory scroll-px-4 items-stretch gap-3 overflow-x-auto px-4 pb-1 [scrollbar-width:none] md:mx-0 md:grid md:grid-cols-3 md:items-start md:gap-4 md:overflow-visible md:px-0 [&::-webkit-scrollbar]:hidden">
            {data.reviews.map((r) => <ReviewCard key={r.id} r={r} EN={EN} onZoom={setZoom} showGame photo="thumb" className="w-[284px] flex-shrink-0 snap-start md:w-auto" />)}
          </div>
        </div>
        <ReviewZoom r={zoom} EN={EN} onClose={() => setZoom(null)} />
      </section>
    </div>
  );
}
