"use client";
import { useState } from "react";
import { Star } from "lucide-react";

/** Estrellas: solo lectura (sin onChange) o selector. */
export default function Stars({ value, onChange, size = 16, EN = false }: { value: number; onChange?: (n: number) => void; size?: number; EN?: boolean }) {
  const [hover, setHover] = useState(0);
  const shown = hover || value; // el repaso solo con mouse: en celular se quedaba pegado y no seguía al otro selector (tarjeta y chat)
  const labels = EN ? ["Bad", "Meh", "Good", "Very good", "Excellent!"] : ["Mala", "Regular", "Buena", "Muy buena", "¡Excelente!"];
  return (
    <span className="inline-flex flex-wrap items-center gap-1" onPointerLeave={() => setHover(0)}
      role={onChange ? "radiogroup" : "img"} aria-label={onChange ? (EN ? "Rating" : "Calificación") : `${value}/5`}>
      {[1, 2, 3, 4, 5].map((n) => {
        const icon = <Star size={size} fill={n <= shown ? "var(--star)" : "none"} style={{ color: n <= shown ? "var(--star)" : "var(--border-strong)" }} aria-hidden />;
        return onChange ? (
          <button key={n} type="button" role="radio" aria-checked={value === n} aria-label={EN ? `${n} of 5: ${labels[n - 1]}` : `${n} de 5: ${labels[n - 1]}`}
            onClick={() => onChange(n)} onPointerEnter={(e) => { if (e.pointerType === "mouse") setHover(n); }} className="flex min-h-10 min-w-8 items-center justify-center rounded-lg">{icon}</button>
        ) : <span key={n}>{icon}</span>;
      })}
      {onChange && shown > 0 && <span className="ml-2 text-[13px] font-semibold text-muted">{labels[shown - 1]}</span>}
    </span>
  );
}
