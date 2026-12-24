import type { ReactNode } from "react";
import { SeasonSky } from "@/seasons/decor";

/** Cabecera de las páginas de texto (ayuda, legales, contacto, reseñas, libro, mi pedido): la misma en todas. */
export default function PageHeader({ title, lead, aside, children, className = "mb-6 lg:mb-8" }: {
  title: ReactNode; lead?: ReactNode;
  /** Imagen al lado del título (solo desde tableta). */
  aside?: ReactNode;
  /** Lo que va debajo: buscador, fecha, estado… */
  children?: ReactNode; className?: string;
}) {
  return (
    <header className={`season-band season-band--pad ${className}`}>
      <SeasonSky variant="band" />
      <div className={aside ? "flex items-center justify-between gap-8" : undefined}>
        <div className="min-w-0">
          {/* En Halloween la luna ocupa esa esquina: el título no pasa por debajo */}
          <h1 className="season-title text-balance text-[28px] font-bold leading-tight text-ink max-sm:[[data-season=halloween]_&]:pr-10 sm:text-[36px]">{title}</h1>
          {lead && <div className="mt-2 max-w-[62ch] space-y-2 text-base leading-relaxed text-muted">{lead}</div>}
          {children}
        </div>
        {aside && <div className="hidden flex-shrink-0 sm:block">{aside}</div>}
      </div>
    </header>
  );
}
