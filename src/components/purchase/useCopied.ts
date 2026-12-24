"use client";
import { useEffect, useRef, useState } from "react";

/** Los navegadores dentro de Instagram o TikTok bloquean el portapapeles: ahí se prueba la forma antigua. */
async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch { /* se intenta de la otra forma */ }
  const back = document.activeElement as HTMLElement | null;
  const area = document.createElement("textarea");
  area.value = text;
  area.readOnly = true;
  area.style.cssText = "position:fixed;top:0;left:0;opacity:0;font-size:16px";
  document.body.appendChild(area);
  try {
    area.select();
    return document.execCommand("copy");
  } catch {
    return false;
  } finally {
    area.remove();
    back?.focus({ preventScroll: true });
  }
}

/** Copiar un dato de una lista: cuál se acaba de copiar (dos segundos) o cuál no se pudo. */
export function useCopied() {
  const [last, setLast] = useState<{ id: string; ok: boolean } | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  async function copy(id: string) {
    const ok = await copyText(id);
    clearTimeout(timer.current);
    setLast({ id, ok });
    timer.current = setTimeout(() => setLast(null), ok ? 2000 : 6000);
  }
  return { copied: last?.ok ? last.id : null, failed: last && !last.ok ? last.id : null, copy };
}
