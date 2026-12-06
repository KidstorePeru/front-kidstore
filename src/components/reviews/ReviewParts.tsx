"use client";
// Piezas de las reseñas: promedio con estrellas, barras 5-4-3-2-1, tarjeta de reseña y visor de captura.
import { useEffect } from "react";
import { BadgeCheck, Pin, Star, X } from "lucide-react";
import Stars from "./Stars";
import { countLabel, reviewDate, reviewImage, type Dist, type PublicReview, type ReviewStats } from "@/lib/reviews";

const GOLD = "#F59E0B";

/** Estrellas con fracción (p. ej. 4.6 → cuatro y media llenas). */
export function AvgStars({ value, size = 18 }: { value: number; size?: number }) {
  return (
    <span className="inline-flex items-center gap-0.5" role="img" aria-label={`${value.toFixed(1)}/5`}>
      {[1, 2, 3, 4, 5].map((n) => {
        const fill = Math.max(0, Math.min(1, value - (n - 1)));
        return (
          <span key={n} className="relative inline-block" style={{ width: size, height: size }}>
            <Star size={size} style={{ color: "var(--border-strong, var(--border))" }} className="absolute inset-0" />
            <span className="absolute inset-0 overflow-hidden" style={{ width: `${fill * 100}%` }}>
              <Star size={size} fill={GOLD} style={{ color: GOLD }} />
            </span>
          </span>
        );
      })}
    </span>
  );
}

/** Barras de 5 a 1 estrellas. Con `onPick`, cada barra filtra (y se marca la elegida). */
export function RatingBars({ dist, total, EN, active, onPick }: {
  dist: Dist; total: number; EN: boolean; active?: number | null; onPick?: (n: number | null) => void;
}) {
  return (
    <ul className="space-y-1.5 w-full" aria-label={EN ? "Ratings breakdown" : "Desglose de calificaciones"}>
      {([5, 4, 3, 2, 1] as const).map((n) => {
        const count = dist[n] ?? 0;
        const pct = total ? Math.round((count / total) * 100) : 0;
        const on = active === n;
        const dim = active != null && !on;
        const row = (
          <>
            <span className="w-9 flex items-center gap-1 text-xs font-bold flex-shrink-0" style={{ color: "var(--text)" }}>
              {n}<Star size={12} fill={GOLD} style={{ color: GOLD }} />
            </span>
            <span className="flex-1 h-2.5 rounded-full overflow-hidden" style={{ background: "var(--border)" }}>
              <span className="block h-full rounded-full transition-all duration-500" style={{ width: `${pct}%`, background: GOLD }} />
            </span>
            <span className="w-14 text-right text-xs tabular-nums flex-shrink-0" style={{ color: "var(--text-muted)" }}>
              {pct}% <span style={{ color: "var(--text-subtle)" }}>({count})</span>
            </span>
          </>
        );
        return (
          <li key={n} style={{ opacity: dim ? 0.45 : 1 }}>
            {onPick ? (
              <button type="button" onClick={() => onPick(on ? null : n)} disabled={!count && !on}
                aria-pressed={on}
                aria-label={EN ? `${n} stars: ${count}` : `${n} estrellas: ${count}`}
                className="w-full flex items-center gap-2.5 rounded-lg px-1.5 py-0.5 transition-colors hover:bg-[var(--bg)] disabled:cursor-default"
                style={on ? { background: "color-mix(in srgb, #F59E0B 12%, transparent)" } : undefined}>
                {row}
              </button>
            ) : <div className="flex items-center gap-2.5 px-1.5 py-0.5">{row}</div>}
          </li>
        );
      })}
    </ul>
  );
}

/** Promedio grande + barras. */
export function ReviewSummary({ stats, EN, active, onPick, compact = false }: {
  stats: ReviewStats; EN: boolean; active?: number | null; onPick?: (n: number | null) => void; compact?: boolean;
}) {
  return (
    <div className={`flex flex-col gap-4 ${compact ? "" : "sm:flex-row sm:gap-6 sm:items-center"}`}>
      <div className={`flex items-center gap-3 flex-shrink-0 ${compact ? "" : "sm:flex-col sm:items-start sm:gap-1 sm:min-w-[140px]"}`}>
        <span className="text-4xl sm:text-5xl font-black leading-none" style={{ color: "var(--text)" }}>{stats.avg.toFixed(1)}</span>
        <span className="flex flex-col gap-1">
          <AvgStars value={stats.avg} />
          <span className="text-xs" style={{ color: "var(--text-subtle)" }}>{countLabel(stats.count, EN)}</span>
        </span>
      </div>
      <RatingBars dist={stats.dist} total={stats.count} EN={EN} active={active} onPick={onPick} />
    </div>
  );
}

/** Una reseña. */
export function ReviewCard({ r, EN, onZoom, showGame = false, className = "" }: {
  r: PublicReview; EN: boolean; onZoom: (r: PublicReview) => void; showGame?: boolean; className?: string;
}) {
  return (
    <article className={`rounded-xl overflow-hidden flex flex-col ${className}`}
      style={{ background: "var(--bg)", border: `1px solid ${r.featured ? "color-mix(in srgb, #F59E0B 55%, var(--border))" : "var(--border)"}` }}>
      {r.hasImage && (
        <button onClick={() => onZoom(r)} className="block w-full aspect-[16/10] overflow-hidden"
          aria-label={EN ? "View delivery screenshot" : "Ver captura de la entrega"}>
          {/* eslint-disable-next-line @next/next/no-img-element -- imagen servida por el backend */}
          <img src={reviewImage(r.id)} alt={EN ? "Delivery screenshot" : "Captura de la entrega"} loading="lazy"
            className="w-full h-full object-cover transition-transform hover:scale-105" />
        </button>
      )}
      <div className="p-3.5 flex-1 flex flex-col gap-1.5">
        <div className="flex items-center justify-between gap-2">
          <Stars value={r.rating} size={14} />
          {r.featured && (
            <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wide" style={{ color: "#B45309" }}>
              <Pin size={11} />{EN ? "Featured" : "Destacada"}
            </span>
          )}
        </div>
        {r.comment ? (
          <p className="text-sm leading-snug line-clamp-5 whitespace-pre-line" style={{ color: "var(--text)" }}>“{r.comment}”</p>
        ) : (
          <p className="text-sm italic" style={{ color: "var(--text-subtle)" }}>{EN ? "No comment" : "Sin comentario"}</p>
        )}
        <p className="mt-auto pt-1 text-xs" style={{ color: "var(--text-muted)" }}>
          <strong style={{ color: "var(--text)" }}>{r.name}</strong>
          {r.product ? ` · ${r.product}` : ""}
        </p>
        <p className="text-[11px] flex items-center gap-1.5 flex-wrap" style={{ color: "var(--text-subtle)" }}>
          <BadgeCheck size={12} style={{ color: "#059669" }} />
          {EN ? "Verified order" : "Pedido verificado"} · {reviewDate(r.date, EN)}
          {showGame && r.games.length > 0 && <> · {r.games.map((g) => g.name).join(", ")}</>}
        </p>
      </div>
    </article>
  );
}

/** Captura de la entrega en grande. */
export function ReviewZoom({ r, EN, onClose }: { r: PublicReview | null; EN: boolean; onClose: () => void }) {
  useEffect(() => {
    if (!r) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [r, onClose]);
  if (!r) return null;
  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4" style={{ background: "rgba(0,0,0,0.82)" }}
      onClick={onClose} role="dialog" aria-modal="true" aria-label={EN ? "Delivery screenshot" : "Captura de la entrega"}>
      <button className="absolute top-4 right-4 w-10 h-10 rounded-full flex items-center justify-center" style={{ background: "rgba(255,255,255,0.12)", color: "#fff" }}
        aria-label={EN ? "Close" : "Cerrar"}><X size={20} /></button>
      {/* eslint-disable-next-line @next/next/no-img-element -- imagen servida por el backend */}
      <img src={reviewImage(r.id)} alt={EN ? "Delivery screenshot" : "Captura de la entrega"} className="max-w-full max-h-full rounded-xl" />
    </div>
  );
}
