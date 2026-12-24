"use client";
// ¿Alguien está mirando de verdad esta pantalla? Un mensaje solo se da por leído con la ventana del panel activa: con el
// panel abierto en otro monitor (o la computadora sola), el cliente veía «Visto» y nadie se había enterado.
import { useSyncExternalStore } from "react";

const IDLE_MS = 90_000;
const EVENTS = ["pointerdown", "pointermove", "keydown", "wheel", "touchstart", "scroll"] as const;
let last = 0;
let active = true;
let timer: ReturnType<typeof setInterval> | undefined;
const listeners = new Set<() => void>();

const check = () => {
  const now = document.visibilityState === "visible" && document.hasFocus() && Date.now() - last < IDLE_MS;
  if (now !== active) { active = now; listeners.forEach((l) => l()); }
};
const onUse = () => { last = Date.now(); if (!active) check(); };

function subscribe(l: () => void) {
  if (!listeners.size) {
    last = Date.now();
    EVENTS.forEach((e) => window.addEventListener(e, onUse, { passive: true, capture: true }));
    window.addEventListener("focus", onUse);
    window.addEventListener("blur", check);
    document.addEventListener("visibilitychange", check);
    timer = setInterval(check, 5_000);
    check();
  }
  listeners.add(l);
  return () => {
    listeners.delete(l);
    if (listeners.size) return;
    EVENTS.forEach((e) => window.removeEventListener(e, onUse, { capture: true }));
    window.removeEventListener("focus", onUse);
    window.removeEventListener("blur", check);
    document.removeEventListener("visibilitychange", check);
    clearInterval(timer);
  };
}

/** Ventana visible, con el foco y usada en el último minuto y medio. */
export const useActive = () => useSyncExternalStore(subscribe, () => active, () => true);

let watched: string | null = null;
/** El chat que alguien está mirando ahora mismo (null: ninguno). Lo que llega ahí ya se ve y suena ahí. */
export const watchedChat = () => watched;
export function watchChat(dbId: string) {
  watched = dbId;
  return () => { if (watched === dbId) watched = null; };
}

/** Dos notas suaves: el cliente escribió en el chat que tienes abierto (ese no hace sonar el aviso general del panel). */
export function softPing() {
  try {
    const ctx = new AudioContext();
    [[660, 0], [880, 0.12]].forEach(([hz, at]) => {
      const osc = ctx.createOscillator(), gain = ctx.createGain();
      osc.type = "sine"; osc.frequency.value = hz;
      gain.gain.setValueAtTime(0.0001, ctx.currentTime + at);
      gain.gain.exponentialRampToValueAtTime(0.12, ctx.currentTime + at + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + at + 0.22);
      osc.connect(gain).connect(ctx.destination);
      osc.start(ctx.currentTime + at); osc.stop(ctx.currentTime + at + 0.25);
    });
    setTimeout(() => void ctx.close(), 900);
  } catch { /* el navegador no deja sonar */ }
}
