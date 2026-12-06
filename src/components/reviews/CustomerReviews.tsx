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
      <section id="resenas" aria-labelledby="reviews-title" className="rounded-2xl p-5 sm:p-6 scroll-mt-40"
        style={{ background: "var(--card)", border: "1px solid var(--border)" }}>
        <div className="flex items-start gap-3">
          <span className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0"
            style={{ background: "color-mix(in srgb, #F59E0B 14%, transparent)", color: "#B45309" }}>
            <MessageSquareHeart size={20} />
          </span>
          <div className="min-w-0">
            <h2 id="reviews-title" className="text-base font-extrabold" style={{ color: "var(--text)" }}>
              {EN ? `${gameName} reviews` : `Reseñas de ${gameName}`}
            </h2>
            <p className="text-sm mt-0.5" style={{ color: "var(--text-muted)" }}>
              {EN
                ? `There are no published reviews for ${gameName} yet. After your purchase you can leave yours from "My order".`
                : `Todavía no hay reseñas publicadas de ${gameName}. Después de tu compra podrás dejar la tuya desde «Mi pedido».`}
            </p>
            {global && global.stats.count > 0 && (
              <Link href={reviewsHref()} className="mt-3 inline-flex items-center gap-2 text-sm font-semibold hover:underline" style={{ color: "var(--primary)" }}>
                <AvgStars value={global.stats.avg} size={14} />
                <span style={{ color: "var(--text)" }}>{global.stats.avg.toFixed(1)}</span>
                <span style={{ color: "var(--text-muted)" }}>· {countLabel(global.stats.count, EN)} {EN ? "across the store" : "en toda la tienda"}</span>
                <ArrowRight size={14} />
              </Link>
            )}
          </div>
        </div>
      </section>
    );
  }

  return (
    <section id="resenas" aria-labelledby="reviews-title" className="rounded-2xl p-5 sm:p-6 scroll-mt-40"
      style={{ background: "var(--card)", border: "1px solid var(--border)" }}>
      <div className="mb-4">
        <h2 id="reviews-title" className="text-lg font-extrabold" style={{ color: "var(--text)" }}>
          {EN ? `${gameName} reviews` : `Reseñas de ${gameName}`}
        </h2>
        <p className="text-xs mt-0.5 flex items-center gap-1" style={{ color: "var(--text-subtle)" }}>
          <BadgeCheck size={13} style={{ color: "#059669" }} />
          {EN ? "Real reviews from verified orders of this game" : "Reseñas reales de pedidos verificados de este juego"}
        </p>
      </div>

      <ReviewSummary stats={data.stats} EN={EN} active={rating} onPick={setRating} />

      {rating && (
        <p className="text-xs mt-3" style={{ color: "var(--text-muted)" }}>
          {EN ? `Showing ${rating}-star reviews.` : `Mostrando reseñas de ${rating} estrellas.`}{" "}
          <button className="font-semibold underline" style={{ color: "var(--primary)" }} onClick={() => setRating(null)}>
            {EN ? "Show all" : "Ver todas"}
          </button>
        </p>
      )}

      <div className="mt-4 flex gap-3 overflow-x-auto snap-x snap-mandatory pb-2 -mx-1 px-1" style={{ scrollbarWidth: "thin" }}>
        {data.reviews.map((r) => (
          <ReviewCard key={r.id} r={r} EN={EN} onZoom={setZoom} className="snap-start flex-shrink-0 w-[260px] sm:w-[280px]" />
        ))}
      </div>

      <div className="mt-3 flex items-center justify-between gap-3 flex-wrap text-sm">
        <Link href={reviewsHref(game)} className="inline-flex items-center gap-1.5 font-semibold hover:underline" style={{ color: "var(--primary)" }}>
          {EN ? `See all ${gameName} reviews` : `Ver todas las reseñas de ${gameName}`} <ArrowRight size={14} />
        </Link>
        <Link href={reviewsHref()} className="text-xs hover:underline" style={{ color: "var(--text-muted)" }}>
          {EN ? "Reviews of the whole store" : "Reseñas de toda la tienda"}
        </Link>
      </div>

      <ReviewZoom r={zoom} EN={EN} onClose={() => setZoom(null)} />
    </section>
  );
}
