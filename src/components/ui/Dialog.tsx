"use client";

import { useEffect, useId, useRef, type ReactNode, type RefObject } from "react";
import { X } from "lucide-react";

interface DialogProps {
  open: boolean;
  onClose: () => void;
  /** Nombre de la ventana (lo dice el lector de pantalla; se ve si `header` no trae otra cosa). */
  title: string;
  /** "center": ventana; "sheet": pantalla completa en celular; "drawer": panel a la derecha. */
  variant?: "center" | "sheet" | "drawer";
  /** Ancho máximo en píxeles. */
  width?: number;
  /** Cabecera propia (sustituye al título). `null` = sin cabecera: pon tú un botón de cerrar. */
  header?: ReactNode | null;
  /** Pie fijo, siempre a la vista (botón principal). */
  footer?: ReactNode;
  children: ReactNode;
  /** Qué recibe el foco al abrir (si no, la propia ventana: así no salta el teclado del celular). */
  initialFocus?: RefObject<HTMLElement | null>;
  /** El botón «atrás» del celular cierra la ventana en vez de salir de la página. */
  closeOnBack?: boolean;
  /** Con datos a medio escribir: tocar fuera no la cierra. */
  keepOnOutside?: boolean;
  closeLabel?: string;
  /** Relleno del contenido (por defecto p-5). */
  bodyClassName?: string;
}

/**
 * Ventana de la web. Usa <dialog>, así que el navegador se encarga de lo importante: el foco no sale de ella, Esc la
 * cierra, la página de atrás queda inactiva y al cerrar el foco vuelve a donde estaba.
 */
export default function Dialog({
  open, onClose, title, variant = "center", width, header, footer, children, initialFocus, closeOnBack = false,
  keepOnOutside = false, closeLabel = "Cerrar", bodyClassName = "p-5",
}: DialogProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const downOutside = useRef(false);
  const titleId = useId();
  const close = useRef(onClose);
  useEffect(() => { close.current = onClose; });

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) {
      const root = document.documentElement;
      // Con otra ventana ya abierta la barra no está: vale lo que se midió al abrir la primera.
      if (!document.querySelector("dialog[data-ks-dialog][open]")) {
        const bar = window.innerWidth - root.clientWidth;
        root.style.setProperty("--ks-scrollbar", `${bar > 0 && bar < 40 ? bar : 0}px`);
      }
      d.showModal();
      (initialFocus?.current ?? d).focus({ preventScroll: true });
    } else if (!open && d.open) d.close();
  }, [open, initialFocus]);

  // «Atrás» en el celular: la ventana ocupa un paso del historial mientras está abierta.
  useEffect(() => {
    if (!open || !closeOnBack) return;
    let pushed = false;
    const mark = `${titleId}-${Math.round(performance.now())}`;
    const onPop = () => {
      // Se cerró otra ventana que estaba encima: el paso actual sigue siendo el de esta.
      if (!pushed || window.history.state?.ksDialog === mark) return;
      pushed = false;
      close.current();
    };
    const timer = window.setTimeout(() => {
      window.history.pushState({ ...window.history.state, ksDialog: mark }, "");
      pushed = true;
      window.addEventListener("popstate", onPop);
    }, 60);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("popstate", onPop);
      if (pushed && window.history.state?.ksDialog === mark) window.history.back();
    };
  }, [open, closeOnBack, titleId]);

  return (
    <dialog
      ref={ref}
      data-ks-dialog={variant}
      tabIndex={-1}
      aria-labelledby={titleId}
      style={width ? ({ "--ks-width": `${width}px` } as React.CSSProperties) : undefined}
      onCancel={(e) => { if (e.target === e.currentTarget) { e.preventDefault(); onClose(); } }}
      onClose={(e) => { if (e.target === e.currentTarget && open) onClose(); }}
      // Solo cierra si el toque EMPIEZA y TERMINA fuera (seleccionar texto y soltar fuera ya no la cierra).
      onPointerDown={(e) => { downOutside.current = e.target === e.currentTarget; }}
      onClick={(e) => { if (!keepOnOutside && downOutside.current && e.target === e.currentTarget) onClose(); }}
    >
      {open && (
        <div className="ks-panel">
          {header === null ? <h2 id={titleId} className="sr-only">{title}</h2> : (
            <div className="flex flex-shrink-0 items-start gap-3 border-b border-line py-3 pl-5 pr-3">
              {/* Un título largo baja de línea; la X se queda arriba, a la altura de la primera. */}
              <div className="flex min-h-11 min-w-0 flex-1 flex-col justify-center">
                {header === undefined
                  ? <h2 id={titleId} className="text-base font-bold leading-snug text-ink [overflow-wrap:anywhere]">{title}</h2>
                  : <><h2 id={titleId} className="sr-only">{title}</h2>{header}</>}
              </div>
              <button type="button" onClick={onClose} aria-label={closeLabel} className="btn btn-ghost btn-icon">
                <X size={20} aria-hidden />
              </button>
            </div>
          )}
          <div className={`min-h-0 flex-1 overflow-y-auto overscroll-contain ${bodyClassName}`}>{children}</div>
          {footer && (
            <div className="flex-shrink-0 border-t border-line bg-surface p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">{footer}</div>
          )}
        </div>
      )}
    </dialog>
  );
}
