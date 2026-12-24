"use client";
import { useEffect, useRef } from "react";

/** Aviso en el título («(2) Mensaje nuevo») cuando llega algo con la pestaña en segundo plano. */
export function useTabAlert({ count, loaded, title, EN }: { count: number; loaded: boolean; title: string; EN: boolean }) {
  // Mensajes que había al salir de la página (null = aún no se cargó ninguno).
  const base = useRef<number | null>(null);
  const now = useRef(count);

  useEffect(() => {
    now.current = count;
    if (!loaded) return;
    if (document.visibilityState === "visible" || base.current === null) { base.current = count; return; }
    const unread = count - base.current;
    if (unread > 0) document.title = `(${unread}) ${EN ? "New message" : "Mensaje nuevo"} — KidStore`;
  }, [count, loaded, EN]);

  useEffect(() => {
    const before = document.title;
    if (document.visibilityState === "visible") document.title = title;
    const onChange = () => {
      if (base.current !== null) base.current = now.current;
      if (document.visibilityState === "visible") document.title = title;
    };
    document.addEventListener("visibilitychange", onChange);
    return () => { document.removeEventListener("visibilitychange", onChange); document.title = before; };
  }, [title]);
}
