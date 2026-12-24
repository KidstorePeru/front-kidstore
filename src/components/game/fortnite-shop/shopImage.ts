// Fotos de la tienda a la medida de la tarjeta. Las originales son PNG de 1024 a 2048 px (hasta 900 KB): pasan por el
// optimizador de Next, que las sirve en WebP/AVIF. Solo se ofrecen tres tamaños para que el HTML no se alargue.
import { getImageProps } from "next/image";
import type { ImagePreset } from "./model";

// Sitios permitidos en next.config.ts (images.remotePatterns); lo demás se pide tal cual.
const ALLOWED = /^https:\/\/(?:fortnite-api\.com\/images\/|[\w-]+\.fortnite-api\.com\/)/;

export interface ImgProps { src: string; srcSet?: string; sizes?: string }

export function shopImage(src: string, sizes: string, widths: number[]): ImgProps {
  if (!ALLOWED.test(src)) return { src };
  const { props } = getImageProps({ src, alt: "", width: 1024, height: 1024, sizes });
  const all = (props.srcSet ?? "").split(", ").map((c) => ({ c, w: parseInt(c.slice(c.lastIndexOf(" ") + 1), 10) }));
  const some = all.filter((x) => widths.includes(x.w));
  if (!some.length) return { src: props.src, srcSet: props.srcSet, sizes };
  return { src: some[some.length - 1].c.split(" ")[0], srcSet: some.map((x) => x.c).join(", "), sizes };
}

const S = [256, 384, 640], M = [384, 640, 828], L = [640, 828, 1080];
// Tamaño real al que se dibuja cada foto (la escala de su preset en fortnite-shop.css): celular (vw) y computadora (px).
const CARD: Record<ImagePreset, [number, number, number[]]> = {
  default: [80, 828, M], "outfit-wide": [100, 828, L], bundle: [70, 600, M], tool: [54, 400, S], half: [48, 360, S],
  kicks: [48, 370, S], standard: [44, 330, S], full: [100, 750, L], square: [42, 320, S],
};

export function cardImage(src: string, preset: ImagePreset, cols: number): ImgProps {
  const [vw, px, widths] = CARD[preset];
  if (preset === "bundle" && cols > 1) return shopImage(src, `(min-width:1024px) ${cols > 2 ? 1080 : 750}px, 100vw`, L);
  return shopImage(src, `(min-width:1024px) ${px}px, (min-width:640px) ${Math.round(vw * 0.6)}vw, ${vw}vw`, widths);
}
