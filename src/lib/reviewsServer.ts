import type { ReviewsResponse } from "@/lib/reviews";

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "";

/** Primeras reseñas publicadas, pedidas en el servidor: así la página llega ya con ellas. Se renuevan cada 5 minutos;
 *  null si el servidor no respondió (entonces las pide el navegador). */
export async function firstReviews(limit: number): Promise<ReviewsResponse | null> {
  if (!API_URL) return null;
  try {
    const res = await fetch(`${API_URL}/reviews?limit=${limit}&offset=0`, { next: { revalidate: 300 }, signal: AbortSignal.timeout(6_000) });
    const json = res.ok ? ((await res.json()) as ReviewsResponse) : null;
    return json?.success ? json : null;
  } catch {
    return null;
  }
}
