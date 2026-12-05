"use client";
// Reseñas de clientes (dic 2026): solo las que el cliente aceptó publicar y el equipo aprobó en
// el panel. Si todavía no hay ninguna aprobada, la sección no se muestra.
import { useEffect, useState } from "react";
import { BadgeCheck, X } from "lucide-react";
import Stars from "./Stars";

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "";

interface PublicReview { id: number; rating: number; comment: string; name: string; product: string; date: string; hasImage: boolean }
interface ReviewsResponse { success: boolean; stats: { count: number; avg: number }; reviews: PublicReview[] }

export default function CustomerReviews({ EN }: { EN: boolean }) {
  const [data, setData] = useState<ReviewsResponse | null>(null);
  const [zoom, setZoom] = useState<PublicReview | null>(null);

  useEffect(() => {
    if (!API_URL) return;
    const ctrl = new AbortController();
    fetch(`${API_URL}/reviews?limit=12`, { signal: ctrl.signal })
      .then((r) => (r.ok ? r.json() : null))
      .then((j: ReviewsResponse | null) => { if (j?.success) setData(j); })
      .catch(() => { /* sin reseñas: la sección no se muestra */ });
    return () => ctrl.abort();
  }, []);

  useEffect(() => {
    if (!zoom) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setZoom(null); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [zoom]);

  if (!data || data.reviews.length === 0) return null;
  const img = (r: PublicReview) => `${API_URL}/reviews/${r.id}/image`;
  const date = (iso: string) => new Date(iso).toLocaleDateString(EN ? "en-US" : "es-PE", { day: "numeric", month: "short", year: "numeric" });

  return (
    <section aria-labelledby="reviews-title" className="rounded-2xl p-5 sm:p-6" style={{ background:"var(--card)", border:"1px solid var(--border)" }}>
      <div className="flex items-end justify-between gap-3 flex-wrap mb-4">
        <div>
          <h2 id="reviews-title" className="text-lg font-extrabold" style={{ color:"var(--text)" }}>
            {EN ? "What our customers say" : "Lo que dicen nuestros clientes"}
          </h2>
          <p className="text-xs mt-0.5 flex items-center gap-1" style={{ color:"var(--text-subtle)" }}>
            <BadgeCheck size={13} style={{ color:"#059669" }} />
            {EN ? "Real reviews from verified orders" : "Reseñas reales de pedidos verificados"}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-2xl font-black" style={{ color:"var(--text)" }}>{data.stats.avg.toFixed(1)}</span>
          <span className="flex flex-col">
            <Stars value={Math.round(data.stats.avg)} size={14} />
            <span className="text-[11px]" style={{ color:"var(--text-subtle)" }}>
              {data.stats.count} {EN ? (data.stats.count === 1 ? "review" : "reviews") : (data.stats.count === 1 ? "reseña" : "reseñas")}
            </span>
          </span>
        </div>
      </div>

      <div className="flex gap-3 overflow-x-auto snap-x snap-mandatory pb-2 -mx-1 px-1" style={{ scrollbarWidth:"thin" }}>
        {data.reviews.map((r) => (
          <article key={r.id} className="snap-start flex-shrink-0 w-[260px] sm:w-[280px] rounded-xl overflow-hidden flex flex-col"
            style={{ background:"var(--bg)", border:"1px solid var(--border)" }}>
            {r.hasImage && (
              <button onClick={() => setZoom(r)} className="block w-full aspect-[16/10] overflow-hidden"
                aria-label={EN ? "View delivery screenshot" : "Ver captura de la entrega"}>
                {/* eslint-disable-next-line @next/next/no-img-element -- imagen servida por el backend */}
                <img src={img(r)} alt={EN ? "Delivery screenshot" : "Captura de la entrega"} loading="lazy"
                  className="w-full h-full object-cover transition-transform hover:scale-105" />
              </button>
            )}
            <div className="p-3.5 flex-1 flex flex-col gap-1.5">
              <Stars value={r.rating} size={14} />
              {r.comment && (
                <p className="text-sm leading-snug line-clamp-4 whitespace-pre-line" style={{ color:"var(--text)" }}>“{r.comment}”</p>
              )}
              <p className="mt-auto pt-1 text-xs" style={{ color:"var(--text-muted)" }}>
                <strong style={{ color:"var(--text)" }}>{r.name}</strong>
                {r.product ? ` · ${r.product}` : ""}
              </p>
              <p className="text-[11px]" style={{ color:"var(--text-subtle)" }}>{date(r.date)}</p>
            </div>
          </article>
        ))}
      </div>

      {zoom && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4" style={{ background:"rgba(0,0,0,0.82)" }}
          onClick={() => setZoom(null)} role="dialog" aria-modal="true" aria-label={EN ? "Delivery screenshot" : "Captura de la entrega"}>
          <button className="absolute top-4 right-4 w-10 h-10 rounded-full flex items-center justify-center" style={{ background:"rgba(255,255,255,0.12)", color:"#fff" }}
            aria-label={EN ? "Close" : "Cerrar"}><X size={20} /></button>
          {/* eslint-disable-next-line @next/next/no-img-element -- imagen servida por el backend */}
          <img src={img(zoom)} alt={EN ? "Delivery screenshot" : "Captura de la entrega"} className="max-w-full max-h-full rounded-xl" />
        </div>
      )}
    </section>
  );
}
