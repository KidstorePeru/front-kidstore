"use client";

import { useState } from "react";
import { CloudUpload, ImagePlus, Loader2 } from "lucide-react";
import { usePreferences } from "@/context/PreferencesContext";
import type { PreparedProof } from "@/lib/paymentProof";

/** Paso «Sube la captura de tu pago»: zona para tocar o soltar la imagen y, con ella puesta, verla antes de enviar. */
export default function ProofUpload({ proof, onOpen, onPick, preparing, failed, disabled }: {
  proof: PreparedProof | null;
  /** Abre el selector de imágenes. */
  onOpen: () => void;
  onPick: (file: File) => void;
  preparing: boolean;
  /** La última que eligió no sirvió (por qué: junto al botón de la ventana de pago). */
  failed: boolean;
  disabled: boolean;
}) {
  const { lang } = usePreferences();
  const EN = lang === "EN";
  const [over, setOver] = useState(false);
  const drop = {
    onDragOver: (e: React.DragEvent) => { e.preventDefault(); setOver(true); },
    onDragLeave: () => setOver(false),
    onDrop: (e: React.DragEvent) => {
      e.preventDefault();
      setOver(false);
      const file = e.dataTransfer.files?.[0];
      if (file && !preparing && !disabled) onPick(file);
    },
  };

  return (
    <div className="mt-4" {...drop}>
      {proof ? (
        <div className={`flex items-center gap-4 rounded-2xl border-2 p-3 ${over ? "border-primary bg-primary-soft" : "border-line"}`}>
          {/* eslint-disable-next-line @next/next/no-img-element -- vista previa local (data URL) */}
          <img src={proof.preview} alt={EN ? "Payment screenshot" : "Captura del pago"}
            className="max-h-52 w-auto max-w-[45%] rounded-xl border border-line object-contain" />
          <div className="min-w-0 flex-1">
            <p className="text-sm font-bold text-ink">{EN ? "Is everything readable?" : "¿Se lee todo bien?"}</p>
            <p className="mt-1 text-sm leading-relaxed text-muted">
              {EN ? "The amount, date and operation number must be visible." : "Debe verse el monto, la fecha y el número de operación."}
            </p>
            <button type="button" onClick={onOpen} disabled={preparing || disabled} className="btn btn-secondary mt-3 min-h-11 px-4 text-sm">
              {preparing ? <Loader2 size={16} className="animate-spin" aria-hidden /> : <ImagePlus size={16} aria-hidden />}
              {EN ? "Change screenshot" : "Cambiar captura"}
            </button>
          </div>
        </div>
      ) : (
        <button type="button" onClick={onOpen} disabled={preparing}
          aria-describedby="captura-detalle"
          className={`flex w-full flex-col items-center gap-1 rounded-2xl border-2 border-dashed px-4 py-6 text-center transition-colors ${
            failed ? "border-danger" : over ? "border-primary bg-primary-soft" : "border-line-strong hover:border-primary hover:bg-card-hover"}`}>
          {preparing ? <Loader2 size={26} className="animate-spin text-primary" aria-hidden /> : <CloudUpload size={26} className="text-primary" aria-hidden />}
          <span className="mt-1 text-[15px] font-bold text-ink">
            {preparing ? (EN ? "Preparing…" : "Preparando…") : (EN ? "Choose the screenshot" : "Elige la captura")}
          </span>
          <span className="hidden text-sm text-muted [@media(pointer:fine)]:block">
            {EN ? "You can also drag it here or paste it with Ctrl + V" : "También puedes arrastrarla aquí o pegarla con Ctrl + V"}
          </span>
        </button>
      )}
      <p id="captura-detalle" className="mt-3 text-[13px] leading-relaxed text-subtle">
        {!proof && (EN ? "It must show the amount, date and operation number. " : "Debe verse el monto, la fecha y el número de operación. ")}
        {EN ? "We verify your payment and you follow the delivery in your order's chat." : "Verificamos tu pago y sigues la entrega en el chat de tu pedido."}
      </p>
    </div>
  );
}
