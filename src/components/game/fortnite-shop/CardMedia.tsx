/* eslint-disable @next/next/no-img-element */
"use client";
import { useEffect, useState, useSyncExternalStore } from "react";
import type { ImagePreset } from "./model";
import { cardImage } from "./shopImage";

const ROTATE_MS = 4500;

const REDUCED_MOTION = "(prefers-reduced-motion: reduce)";
function subscribeReducedMotion(fn: () => void) {
  const mq = window.matchMedia(REDUCED_MOTION);
  mq.addEventListener("change", fn);
  return () => mq.removeEventListener("change", fn);
}
const getReducedMotion = () => window.matchMedia(REDUCED_MOTION).matches;
const getReducedMotionServer = () => false;

// Imagen de la tarjeta. Si la oferta tiene varios renders, rota entre ellos con la
// transición "wipe" diagonal de la tienda oficial, solo mientras la tarjeta está en pantalla.
// Nunca hay más de 2 capas y en reposo solo 1: al terminar el barrido se desmonta la anterior
// (las imágenes son PNG transparentes: si quedara se vería detrás).
export default function CardMedia({
  images,
  preset,
  cols,
  active,
  eager,
}: {
  images: string[];
  preset: ImagePreset;
  cols: number;
  active: boolean;
  eager: boolean;
}) {
  const [index, setIndex] = useState(0);
  const [prev, setPrev] = useState<number | null>(null);
  // Si el optimizador no pudo con una foto, se pide la original.
  const [plain, setPlain] = useState(false);
  const props = (i: number) => (plain ? { src: images[i] } : cardImage(images[i], preset, cols));
  const reducedMotion = useSyncExternalStore(subscribeReducedMotion, getReducedMotion, getReducedMotionServer);

  const canRotate = images.length > 1 && active && !reducedMotion;

  useEffect(() => {
    // No se programa otro cambio hasta que termine el barrido en curso.
    if (!canRotate || prev !== null) return undefined;
    let cancelled = false;
    // Desfase aleatorio para que no cambien todas las tarjetas a la vez (≈4,5–6 s).
    const id = setTimeout(() => {
      const next = (index + 1) % images.length;
      const img = new Image();
      img.onload = () => {
        if (cancelled) return;
        setPrev(index);
        setIndex(next);
      };
      const { src, srcSet, sizes } = cardImage(images[next], preset, cols);
      if (srcSet) { img.sizes = sizes ?? ""; img.srcset = srcSet; }
      img.src = src;
    }, ROTATE_MS + Math.random() * 1500);
    return () => {
      cancelled = true;
      clearTimeout(id);
    };
  }, [canRotate, index, prev, images, preset, cols]);

  return (
    <div className={`fns-media fns-media--${preset}`}>
      <div className="fns-media__mask">
        {prev !== null && (
          <div className="fns-media__layer fns-media__layer--out" key={`p${prev}`}>
            <img className="fns-media__img" {...props(prev)} alt="" draggable={false} />
          </div>
        )}
        <div
          className={`fns-media__layer${prev !== null ? " fns-media__layer--in" : ""}`}
          key={`c${index}`}
          onAnimationEnd={(e) => {
            if (e.target === e.currentTarget) setPrev(null);
          }}
        >
          {/* Sin alt: el nombre ya va escrito en la tarjeta y en su botón. */}
          <img className="fns-media__img" {...props(index)} alt="" draggable={false} decoding="async"
            loading={eager ? "eager" : "lazy"} fetchPriority={eager ? "high" : undefined} onError={plain ? undefined : () => setPlain(true)} />
        </div>
      </div>
    </div>
  );
}
