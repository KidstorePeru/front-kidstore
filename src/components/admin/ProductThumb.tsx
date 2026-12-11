"use client";
// Miniatura de un producto del pedido (panel). Al tocarla se ve en grande: sirve para distinguir
// productos con el mismo nombre (por ejemplo, dos lotes de la tienda de Fortnite).
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Package, X } from "lucide-react";
import { safeItemImg } from "./orderFields";

export function ProductThumb({ src, name, size = 48, detail = "" }: {
  src?: string | null; name: string; size?: number; detail?: string;
}) {
  const img = safeItemImg(src);
  const [failed, setFailed] = useState(false);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    // En captura y sin propagar: Esc cierra solo la imagen, no la ventana del chat que está debajo.
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") { e.stopPropagation(); setOpen(false); } };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [open]);

  const box = { width: size, height: size, background: "rgba(255,255,255,0.06)", border: "1px solid rgba(255,255,255,0.08)" };
  if (!img || failed) {
    return (
      <span className="rounded-lg flex-shrink-0 flex items-center justify-center" style={box} title="Sin imagen">
        <Package size={Math.round(size * 0.38)} style={{ color: "rgba(255,255,255,0.35)" }} />
      </span>
    );
  }
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} title="Ver la imagen en grande" aria-label={`Ver en grande: ${name}`}
        className="rounded-lg overflow-hidden flex-shrink-0 transition-all hover:brightness-110 hover:ring-2 hover:ring-[rgba(124,104,214,0.6)] cursor-zoom-in"
        style={box}>
        {/* eslint-disable-next-line @next/next/no-img-element -- miniaturas de la web o de fortnite-api.com (ver safeItemImg) */}
        <img src={img} alt={name} loading="lazy" referrerPolicy="no-referrer" onError={() => setFailed(true)}
          className="w-full h-full object-contain" />
      </button>
      {/* En el body: el chat es un contenedor (container query) y recortaría una capa "fixed" dentro de él. */}
      {open && createPortal(
        <div role="dialog" aria-modal="true" aria-label={name} onClick={() => setOpen(false)}
          className="fixed inset-0 z-[90] flex items-center justify-center p-5 cursor-zoom-out" style={{ background: "rgba(5,6,12,0.85)" }}>
          <figure className="w-full max-w-[min(92vw,440px)] cursor-default" onClick={(e) => e.stopPropagation()}>
            {/* eslint-disable-next-line @next/next/no-img-element -- misma imagen, en grande */}
            <img src={img} alt={name} referrerPolicy="no-referrer"
              className="w-full max-h-[68vh] object-contain rounded-2xl p-3" style={{ background: "rgba(255,255,255,0.06)" }} />
            <figcaption className="mt-3 text-center">
              <span className="block text-[15px] font-black text-white">{name}</span>
              {detail && <span className="block mt-0.5 text-[12px]" style={{ color: "rgba(255,255,255,0.65)" }}>{detail}</span>}
            </figcaption>
          </figure>
          <button type="button" onClick={() => setOpen(false)} aria-label="Cerrar imagen"
            className="absolute top-4 right-4 w-10 h-10 rounded-full flex items-center justify-center"
            style={{ background: "rgba(255,255,255,0.12)", color: "#fff" }}>
            <X size={18} />
          </button>
        </div>,
        document.body,
      )}
    </>
  );
}
