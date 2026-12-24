"use client";
import { useEffect, useState } from "react";
import { ChevronLeft, ChevronRight, Download, ImageOff, Loader2, Share2 } from "lucide-react";
import Dialog from "@/components/ui/Dialog";

export interface ViewerImage { src: string; label: string }

/**
 * Visor de las imágenes del chat, dentro de la página. Guardar y Compartir usan el archivo, nunca su dirección: la
 * dirección lleva la llave del pedido y quien la recibiera podría abrir el chat.
 */
export default function ImageViewer({ images, index, onIndex, EN, fileName }: {
  images: ViewerImage[]; index: number | null; onIndex: (i: number | null) => void; EN: boolean; fileName: string;
}) {
  const open = index !== null && !!images[index];
  const image = open ? images[index] : null;
  const many = images.length > 1;
  return (
    <Dialog open={open} onClose={() => onIndex(null)} variant="sheet" width={860} closeOnBack closeLabel={EN ? "Close" : "Cerrar"}
      title={image ? `${image.label}${many ? ` · ${index! + 1} ${EN ? "of" : "de"} ${images.length}` : ""}` : (EN ? "Image" : "Imagen")}
      bodyClassName="p-0 flex flex-col">
      {image && <Stage key={image.src} image={image} EN={EN} fileName={fileName}
        onPrev={many ? () => onIndex((index! + images.length - 1) % images.length) : undefined}
        onNext={many ? () => onIndex((index! + 1) % images.length) : undefined} />}
    </Dialog>
  );
}

function Stage({ image, EN, fileName, onPrev, onNext }: { image: ViewerImage; EN: boolean; fileName: string; onPrev?: () => void; onNext?: () => void }) {
  const [zoom, setZoom] = useState(false);
  const [state, setState] = useState<"loading" | "ok" | "error">("loading");
  const [file, setFile] = useState<File | null>(null);
  const [canShare, setCanShare] = useState(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowLeft") onPrev?.();
      if (e.key === "ArrowRight") onNext?.();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onPrev, onNext]);

  // El archivo se prepara antes: el celular solo deja compartir justo después de un toque.
  useEffect(() => {
    const cut = new AbortController();
    fetch(image.src, { signal: cut.signal }).then((r) => (r.ok ? r.blob() : Promise.reject())).then((b) => {
      const f = new File([b], `${fileName}.${b.type.split("/")[1]?.replace("jpeg", "jpg") || "jpg"}`, { type: b.type || "image/jpeg" });
      setFile(f);
      setCanShare(typeof navigator.canShare === "function" && navigator.canShare({ files: [f] }));
    }).catch(() => { /* se puede ver, pero no guardar */ });
    return () => cut.abort();
  }, [image.src, fileName]);

  function save() {
    if (!file) return;
    const a = document.createElement("a");
    a.href = URL.createObjectURL(file);
    a.download = file.name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 10_000);
  }

  return (
    <div data-theme="dark" className="flex min-h-0 flex-1 flex-col bg-sunken text-ink sm:h-[min(76dvh,760px)] sm:flex-none">
      <div className="relative min-h-0 flex-1">
        <div className={`absolute inset-0 ${zoom ? "overflow-auto" : "flex items-center justify-center overflow-hidden p-3"}`}>
          {state === "error" ? (
            <p className="flex flex-col items-center gap-2 text-sm text-muted"><ImageOff size={28} aria-hidden /> {EN ? "We couldn't load this image." : "No pudimos cargar esta imagen."}</p>
          ) : (
            <button type="button" onClick={() => setZoom((z) => !z)} aria-label={zoom ? (EN ? "Fit to screen" : "Ajustar a la pantalla") : (EN ? "Zoom in" : "Acercar")}
              className={zoom ? "block w-[220%] cursor-zoom-out sm:w-[160%]" : "flex h-full w-full cursor-zoom-in items-center justify-center"}>
              {/* eslint-disable-next-line @next/next/no-img-element -- imagen privada del pedido */}
              <img src={image.src} alt={image.label} onLoad={() => setState("ok")} onError={() => setState("error")}
                className={zoom ? "h-auto w-full" : "max-h-full max-w-full rounded-lg object-contain"} />
            </button>
          )}
          {state === "loading" && <Loader2 size={26} aria-label={EN ? "Loading" : "Cargando"} className="absolute animate-spin text-muted" />}
        </div>
        {onPrev && <button type="button" onClick={onPrev} aria-label={EN ? "Previous image" : "Imagen anterior"} className="btn btn-secondary btn-icon absolute left-3 top-1/2 -translate-y-1/2 rounded-full"><ChevronLeft size={20} aria-hidden /></button>}
        {onNext && <button type="button" onClick={onNext} aria-label={EN ? "Next image" : "Imagen siguiente"} className="btn btn-secondary btn-icon absolute right-3 top-1/2 -translate-y-1/2 rounded-full"><ChevronRight size={20} aria-hidden /></button>}
      </div>
      <div className="flex flex-shrink-0 justify-center gap-2 border-t border-line p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
        <button type="button" onClick={save} disabled={!file} className="btn btn-secondary"><Download size={17} aria-hidden /> {EN ? "Save" : "Guardar"}</button>
        {canShare && file && (
          <button type="button" onClick={() => navigator.share({ files: [file] }).catch(() => { /* cerró el menú */ })} className="btn btn-secondary">
            <Share2 size={17} aria-hidden /> {EN ? "Share" : "Compartir"}
          </button>
        )}
      </div>
    </div>
  );
}
