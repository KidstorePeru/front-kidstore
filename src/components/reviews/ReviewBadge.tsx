"use client";
// Promedio real de las reseñas de un juego, junto al título ("★ 4.8 · 12 reseñas").
// No muestra nada si el juego aún no tiene reseñas publicadas (nunca un número inventado).
import Link from "next/link";
import { Star } from "lucide-react";
import { countLabel, reviewsHref, useReviews } from "@/lib/reviews";

export default function ReviewBadge({ game, EN, href }: { game: string; EN: boolean; href?: string }) {
  const data = useReviews({ game, limit: 1 });
  if (!data || data.stats.count === 0) return null;
  return (
    <Link href={href ?? reviewsHref(game)} className="inline-flex items-center gap-1 text-xs font-semibold hover:underline"
      style={{ color: "var(--text)" }}>
      <Star size={13} fill="#F59E0B" style={{ color: "#F59E0B" }} />
      {data.stats.avg.toFixed(1)}
      <span className="font-normal" style={{ color: "var(--text-muted)" }}>· {countLabel(data.stats.count, EN)}</span>
    </Link>
  );
}
