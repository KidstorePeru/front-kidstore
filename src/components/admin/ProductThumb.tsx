"use client";
// Miniatura de un producto del pedido (panel). Al tocarla se ve en grande: sirve para distinguir
// productos con el mismo nombre (por ejemplo, dos lotes de la tienda de Fortnite).
import { useState } from "react";
import { Package } from "lucide-react";
import Dialog from "@/components/ui/Dialog";
import { safeItemImg } from "./orderFields";

/** Imagen del producto sobre su fondo oscuro (varias llevan letras blancas). `src` sin validar: puede venir del cliente. */
export function ProductImage({ src, name, size = 48, className = "" }: { src?: string | null; name: string; size?: number; className?: string }) {
  const img = safeItemImg(src);
  const [failed, setFailed] = useState<string | null>(null);
  return (
    <span className={`flex flex-shrink-0 items-center justify-center overflow-hidden rounded-[10px] ${img && failed !== img ? "stage" : "bg-sunken text-subtle"} ${className}`} style={{ width: size, height: size }}>
      {img && failed !== img ? (
        // eslint-disable-next-line @next/next/no-img-element -- miniaturas de la web o de fortnite-api.com (ver safeItemImg)
        <img src={img} alt={name} loading="lazy" referrerPolicy="no-referrer" onError={() => setFailed(img)} className="h-full w-full object-contain p-[4%]" />
      ) : <Package size={Math.round(size * 0.42)} aria-hidden />}
    </span>
  );
}

export function ProductThumb({ src, name, size = 48, detail = "" }: {
  src?: string | null; name: string; size?: number; detail?: string;
}) {
  const img = safeItemImg(src);
  const [open, setOpen] = useState(false);
  if (!img) return <ProductImage name={name} size={size} />;
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} title="Ver la imagen en grande" aria-label={`Ver en grande: ${name}`}
        className="flex-shrink-0 cursor-zoom-in rounded-[10px] transition-shadow hover:ring-2 hover:ring-primary">
        <ProductImage src={img} name="" size={size} />
      </button>
      <Dialog open={open} onClose={() => setOpen(false)} title={name} width={460}>
        <div className="stage flex items-center justify-center rounded-xl">
          {/* eslint-disable-next-line @next/next/no-img-element -- misma imagen, en grande */}
          <img src={img} alt={name} referrerPolicy="no-referrer" className="max-h-[60vh] w-full object-contain p-4" />
        </div>
        {detail && <p className="mt-4 text-[13px] text-muted">{detail}</p>}
      </Dialog>
    </>
  );
}
