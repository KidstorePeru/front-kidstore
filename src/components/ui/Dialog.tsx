"use client";

import { useEffect, useId, useRef, useState, type ReactNode, type RefObject } from "react";
import { X } from "lucide-react";
import { holdBackStep } from "@/lib/backStep";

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
  /** El botón «atrás» del celular cierra la ventana en vez de salir de la página. Un enlace de dentro puede cerrarla y navegar
   *  a la vez, sin más: la página nueva toma el paso del historial de la ventana (lib/backStep.ts). */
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
  const openedAt = useRef(0);
  const lastFocus = useRef<HTMLElement | null>(null);
  // El navegador solo deja frenar el primer Esc o «atrás» de Android; el segundo seguido cierra la ventana aunque su dueño no
  // quiera (está enviando un pago). Si tras avisarle sigue con `open`, se vuelve a abrir tal como estaba.
  const shutByBrowser = useRef(false);
  const [shut, setShut] = useState(0);
  const titleId = useId();
  const close = useRef(onClose);
  useEffect(() => { close.current = onClose; });

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    const again = shutByBrowser.current, was = lastFocus.current;
    shutByBrowser.current = false;
    if (open && !d.open) {
      const root = document.documentElement;
      // Con otra ventana ya abierta la barra no está: vale lo que se midió al abrir la primera.
      if (!document.querySelector("dialog[data-ks-dialog][open]")) {
        const bar = window.innerWidth - root.clientWidth;
        root.style.setProperty("--ks-scrollbar", `${bar > 0 && bar < 40 ? bar : 0}px`);
      }
      d.toggleAttribute("data-ks-again", again); // sin volver a animar la entrada
      d.showModal();
      openedAt.current = performance.now();
      if (again) d.focus({ preventScroll: true }); // por si lo que tenía el foco ya no puede recibirlo (botón «Enviando»)
      ((again ? was : initialFocus?.current) ?? d).focus({ preventScroll: true });
    } else if (!open && d.open) d.close();
  }, [open, initialFocus, shut]);

  useEffect(() => (open && closeOnBack ? holdBackStep(() => close.current()) : undefined), [open, closeOnBack]);

  return (
    <dialog
      ref={ref}
      data-ks-dialog={variant}
      tabIndex={-1}
      aria-labelledby={titleId}
      style={width ? ({ "--ks-width": `${width}px` } as React.CSSProperties) : undefined}
      onCancel={(e) => { if (e.target === e.currentTarget) { e.preventDefault(); onClose(); } }}
      onClose={(e) => {
        if (e.target !== e.currentTarget || !open || e.currentTarget.open) return;
        shutByBrowser.current = true;
        setShut((n) => n + 1);
        onClose();
      }}
      onFocus={(e) => { lastFocus.current = e.target; }}
      // El segundo toque de un doble toque cae en la ventana recién abierta: ni la cierra ni pulsa lo que quedó debajo del dedo.
      onClickCapture={(e) => {
        if (e.isTrusted && e.detail > 0 && e.timeStamp - openedAt.current < 350) { e.preventDefault(); e.stopPropagation(); }
      }}
      // Solo cierra si el toque EMPIEZA y TERMINA fuera (seleccionar texto y soltar fuera ya no la cierra).
      onPointerDown={(e) => { downOutside.current = e.target === e.currentTarget; }}
      onClick={(e) => { if (!keepOnOutside && downOutside.current && e.target === e.currentTarget) onClose(); }}
    >
      {open && (
        <div className="ks-panel">
          {header === null ? <h2 id={titleId} className="sr-only font-semibold">{title}</h2> : (
            // `sticky` y con fondo: a pantalla completa, el iPhone difuminaría el título que queda debajo de la hora.
            <div className="sticky top-0 z-[1] flex flex-shrink-0 items-start gap-3 border-b border-line bg-surface py-3 pl-5 pr-3">
              {/* Un título largo baja de línea; la X se queda arriba, a la altura de la primera. */}
              <div className="flex min-h-11 min-w-0 flex-1 flex-col justify-center">
                {header === undefined
                  ? <h2 id={titleId} className="text-base font-bold leading-snug text-ink [overflow-wrap:anywhere]">{title}</h2>
                  : <><h2 id={titleId} className="sr-only font-semibold">{title}</h2>{header}</>}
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
