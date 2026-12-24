import type { CSSProperties, ElementType, ReactNode } from "react";

interface RevealProps {
  children: ReactNode;
  /** Etiqueta a renderizar (por defecto div). */
  as?: ElementType;
  className?: string;
  style?: CSSProperties;
}

/**
 * Aparece suavemente al bajar por la página. Es solo CSS (globals.css, [data-reveal]): el contenido llega visible del
 * servidor y, si el navegador no sabe animarlo o la persona pidió menos movimiento, simplemente se ve.
 */
export default function Reveal({ children, as: Tag = "div", className, style }: RevealProps) {
  return <Tag data-reveal="" className={className} style={style}>{children}</Tag>;
}
