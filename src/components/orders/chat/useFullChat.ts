"use client";
import { type RefObject, useEffect, useRef } from "react";
import { holdBackStep } from "@/lib/backStep";

/** ¿Es un celular o tableta con teclado en pantalla? Ahí el chat se abre a pantalla completa al escribir. */
export const isTouchScreen = () => window.matchMedia("(max-width: 1023px) and (pointer: coarse)").matches;

/**
 * Chat a pantalla completa: la página de atrás no se mueve, el botón «atrás» del celular vuelve al pedido y, en iPhone
 * (donde el teclado tapa la página en vez de encogerla), el chat ocupa justo lo que queda libre.
 */
export function useFullChat(full: boolean, close: () => void, boxRef: RefObject<HTMLElement | null>) {
  const closeRef = useRef(close);
  useEffect(() => { closeRef.current = close; });

  useEffect(() => {
    if (!full) return;
    const root = document.documentElement, el = boxRef.current, view = window.visualViewport;
    const before = root.style.overflow;
    root.style.overflow = "hidden";
    const fit = () => {
      if (!el || !view || view.scale > 1.05) return; // con zoom de dos dedos no se toca
      el.style.height = `${Math.round(view.height)}px`;
      el.style.top = `${Math.round(view.offsetTop)}px`;
    };
    fit();
    view?.addEventListener("resize", fit);
    view?.addEventListener("scroll", fit);

    const release = holdBackStep(() => closeRef.current());
    return () => {
      root.style.overflow = before;
      if (el) { el.style.height = ""; el.style.top = ""; }
      view?.removeEventListener("resize", fit);
      view?.removeEventListener("scroll", fit);
      release();
    };
  }, [full, boxRef]);
}
