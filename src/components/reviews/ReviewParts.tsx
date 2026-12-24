"use client";
// Piezas de las reseñas: promedio con estrellas, barras 5-4-3-2-1, tarjeta de reseña y visor de captura.
import { useState } from "react";
import { BadgeCheck, Pin, Star } from "lucide-react";
import Dialog from "@/components/ui/Dialog";
import Stars from "./Stars";
import { countLabel, reviewDate, reviewImage, type Dist, type PublicReview, type ReviewStats } from "@/lib/reviews";

const GOLD = "var(--star)";

/** Estrellas con fracción (p. ej. 4.6 → cuatro y media llenas). */
export function AvgStars({ value, size = 18 }: { value: number; size?: number }) {
  return (
    <span className="inline-flex items-center gap-0.5" role="img" aria-label={`${value.toFixed(1)}/5`}>
      {[1, 2, 3, 4, 5].map((n) => {
        const fill = Math.max(0, Math.min(1, value - (n - 1)));
        return (
          <span key={n} className="relative inline-block" style={{ width: size, height: size }}>
            <Star size={size} style={{ color: "var(--border-strong)" }} className="absolute inset-0" />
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
    <ul className="w-full space-y-0.5" aria-label={EN ? "Ratings breakdown" : "Desglose de calificaciones"}>
      {([5, 4, 3, 2, 1] as const).map((n) => {
        const count = dist[n] ?? 0;
        const pct = total ? Math.round((count / total) * 100) : 0;
        const on = active === n;
        const dim = active != null && !on;
        const row = (
          <>
            <span className="flex w-8 flex-shrink-0 items-center gap-1 text-[13px] font-bold text-ink">
              {n}<Star size={12} fill={GOLD} style={{ color: GOLD }} />
            </span>
            <span className={`h-2 flex-1 overflow-hidden rounded-full bg-line ${dim ? "opacity-45" : ""}`}>
              <span className="block h-full rounded-full" style={{ width: `${pct}%`, background: GOLD }} />
            </span>
            <span className="w-16 flex-shrink-0 whitespace-nowrap text-right text-xs tabular-nums text-muted">{pct} % ({count})</span>
          </>
        );
        return (
          <li key={n}>
            {onPick ? (
              <button type="button" onClick={() => onPick(on ? null : n)} disabled={!count && !on}
                aria-pressed={on}
                aria-label={EN ? `${n} stars: ${count}` : `${n} estrellas: ${count}`}
                className={`flex min-h-11 w-full items-center gap-2.5 rounded-lg px-2 transition-colors lg:min-h-9 enabled:hover:bg-card-hover disabled:cursor-default ${on ? "bg-warn-soft" : ""}`}>
                {row}
              </button>
            ) : <div className="flex min-h-7 items-center gap-2.5 px-2">{row}</div>}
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
    <div className={`flex flex-col gap-3 ${compact ? "" : "sm:flex-row sm:items-center sm:gap-6"}`}>
      <div className={`flex flex-shrink-0 items-center gap-3 px-2 ${compact ? "" : "sm:min-w-[140px] sm:flex-col sm:items-start sm:gap-1.5"}`}>
        <span className="font-readex text-5xl font-bold leading-none text-ink">{stats.avg.toFixed(1)}</span>
        <span className="flex flex-col gap-1">
          <AvgStars value={stats.avg} />
          <span className="text-[13px] text-muted">{countLabel(stats.count, EN)}</span>
        </span>
      </div>
      <RatingBars dist={stats.dist} total={stats.count} EN={EN} active={active} onPick={onPick} />
    </div>
  );
}

/** Una reseña. `photo="thumb"`: la captura va en pequeño junto al texto (portada), para que todas midan parecido. */
export function ReviewCard({ r, EN, onZoom, showGame = false, photo = "cover", className = "" }: {
  r: PublicReview; EN: boolean; onZoom: (r: PublicReview) => void; showGame?: boolean; photo?: "cover" | "thumb"; className?: string;
}) {
  const thumb = photo === "thumb";
  // Si la foto no carga, la reseña queda solo con su texto (sin el recuadro vacío).
  const [failed, setFailed] = useState(false);
  const image = r.hasImage && !failed && (
    <button type="button" onClick={() => onZoom(r)} aria-label={EN ? "View delivery screenshot" : "Ver captura de la entrega"}
      className={thumb ? "h-16 w-16 flex-shrink-0 overflow-hidden rounded-xl border border-line" : "block aspect-[16/10] w-full overflow-hidden border-b border-line"}>
      {/* eslint-disable-next-line @next/next/no-img-element -- imagen servida por el backend */}
      <img src={reviewImage(r.id)} alt="" loading="lazy" onError={() => setFailed(true)}
        ref={(img) => { if (img?.complete && !img.naturalWidth) setFailed(true); /* falló antes de que React estuviera listo */ }}
        className="h-full w-full object-cover" />
    </button>
  );
  const games = r.games.map((g) => g.name).join(", ");
  return (
    <article className={`flex flex-col overflow-hidden rounded-2xl border bg-card ${r.featured ? "border-star" : "border-line"} ${className}`}>
      {!thumb && image}
      <div className="flex flex-1 flex-col gap-2 p-4">
        <div className="flex items-center justify-between gap-2">
          <Stars value={r.rating} size={16} />
          {r.featured && <span className="pill bg-warn-soft text-warn"><Pin size={12} aria-hidden />{EN ? "Featured" : "Destacada"}</span>}
        </div>
        <div className="flex items-start gap-3">
          {r.comment ? (
            <p className="line-clamp-5 min-w-0 flex-1 whitespace-pre-line text-[15px] leading-snug text-ink [overflow-wrap:anywhere]">“{r.comment}”</p>
          ) : (
            <p className="min-w-0 flex-1 text-sm text-subtle">{EN ? "No comment" : "Sin comentario"}</p>
          )}
          {thumb && image}
        </div>
        <p className="mt-auto pt-1 text-sm text-muted">
          <strong className="text-ink">{r.name}</strong>{r.product ? ` · ${r.product}` : ""}
        </p>
        <p className="flex items-start gap-1.5 text-xs leading-snug text-subtle">
          <BadgeCheck size={14} className="mt-px flex-shrink-0 text-ok" aria-hidden />
          <span>{EN ? "Verified order" : "Pedido verificado"} · {reviewDate(r.date, EN)}{showGame && games ? ` · ${games}` : ""}</span>
        </p>
      </div>
    </article>
  );
}

/** Captura de la entrega en grande. */
export function ReviewZoom({ r, EN, onClose }: { r: PublicReview | null; EN: boolean; onClose: () => void }) {
  return (
    <Dialog open={!!r} onClose={onClose} width={860} closeOnBack closeLabel={EN ? "Close" : "Cerrar"} bodyClassName="p-3 sm:p-4"
      title={EN ? "Delivery screenshot" : "Captura de la entrega"}>
      {r && (
        // eslint-disable-next-line @next/next/no-img-element -- imagen servida por el backend
        <img src={reviewImage(r.id)} alt={EN ? `Delivery screenshot of ${r.name}` : `Captura de la entrega de ${r.name}`} className="mx-auto max-h-[calc(100dvh-140px)] max-w-full rounded-xl object-contain" />
      )}
    </Dialog>
  );
}
