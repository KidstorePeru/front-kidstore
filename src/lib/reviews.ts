"use client";
// Reseñas públicas (dic 2026): solo las que el cliente aceptó publicar y el equipo aprobó en el panel.
// Cada reseña lleva los juegos de su pedido: cada página de juego pide solo las suyas (?game=<slug>).
import { useEffect, useState } from "react";

export const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "";

export interface PublicReview {
  id: number; rating: number; comment: string; name: string; product: string; date: string;
  hasImage: boolean; featured: boolean; games: { slug: string; name: string }[];
}
export type Dist = Record<1 | 2 | 3 | 4 | 5, number>;
export interface ReviewStats { count: number; avg: number; dist: Dist }
export interface ReviewsResponse {
  success: boolean; stats: ReviewStats; total: number;
  games: { slug: string; name: string; count: number }[]; reviews: PublicReview[];
}

export const reviewImage = (id: number) => `${API_URL}/reviews/${id}/image`;
export const reviewsHref = (game?: string | null) => (game ? `/resenas?juego=${game}` : "/resenas");

/** Carga reseñas publicadas. `null` mientras carga; `false` si no hay servidor o falló. `skip`: no pedir nada (ya las mandó el servidor). */
export function useReviews(opts: { game?: string | null; rating?: number | null; limit?: number; offset?: number; skip?: boolean }) {
  const { game = null, rating = null, limit = 12, offset = 0, skip = false } = opts;
  const [data, setData] = useState<ReviewsResponse | null | false>(API_URL ? null : false);
  useEffect(() => {
    if (skip || !API_URL) return;
    const ctrl = new AbortController();
    const q = new URLSearchParams({ limit: String(limit), offset: String(offset) });
    if (game) q.set("game", game);
    if (rating) q.set("rating", String(rating));
    fetch(`${API_URL}/reviews?${q}`, { signal: ctrl.signal })
      .then((r) => (r.ok ? r.json() : null))
      .then((j: ReviewsResponse | null) => setData(j?.success ? j : false))
      .catch((e) => { if ((e as Error).name !== "AbortError") setData(false); });
    return () => ctrl.abort();
  }, [game, rating, limit, offset, skip]);
  return data;
}

const MONTHS_ES = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "set", "oct", "nov", "dic"];
const MONTHS_EN = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
/** «24 dic 2026», con la fecha de Lima y escrita a mano: igual en el servidor y en cualquier navegador. */
export function reviewDate(iso: string, EN: boolean): string {
  const d = new Date(Date.parse(iso) - 5 * 3_600_000);
  if (Number.isNaN(d.getTime())) return "";
  const day = d.getUTCDate(), month = (EN ? MONTHS_EN : MONTHS_ES)[d.getUTCMonth()], year = d.getUTCFullYear();
  return EN ? `${month} ${day}, ${year}` : `${day} ${month} ${year}`;
}

export const countLabel = (n: number, EN: boolean) =>
  `${n} ${EN ? (n === 1 ? "review" : "reviews") : (n === 1 ? "reseña" : "reseñas")}`;
