"use client";
// Promedio real de las reseñas de un juego, junto al título ("★ 4.8 · 12 reseñas").
// Sin reseñas publicadas no hay número (nunca uno inventado): queda su sitio libre, para que al llegar no empuje lo de abajo.
import Link from "next/link";
import { Star } from "lucide-react";
import { countLabel, reviewsHref, useReviews } from "@/lib/reviews";

export default function ReviewBadge({ game, EN, href }: { game: string; EN: boolean; href?: string }) {
  const data = useReviews({ game, limit: 1 });
  if (!data || data.stats.count === 0) return <span aria-hidden className="inline-flex min-h-8 w-[120px]" />;
  return (
    <Link href={href ?? reviewsHref(game)} className="inline-flex min-h-8 items-center gap-1 text-[13px] font-semibold text-ink hover:underline">
      <Star size={15} fill="currentColor" className="text-star" aria-hidden />
      {data.stats.avg.toFixed(1)}
      <span className="font-normal text-muted">· {countLabel(data.stats.count, EN)}</span>
    </Link>
  );
}
