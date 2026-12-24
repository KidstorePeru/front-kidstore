"use client";
import { useRef } from "react";
import { ImagePlus, X } from "lucide-react";
import { MAX_SHOTS, type Shot } from "./store";

/** Capturas elegidas (hasta 6): miniaturas con ✕ y un botón para añadir más. */
export function ShotPicker({ shots, onAdd, onRemove, disabled, dragging, hint, mainLabel, wide }: {
  shots: Shot[]; onAdd: (files: File[]) => void; onRemove: (id: number) => void; disabled?: boolean;
  /** Hay imágenes arrastrándose encima. */
  dragging?: boolean;
  hint: string; mainLabel?: string; wide: boolean;
}) {
  const ref = useRef<HTMLInputElement>(null);
  return (
    <div>
      <input ref={ref} type="file" accept="image/*" multiple hidden aria-label={hint}
        onChange={(e) => { const fs = [...(e.target.files ?? [])]; e.target.value = ""; if (fs.length) onAdd(fs); }} />
      <div className="flex flex-wrap gap-2.5">
        {shots.map((s, i) => (
          <div key={s.id} className="relative h-24 w-24 overflow-hidden rounded-[10px] border border-line bg-sunken">
            {/* eslint-disable-next-line @next/next/no-img-element -- vista previa local (data URL) */}
            <img src={s.preview} alt={`Captura ${i + 1}`} className="h-full w-full object-cover" />
            <button type="button" onClick={() => onRemove(s.id)} disabled={disabled} aria-label={`Quitar la captura ${i + 1}`}
              className="absolute right-0 top-0 flex h-10 w-10 items-start justify-end p-1 disabled:opacity-40">
              <span className="flex h-6 w-6 items-center justify-center rounded-full bg-black/75 text-white"><X size={14} aria-hidden /></span>
            </button>
            {mainLabel && i === 0 && shots.length > 1 && (
              <span className="absolute inset-x-0 bottom-0 bg-black/75 py-0.5 text-center text-xs font-semibold text-white">{mainLabel}</span>
            )}
          </div>
        ))}
        {shots.length < MAX_SHOTS && (
          <button type="button" onClick={() => ref.current?.click()} disabled={disabled}
            className={`flex flex-col items-center justify-center gap-1.5 rounded-xl border-2 border-dashed text-[13px] font-semibold transition-colors disabled:opacity-40 ${dragging ? "border-primary bg-primary-soft text-primary" : "border-line-strong text-muted hover:border-primary hover:text-primary"} ${shots.length ? "h-24 w-24" : "min-h-28 w-full"}`}>
            <ImagePlus size={22} aria-hidden />
            {dragging ? "Suéltalas aquí" : shots.length ? "Añadir" : hint}
          </button>
        )}
      </div>
      <p className="mt-2 text-xs text-subtle">{shots.length} de {MAX_SHOTS}{wide ? " · también puedes pegarlas con Ctrl+V o arrastrarlas" : ""}</p>
    </div>
  );
}
