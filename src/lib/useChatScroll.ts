"use client";
import { useEffect, type RefObject } from "react";

// Mantiene la lista del chat pegada al último mensaje: baja al llegar mensajes nuevos y también
// cuando termina de cargar una imagen (si no, la captura empuja el contenido y el chat queda a
// medias). Si la persona subió para leer algo anterior, las imágenes no la mueven.
export function useChatScroll(ref: RefObject<HTMLElement | null>, deps: unknown[]) {
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    let stick = true;
    const onScroll = () => { stick = el.scrollHeight - el.scrollTop - el.clientHeight < 120; };
    const onLoad = () => { if (stick) el.scrollTop = el.scrollHeight; };
    el.addEventListener("scroll", onScroll, { passive: true });
    el.addEventListener("load", onLoad, true); // "load" de <img> no burbujea: se escucha en captura
    return () => { el.removeEventListener("scroll", onScroll); el.removeEventListener("load", onLoad, true); };
  }, [ref]);

  useEffect(() => {
    const el = ref.current;
    if (el) el.scrollTop = el.scrollHeight;
    // eslint-disable-next-line react-hooks/exhaustive-deps -- las dependencias las define quien llama
  }, deps);
}
