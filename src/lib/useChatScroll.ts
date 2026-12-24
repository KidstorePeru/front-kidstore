"use client";
import { useCallback, useEffect, useRef, useState, type RefObject } from "react";

interface ChatScroll {
  /** Subió a leer mensajes anteriores: muestra el botón de bajar. */
  away: boolean;
  /** Mensajes que llegaron mientras leía arriba. */
  unseen: number;
  toBottom: () => void;
}

/**
 * Mantiene el chat en el último mensaje SOLO si la persona ya estaba abajo (o el mensaje lo escribió ella). Si subió a
 * leer algo, no se le mueve la pantalla: se cuentan los que llegan para mostrar «N mensajes nuevos». También baja cuando
 * termina de cargar una imagen (si no, la captura empuja el contenido y el chat queda a medias).
 */
export function useChatScroll(ref: RefObject<HTMLElement | null>, { count, mine, ready }: {
  /** Mensajes en pantalla (también los que se están enviando). */
  count: number;
  /** El último lo escribió quien mira. */
  mine: boolean;
  /** La lista ya se dibujó con los mensajes. */
  ready: boolean;
}): ChatScroll {
  const stick = useRef(true);
  const before = useRef(0);
  const [away, setAway] = useState(false);
  const [unseen, setUnseen] = useState(0);

  const toBottom = useCallback(() => {
    const el = ref.current;
    if (!el) return;
    stick.current = true;
    el.scrollTop = el.scrollHeight;
    setAway(false);
    setUnseen(0);
  }, [ref]);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const onScroll = () => {
      stick.current = el.scrollHeight - el.scrollTop - el.clientHeight < 120;
      setAway(!stick.current);
      if (stick.current) setUnseen(0);
    };
    const onLoad = () => { if (stick.current) el.scrollTop = el.scrollHeight; };
    // Al abrirse el teclado (o el cuadro de escribir, que crece) la lista se encoge: sigue viéndose lo último.
    const size = new ResizeObserver(onLoad);
    size.observe(el);
    el.addEventListener("scroll", onScroll, { passive: true });
    el.addEventListener("load", onLoad, true); // "load" de <img> no burbujea: se escucha en captura
    return () => { size.disconnect(); el.removeEventListener("scroll", onScroll); el.removeEventListener("load", onLoad, true); };
  }, [ref, ready]);

  useEffect(() => {
    const added = count - before.current;
    before.current = count;
    if (!ready || added <= 0) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- depende de dónde está la pantalla en este momento
    if (stick.current || mine) toBottom(); else setUnseen((n) => n + added);
  }, [count, mine, ready, toBottom]);

  return { away, unseen, toBottom };
}
