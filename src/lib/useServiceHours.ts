"use client";
import { useState, useSyncExternalStore } from "react";
import { closedMoment, isOpenAt, nextOpening } from "./serviceHours";

// Reloj por minutos: se revisa cada 30 s y solo cambia (y vuelve a pintar) al pasar el minuto.
const subscribe = (cb: () => void) => { const id = setInterval(cb, 30_000); return () => clearInterval(id); };
const minuteNow = () => Math.floor(Date.now() / 60_000);
const noMinute = () => null; // en el servidor no se sabe la hora del cliente: no se pinta el aviso

/** ¿Estamos atendiendo ahora? null hasta que carga en el navegador. */
export function useServiceHours() {
  const minute = useSyncExternalStore(subscribe, minuteNow, noMinute);
  if (minute == null) return null;
  const ms = minute * 60_000;
  const open = isOpenAt(ms);
  return { open, next: nextOpening(ms), moment: closedMoment(ms) };
}

// Cada aviso que aparece toma la siguiente frase de la lista (desde un punto al azar por
// navegador): así no se repiten seguidas aunque el cliente vea varios avisos.
function takeTicket(): number {
  if (typeof window === "undefined") return 0;
  try {
    let start = Number(localStorage.getItem("ks_fun_start"));
    if (!start) { start = Math.floor(Math.random() * 997) + 1; localStorage.setItem("ks_fun_start", String(start)); }
    const n = Number(localStorage.getItem("ks_fun_n")) || 0;
    localStorage.setItem("ks_fun_n", String((n + 1) % 100_000));
    return start + n;
  } catch {
    return Math.floor(Math.random() * 997);
  }
}

export function useFunnyTicket(): number {
  const [ticket] = useState(takeTicket);
  return ticket;
}
