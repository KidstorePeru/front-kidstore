"use client";

import { useEffect, useRef, useState } from "react";
import { Check, Copy } from "lucide-react";

/** Copia y dice si de verdad se copió. Los navegadores dentro de otras apps (Instagram, TikTok…) bloquean el portapapeles:
 *  ahí se prueba la forma antigua, dentro de la ventana abierta (lo de fuera está inactivo y no se puede seleccionar). */
async function copyText(text: string, near: HTMLElement): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch { /* se intenta de la otra forma */ }
  const area = document.createElement("textarea");
  area.value = text;
  area.readOnly = true;
  area.style.cssText = "position:fixed;top:0;left:0;opacity:0;font-size:16px";
  (near.closest("dialog") ?? document.body).appendChild(area);
  try {
    area.select();
    return document.execCommand("copy");
  } catch {
    return false;
  } finally {
    area.remove();
    near.focus({ preventScroll: true });
  }
}

/** Botón de copiar. Si no se puede, selecciona el dato (`target`) para que lo copie manteniendo pulsado. */
export default function CopyButton({ text, target, label, name, EN, className = "btn-soft" }: {
  text: string;
  /** id del elemento que muestra el dato. */
  target: string;
  /** Texto del botón (por defecto «Copiar»). */
  label?: string;
  /** Qué copia, para el lector de pantalla. */
  name: string;
  EN: boolean;
  className?: string;
}) {
  const [state, setState] = useState<"idle" | "ok" | "manual">("idle");
  const timer = useRef<number>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  async function copy(e: React.MouseEvent<HTMLButtonElement>) {
    const button = e.currentTarget;
    const ok = await copyText(text, button);
    setState(ok ? "ok" : "manual");
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setState("idle"), ok ? 2200 : 6000);
    const shown = !ok && document.getElementById(target);
    if (shown) window.getSelection()?.selectAllChildren(shown);
  }

  const idle = label ?? (EN ? "Copy" : "Copiar");
  return (
    <>
      <button type="button" onClick={copy} aria-label={`${EN ? "Copy" : "Copiar"} ${name}`}
        className={`btn min-h-11 flex-shrink-0 px-3.5 text-[13px] ${className}`}>
        {state === "ok" ? <Check size={16} aria-hidden /> : <Copy size={16} aria-hidden />}
        {state === "ok" ? (EN ? "Copied" : "Copiado") : state === "manual" ? (EN ? "Press and hold" : "Mantén pulsado") : idle}
      </button>
      <span role="status" className="sr-only">
        {state === "ok" ? (EN ? `${name} copied` : `${name}: copiado`)
          : state === "manual" ? (EN ? "Couldn't copy: press and hold the text to copy it" : "No se pudo copiar: mantén pulsado el dato para copiarlo") : ""}
      </span>
    </>
  );
}
