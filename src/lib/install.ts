"use client";
// Poner el panel en la pantalla de inicio, como una app. En el iPhone es la única forma de que lleguen los avisos.
import { useSyncExternalStore } from "react";
import { insideApp, isIOS, isStandalone } from "./push";

interface InstallOffer extends Event { prompt: () => Promise<unknown>; userChoice: Promise<{ outcome: "accepted" | "dismissed" }> }

const KEY = "kidstore_admin_installed"; // en Android la app y el navegador comparten lo guardado: desde el navegador se sabe que ya está
const note = (on: boolean) => { try { if (on) localStorage.setItem(KEY, "1"); else localStorage.removeItem(KEY); } catch { /* sin almacenamiento */ } };
const noted = () => { try { return localStorage.getItem(KEY) === "1"; } catch { return false; } };

let offer: InstallOffer | null = null, done = false;
const listeners = new Set<() => void>();
const tell = () => listeners.forEach((l) => l());
if (typeof window !== "undefined") {
  // Chrome y Edge avisan cuando la página ya se puede instalar (a veces recién a los 30 segundos): se guarda para el botón.
  // Si lo ofrece es que no está instalado (o que lo desinstaló).
  window.addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); offer = e as InstallOffer; done = false; note(false); tell(); });
  window.addEventListener("appinstalled", () => { offer = null; done = true; note(true); tell(); });
  if (isStandalone()) note(true);
}

/** Cómo se instala aquí. «prompt»: con un botón · «ios» y «android»: a mano, desde el menú del navegador · «none»: ya está
 *  instalado, o no se puede. */
export type InstallWay = "none" | "prompt" | "ios" | "android";
export const installWay = (): InstallWay => (done || isStandalone() ? "none" : offer ? "prompt" : isIOS() ? "ios" : /Android/.test(navigator.userAgent) && !noted() ? "android" : "none");
export const useInstallWay = () => useSyncExternalStore((l) => { listeners.add(l); return () => { listeners.delete(l); }; }, installWay, () => "none" as const);

/** Abre la ventana de instalar del navegador. Cada aviso suyo sirve una sola vez. */
export async function installNow() {
  const e = offer;
  offer = null;
  if (e) { await e.prompt(); await e.userChoice; }
  tell();
}

/** Desde qué navegador del iPhone se mira: el botón «Compartir» no está en el mismo sitio. «app»: dentro de otra app no se puede. */
export const iosBrowser = (ua = navigator.userAgent): "chrome" | "safari" | "other" | "app" =>
  (insideApp(ua) ? "app" : /CriOS/.test(ua) ? "chrome" : /FxiOS|EdgiOS|OPT\/|OPiOS|DuckDuckGo|GSA\//.test(ua) ? "other" : "safari");
