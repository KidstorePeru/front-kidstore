"use client";
import { type RefObject, useEffect, useRef } from "react";
import { holdBackStep } from "@/lib/backStep";
import { useFitView } from "@/lib/phoneView";

/** ¿Es un celular o tableta con teclado en pantalla? Ahí el chat se abre a pantalla completa al escribir. */
export const isTouchScreen = () => window.matchMedia("(max-width: 1023px) and (pointer: coarse)").matches;

/**
 * Chat a pantalla completa: la página de atrás no se mueve, el botón «atrás» del celular vuelve al pedido y, en iPhone
 * (donde el teclado tapa la página en vez de encogerla), el chat ocupa justo lo que queda libre.
 */
export function useFullChat(full: boolean, close: () => void, boxRef: RefObject<HTMLElement | null>) {
  const closeRef = useRef(close);
  useEffect(() => { closeRef.current = close; });
  useFitView(full, boxRef);
  useEffect(() => (full ? holdBackStep(() => closeRef.current()) : undefined), [full]);
}
