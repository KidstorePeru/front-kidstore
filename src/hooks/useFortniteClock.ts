"use client";
// Reloj de Fortnite: retira productos (availableUntil) y empieza o termina ofertas (offer) a su hora. Ver src/data/fortnite.ts.
// Devuelve el último cambio ya pasado (0 si ninguno). Así solo cambia cuando un producto se retira o cambia de
// precio, y la página abierta se actualiza sola en ese momento.
// `server`: el reloj con el que el servidor generó la página (fortniteClock()). Sin él, en el servidor y durante la
// hidratación vale 0: todo visible y sin ofertas.
import { useSyncExternalStore } from "react";
import { FORTNITE_CHANGES, fortniteClock } from "@/data/fortnite";

const MAX_TIMEOUT = 2 ** 31 - 1; // setTimeout no admite esperas más largas (~24 días)

function subscribe(onChange: () => void) {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const schedule = () => {
    const now = Date.now();
    const next = FORTNITE_CHANGES.filter((t) => t > now);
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

export function useFortniteClock(server = 0): number {
  return useSyncExternalStore(subscribe, () => fortniteClock(), () => server);
}
