"use client";
// Reloj para retirar productos de Fortnite a su hora (availableUntil en src/data/fortnite.ts).
// Devuelve la última fecha de retiro ya pasada (0 si ninguna). Así solo cambia cuando un
// producto se retira, y la página abierta se actualiza sola en ese momento.
// En el servidor y durante la hidratación vale 0: todo visible, como la página estática.
import { useSyncExternalStore } from "react";
import { FORTNITE_RETIREMENTS } from "@/data/fortnite";

const MAX_TIMEOUT = 2 ** 31 - 1; // setTimeout no admite esperas más largas (~24 días)

function subscribe(onChange: () => void) {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const schedule = () => {
    const now = Date.now();
    const next = FORTNITE_RETIREMENTS.filter((t) => t > now);
    if (!next.length) return;
    timer = setTimeout(() => { onChange(); schedule(); }, Math.min(Math.min(...next) - now + 500, MAX_TIMEOUT));
  };
  schedule();
  // Al volver a la pestaña (el móvil pudo dormir el temporizador) se vuelve a comprobar.
  document.addEventListener("visibilitychange", onChange);
  return () => {
    clearTimeout(timer);
    document.removeEventListener("visibilitychange", onChange);
  };
}

function snapshot(): number {
  const now = Date.now();
  return Math.max(0, ...FORTNITE_RETIREMENTS.filter((t) => t <= now));
}

export function useFortniteClock(): number {
  return useSyncExternalStore(subscribe, snapshot, () => 0);
}
