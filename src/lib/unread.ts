"use client";
// Mensajes del equipo sin leer (GET /orders/me → `unread`). Lo apunta quien ya pidió esa lista (portada, Mis pedidos) y la
// cabecera solo lo muestra: nadie hace una consulta más por este punto.
import { useSyncExternalStore } from "react";

let total = 0;
const listeners = new Set<() => void>();

export function setUnreadMessages(n: number) {
  if (n === total) return;
  total = n;
  listeners.forEach((l) => l());
}

export const useUnreadMessages = () => useSyncExternalStore(
  (cb) => { listeners.add(cb); return () => { listeners.delete(cb); }; }, () => total, () => 0);
