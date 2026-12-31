"use client";
// El celular y su teclado: cuánta pantalla queda de verdad y si toca recoger lo que no hace falta mientras se escribe.
import { type RefObject, useEffect, useSyncExternalStore } from "react";

const PHONE = "(max-width: 1023px)";
const onPhone = (l: () => void) => { const m = window.matchMedia(PHONE); m.addEventListener("change", l); return () => m.removeEventListener("change", l); };
export const isPhone = () => window.matchMedia(PHONE).matches;
/** Pantalla de celular o tableta: el panel muestra una cosa a la vez. */
export const usePhone = () => useSyncExternalStore(onPhone, isPhone, () => false);

/** Celular echado: poquísimo alto aunque el ancho dé para dos columnas. (Desde 640 px: en vertical, un Android con el teclado
 *  abierto también queda más ancho que alto. Y por el lado corto del aparato: a una tableta el teclado también le quita alto.) */
const FLAT = "(min-width: 640px) and (max-width: 1023px) and (max-height: 480px)";
const onFlat = (l: () => void) => { const m = window.matchMedia(FLAT); m.addEventListener("change", l); return () => m.removeEventListener("change", l); };
const isFlat = () => window.matchMedia(FLAT).matches && Math.min(window.screen.width, window.screen.height) < 500;
export const useFlatPhone = () => useSyncExternalStore(onFlat, isFlat, () => false);

/** Menos que esto solo pasa con el teclado abierto: el celular más bajo deja unos 550 px sin él (echado, unos 270). En los muy altos
 *  quedan más, y se nota por lo que falta: ningún teclado baja de 150 px, y las barras del navegador no llegan a tanto. */
const LOW = 480, LOW_FLAT = 230, GONE = 150;
let tall = 0, across = 0; // el mayor alto visto con este ancho (al girar el celular se empieza de nuevo)
const onView = (l: () => void) => {
  const v = window.visualViewport ?? window;
  v.addEventListener("resize", l);
  return () => v.removeEventListener("resize", l);
};
const isLow = () => {
  const v = window.visualViewport, h = v ? v.height * v.scale : window.innerHeight, w = document.documentElement.clientWidth; // con zoom de dos dedos sigue siendo la misma pantalla
  if (w !== across) { across = w; tall = 0; }
  tall = Math.max(tall, h);
  return h < (w >= 640 && w > h ? LOW_FLAT : LOW) || tall - h > GONE;
};
/** Queda poca altura: el teclado está abierto (en un celular: en la PC también pasa al achicar la ventana). */
export const useLowView = () => useSyncExternalStore(onView, isLow, () => false);

/** El teclado más bajo (celular echado) pasa de esto; la franja de gestos del iPhone, que a veces se descuenta de lo visible, no. */
const KEYBOARD = 100;
/** `ref` (fijo arriba, con la clase `screen-h`) ocupa justo lo que se ve: el iPhone pone el teclado encima de la página en vez
 *  de encogerla. La página de atrás no se mueve. Con el teclado abierto, `--safe-b` es 0 (la franja de gestos queda debajo),
 *  `--ks-keyboard` lo que tapa y `--ks-seen` el alto que queda. */
export function useFitView(on: boolean, ref: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const box = ref.current, view = window.visualViewport, root = document.documentElement;
    if (!on || !box) return;
    const before = root.style.overflow, put = box.style;
    root.style.overflow = "hidden";
    // El alto sin teclado se mide aparte: quitárselo a la caja para medirla movería la lista de mensajes, que dejaría de mostrar lo último.
    const ruler = document.createElement("div");
    ruler.className = "screen-h";
    ruler.style.cssText = "position:fixed;top:0;width:0;visibility:hidden;pointer-events:none";
    document.body.append(ruler);
    const clear = () => { for (const p of ["height", "top", "--safe-b", "--ks-seen"]) put.removeProperty(p); root.style.removeProperty("--ks-keyboard"); };
    let whole = 0, wide = 0; // el mayor alto de la página con este ancho
    const tell = (seen: number) => { put.setProperty("--safe-b", "0px"); put.setProperty("--ks-seen", `${Math.round(seen)}px`); };
    const fit = () => {
      if (!view || view.scale > 1.05) return; // con zoom de dos dedos no se toca
      const page = ruler.offsetHeight, hidden = page - view.height;
      if (root.clientWidth !== wide) { wide = root.clientWidth; whole = 0; }
      whole = Math.max(whole, page);
      if (hidden < KEYBOARD) {
        clear();
        if (whole - page > KEYBOARD) tell(page); // desde iOS 27.3, como en Android, el teclado encoge la página: la caja ya mide bien
        return;
      }
      put.setProperty("height", `${Math.round(view.height)}px`);
      put.setProperty("top", `${Math.round(view.offsetTop)}px`);
      tell(view.height);
      root.style.setProperty("--ks-keyboard", `${Math.max(0, Math.round(hidden - view.offsetTop))}px`);
    };
    fit();
    view?.addEventListener("resize", fit);
    view?.addEventListener("scroll", fit);
    return () => {
      root.style.overflow = before;
      clear();
      ruler.remove();
      view?.removeEventListener("resize", fit);
      view?.removeEventListener("scroll", fit);
    };
  }, [on, ref]);
}
