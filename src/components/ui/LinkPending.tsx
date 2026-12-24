"use client";
// «Ya te hice caso»: señal al tocar un enlace mientras llega la página. Hace falta sobre todo en /games/fortnite, que se arma
// en cada visita y puede tardar un par de segundos en un celular. Van DENTRO de un <Link>; si la página ya estaba lista, no
// llegan a verse.
import type { ReactNode } from "react";
import { useLinkStatus } from "next/link";
import { Loader2 } from "lucide-react";
import { usePreferences } from "@/context/PreferencesContext";

function Opening() {
  return <span role="status" className="sr-only">{usePreferences().lang === "EN" ? "Opening…" : "Abriendo…"}</span>;
}

/** El icono del enlace (`children`), que pasa a girar mientras llega la página. Dale el mismo tamaño: así nada se mueve. */
export function LinkIcon({ size, className = "", children }: { size: number; className?: string; children?: ReactNode }) {
  const { pending } = useLinkStatus();
  if (!pending) return children ?? null;
  return <><Loader2 size={size} className={`flex-shrink-0 animate-spin ${className}`} aria-hidden /><Opening /></>;
}

/** Velo con un círculo encima de una portada (la caja que la contiene debe ser `relative` y recortar lo que sobra). */
export function LinkVeil({ size = 26 }: { size?: number }) {
  const { pending } = useLinkStatus();
  if (!pending) return null;
  return (
    <span className="absolute inset-0 z-10 flex animate-[ks-fade_0.12s_ease] items-center justify-center bg-[var(--scrim)]">
      <span className="flex rounded-full bg-card p-2 text-primary shadow-float"><Loader2 size={size} className="animate-spin" aria-hidden /></span>
      <Opening />
    </span>
  );
}
