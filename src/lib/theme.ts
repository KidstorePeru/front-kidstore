"use client";

import { useSyncExternalStore } from "react";

// Tema claro / oscuro / automático. Lo decide un script del <head> ANTES de pintar (themeBootScript) y vive en
// <html data-theme>; React solo lo lee de ahí. La tienda y el panel guardan su elección por separado.

export type Theme = "light" | "dark";
export type ThemePref = Theme | "auto";

const STORE_KEY = "kidstore_theme";
const ADMIN_KEY = "kidstore_admin_theme";
const EVENT = "ks:theme";
const BAR = { light: "#F6F7FB", dark: "#10121C" } as const; // --bg de cada tema

const inAdmin = () => window.location.pathname.startsWith("/admin");
const prefKey = () => (inAdmin() ? ADMIN_KEY : STORE_KEY);
// Sin almacenamiento (bloqueado o lleno) lo elegido vale mientras la página siga abierta.
const unsaved = new Map<string, ThemePref>();

/** Lo que eligió la persona. Sin elegir: la tienda sigue al aparato; el panel, oscuro como siempre. */
function readPref(): ThemePref {
  let v: string | null = unsaved.get(prefKey()) ?? null;
  if (!v) try { v = localStorage.getItem(prefKey()); } catch { /* sin almacenamiento */ }
  return v === "light" || v === "dark" || v === "auto" ? v : inAdmin() ? "dark" : "auto";
}
const resolve = (p: ThemePref): Theme =>
  p === "auto" ? (window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light") : p;

/** Pone en <html> el tema que toca en esta página (tienda o panel). */
export function applyTheme(smooth = false) {
  const root = document.documentElement;
  const theme = resolve(readPref());
  if (root.dataset.theme !== theme) {
    if (smooth) {
      root.classList.add("theme-switching");
      window.setTimeout(() => root.classList.remove("theme-switching"), 300);
    }
    root.dataset.theme = theme;
  }
  document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]').forEach((m) => { m.content = BAR[theme]; });
  window.dispatchEvent(new Event(EVENT));
}

export function setThemePref(p: ThemePref) {
  unsaved.delete(prefKey());
  try { localStorage.setItem(prefKey(), p); } catch { unsaved.set(prefKey(), p); }
  applyTheme(true);
}

function subscribe(cb: () => void) {
  const system = window.matchMedia("(prefers-color-scheme: dark)");
  const onSystem = () => applyTheme(true);
  const onStorage = (e: StorageEvent) => { if (e.key === STORE_KEY || e.key === ADMIN_KEY) applyTheme(true); }; // otra pestaña
  window.addEventListener(EVENT, cb);
  window.addEventListener("storage", onStorage);
  system.addEventListener("change", onSystem);
  return () => {
    window.removeEventListener(EVENT, cb);
    window.removeEventListener("storage", onStorage);
    system.removeEventListener("change", onSystem);
  };
}

/** Tema que se ve ahora y lo que eligió la persona ("auto" = el del aparato). */
export function useTheme(): { theme: Theme; pref: ThemePref; setPref: (p: ThemePref) => void } {
  const theme = useSyncExternalStore(subscribe, () => (document.documentElement.dataset.theme === "dark" ? "dark" : "light"), () => "light" as Theme);
  const pref = useSyncExternalStore(subscribe, readPref, () => "auto" as ThemePref);
  return { theme, pref, setPref: setThemePref };
}
