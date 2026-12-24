"use client";
// Reseñas de un juego (dic 2026): en cada página de juego solo salen las reseñas de pedidos de ese
// juego (una reseña de pavos no sale en Pokémon GO). Arriba, el promedio y las barras 5-4-3-2-1
// (tocar una barra filtra). Si el juego aún no tiene reseñas, se muestra un aviso con el promedio
// de toda la tienda y el enlace a /resenas.
import { useState } from "react";
import Link from "next/link";
import { ArrowRight, BadgeCheck, MessageSquareHeart } from "lucide-react";
import { AvgStars, ReviewCard, ReviewSummary, ReviewZoom } from "./ReviewParts";
import { countLabel, reviewsHref, useReviews, type PublicReview } from "@/lib/reviews";

export default function CustomerReviews({ EN, game, gameName }: { EN: boolean; game: string; gameName: string }) {
  const [rating, setRating] = useState<number | null>(null);
  const [zoom, setZoom] = useState<PublicReview | null>(null);
  const data = useReviews({ game, rating, limit: 10 });
  const empty = data !== null && data !== false && data.stats.count === 0;
  const global = useReviews({ limit: 1, skip: !empty });

  if (!data) return null; // cargando o sin servidor: no se muestra nada

  if (empty) {
    return (
      <section id="resenas" aria-labelledby="reviews-title" className="panel scroll-mt-40 p-5 sm:p-6">
        <div className="flex items-start gap-3.5">
          <span className="flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-xl bg-warn-soft text-warn">
            <MessageSquareHeart size={21} aria-hidden />
          </span>
          <div className="min-w-0">
            <h2 id="reviews-title" className="text-lg font-semibold text-ink">{EN ? `${gameName} reviews` : `Reseñas de ${gameName}`}</h2>
            <p className="mt-1 text-sm leading-relaxed text-muted">
              {EN
                ? `There are no published reviews for ${gameName} yet. After your purchase you can leave yours from "My order".`
                : `Todavía no hay reseñas publicadas de ${gameName}. Después de tu compra podrás dejar la tuya desde «Mi pedido».`}
            </p>
            {global && global.stats.count > 0 && (
              <Link href={reviewsHref()} className="mt-2 inline-flex min-h-11 flex-wrap items-center gap-x-2 gap-y-1 text-sm font-semibold text-primary hover:underline">
                <span className="inline-flex items-center gap-2 text-ink"><AvgStars value={global.stats.avg} size={15} /> {global.stats.avg.toFixed(1)}</span>
                <span className="inline-flex items-center gap-1.5">{countLabel(global.stats.count, EN)} {EN ? "across the store" : "en toda la tienda"} <ArrowRight size={15} aria-hidden /></span>
              </Link>
            )}
          </div>
        </div>
      </section>
    );
  }

  return (
    <section id="resenas" aria-labelledby="reviews-title" className="panel scroll-mt-40 p-5 sm:p-6">
      <div className="mb-4">
        <h2 id="reviews-title" className="text-lg font-semibold text-ink sm:text-xl">{EN ? `${gameName} reviews` : `Reseñas de ${gameName}`}</h2>
        <p className="mt-1 flex items-center gap-1.5 text-[13px] text-muted">
          <BadgeCheck size={15} className="flex-shrink-0 text-ok" aria-hidden />
          {EN ? "Real reviews from verified orders of this game" : "Reseñas reales de pedidos verificados de este juego"}
        </p>
      </div>

      <ReviewSummary stats={data.stats} EN={EN} active={rating} onPick={setRating} />

      {rating && (
        <p className="mt-3 text-sm text-muted" role="status">
          {EN ? `Showing ${rating}-star reviews.` : `Mostrando reseñas de ${rating} estrellas.`}{" "}
          <button type="button" className="min-h-11 font-semibold text-primary underline lg:min-h-8" onClick={() => setRating(null)}>{EN ? "Show all" : "Ver todas"}</button>
        </p>
      )}

      <div className="relative -mx-1 mt-4 flex snap-x snap-mandatory gap-3 overflow-x-auto px-1 pb-2">
        {data.reviews.map((r) => (
          <ReviewCard key={r.id} r={r} EN={EN} onZoom={setZoom} photo="thumb" className="w-[272px] flex-shrink-0 snap-start sm:w-[300px]" />
        ))}
      </div>

      <div className="mt-2 flex flex-wrap items-center justify-between gap-x-4 text-sm">
        <Link href={reviewsHref(game)} className="inline-flex min-h-11 items-center gap-1.5 font-bold text-primary hover:underline">
          {EN ? `See all ${gameName} reviews` : `Ver todas las reseñas de ${gameName}`} <ArrowRight size={15} aria-hidden />
        </Link>
        <Link href={reviewsHref()} className="inline-flex min-h-11 items-center text-[13px] text-muted hover:underline">
          {EN ? "Reviews of the whole store" : "Reseñas de toda la tienda"}
        </Link>
      </div>

      <ReviewZoom r={zoom} EN={EN} onClose={() => setZoom(null)} />
    </section>
  );
}
