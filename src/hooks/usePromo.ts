"use client";
// Oferta activa ahora mismo (Black Friday…), según la hora del navegador.
// En el servidor y durante la hidratación no hay oferta: las páginas son estáticas y se
// generaron antes. Justo después se aplica la oferta, y la página cambia sola cuando una
// oferta empieza o termina, aunque esté abierta.
import { useEffect, useState, useSyncExternalStore } from "react";
import { PROMOS, activePromo, nextPromoChange, type Promo } from "@/data/promos";

const MAX_TIMEOUT = 2 ** 31 - 1; // setTimeout no admite esperas más largas (~24 días)

function subscribe(onChange: () => void) {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const schedule = () => {
    const next = nextPromoChange(Date.now());
    if (next == null) return;
    timer = setTimeout(() => { onChange(); schedule(); }, Math.min(next - Date.now() + 500, MAX_TIMEOUT));
  };
  schedule();
  // Al volver a la pestaña (el móvil pudo dormir el temporizador) se vuelve a comprobar.
  document.addEventListener("visibilitychange", onChange);
  return () => {
    clearTimeout(timer);
    document.removeEventListener("visibilitychange", onChange);
  };
}

// Vista previa SOLO en compilaciones de prueba (NEXT_PUBLIC_PROMO_PREVIEW=1 al compilar):
// ?oferta=<id> la muestra antes de tiempo. En la web real no existe, para que nadie compre
// a precio de oferta fuera de fechas.
const PREVIEW = process.env.NEXT_PUBLIC_PROMO_PREVIEW === "1";
function previewId(): string | null {
  if (!PREVIEW) return null;
  const id = new URLSearchParams(location.search).get("oferta");
  return PROMOS.some((p) => p.id === id) ? id : null;
}

const snapshot = (): string | null => previewId() ?? activePromo(Date.now())?.id ?? null;
const byId = (id: string | null) => (id ? PROMOS.find((p) => p.id === id) ?? null : null);

/** Oferta activa en este momento (solo en el navegador). */
export function currentPromo(): Promo | null {
  return byId(snapshot());
}

export function usePromo(): Promo | null {
  return byId(useSyncExternalStore(subscribe, snapshot, () => null));
}

/** Hora actual que se actualiza cada 20 s mientras `enabled` (para las cuentas regresivas). */
export function useNow(enabled: boolean): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!enabled) return;
    const tick = () => setNow(Date.now());
    const first = setTimeout(tick, 0); // la oferta pudo empezar con la página ya abierta
    const timer = setInterval(tick, 20_000);
    return () => { clearTimeout(first); clearInterval(timer); };
  }, [enabled]);
  return now;
}
