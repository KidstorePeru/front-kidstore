"use client";
import { useState } from "react";
import { Star } from "lucide-react";

/** Estrellas: solo lectura (sin onChange) o selector. */
export default function Stars({ value, onChange, size = 16, EN = false }: { value: number; onChange?: (n: number) => void; size?: number; EN?: boolean }) {
  const [hover, setHover] = useState(0);
  const shown = hover || value;
  const labels = EN ? ["Bad", "Meh", "Good", "Very good", "Excellent!"] : ["Mala", "Regular", "Buena", "Muy buena", "¡Excelente!"];
  return (
    <span className="inline-flex items-center gap-1" onMouseLeave={() => setHover(0)}
      role={onChange ? "radiogroup" : "img"} aria-label={onChange ? (EN ? "Rating" : "Calificación") : `${value}/5`}>
      {[1, 2, 3, 4, 5].map((n) => {
        const icon = <Star size={size} fill={n <= shown ? "#F59E0B" : "none"} style={{ color: n <= shown ? "#F59E0B" : "var(--text-subtle)" }} />;
        return onChange ? (
          <button key={n} type="button" role="radio" aria-checked={value === n} aria-label={`${n}`}
            onClick={() => onChange(n)} onMouseEnter={() => setHover(n)} className="p-0.5 transition-transform hover:scale-110">{icon}</button>
        ) : <span key={n}>{icon}</span>;
      })}
      {onChange && shown > 0 && <span className="ml-2 text-xs font-semibold" style={{ color:"var(--text-muted)" }}>{labels[shown - 1]}</span>}
    </span>
  );
}
