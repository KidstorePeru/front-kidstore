"use client";
// Avisos push en este dispositivo (dic 2026): el navegador los muestra aunque la web esté cerrada.
// El archivo /sw.js los recibe; el servidor los envía (back/src/lib/push.js).

export type PushState =
  | "unsupported"   // el navegador no tiene avisos
  | "ios-install"   // iPhone/iPad: primero hay que añadir la web a la pantalla de inicio
  | "denied"        // el usuario los bloqueó para esta web
  | "off"           // se pueden activar
  | "on";           // activos en este dispositivo

export const isIOS = () =>
  typeof navigator !== "undefined" &&
  (/iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1));

export const isStandalone = () =>
  typeof window !== "undefined" &&
  (window.matchMedia?.("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone === true);

/** La app en la que se abrió la página, si no es un navegador: desde ahí a veces no se puede abrir otra (ni llegan avisos). «app»: no
 *  se sabe cuál. La web instalada en el iPhone tampoco dice «Safari», y no es el caso. */
export function insideApp(ua = navigator.userAgent, installed = isStandalone()): "Instagram" | "Facebook" | "TikTok" | "app" | null {
  if (installed) return null;
  if (/Instagram/i.test(ua)) return "Instagram";
  if (/FBAN|FBAV|FB_IAB/.test(ua)) return "Facebook";
  if (/musical_ly|trill_|Bytedance/i.test(ua)) return "TikTok";
  return /; wv\)|Snapchat/.test(ua) || (/iPhone|iPad|iPod/.test(ua) && !/Safari\//.test(ua)) ? "app" : null;
}

export const pushSupported = () =>
  typeof window !== "undefined" && "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;

/** Estado de los avisos en este dispositivo (sin pedir permiso). */
export async function devicePushState(): Promise<{ state: PushState; sub: PushSubscription | null }> {
  if (!pushSupported()) return { state: isIOS() && !isStandalone() ? "ios-install" : "unsupported", sub: null };
  if (Notification.permission === "denied") return { state: "denied", sub: null };
  const reg = await navigator.serviceWorker.getRegistration("/");
  const sub = reg ? await reg.pushManager.getSubscription() : null;
  return { state: sub && Notification.permission === "granted" ? "on" : "off", sub };
}

function keyBytes(base64url: string): Uint8Array<ArrayBuffer> {
  const pad = "=".repeat((4 - (base64url.length % 4)) % 4);
  const raw = atob((base64url + pad).replace(/-/g, "+").replace(/_/g, "/"));
  const out = new Uint8Array(new ArrayBuffer(raw.length));
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}

function sameKey(sub: PushSubscription, publicKey: string) {
  const current = sub.options?.applicationServerKey;
  if (!current) return true; // el navegador no lo informa: se reutiliza
  const a = new Uint8Array(current);
  const b = keyBytes(publicKey);
  return a.length === b.length && a.every((v, i) => v === b[i]);
}

/**
 * Pide permiso (si hace falta) y devuelve la suscripción de este dispositivo.
 * Lanza Error("denied") si el usuario no lo permite.
 */
export async function subscribeDevice(publicKey: string): Promise<PushSubscription> {
  const perm = Notification.permission === "granted" ? "granted" : await Notification.requestPermission();
  if (perm !== "granted") throw new Error(perm === "denied" ? "denied" : "dismissed");
  await navigator.serviceWorker.register("/sw.js", { scope: "/" });
  const reg = await navigator.serviceWorker.ready;
  let sub = await reg.pushManager.getSubscription();
  // Si el servidor cambió sus claves, la suscripción vieja ya no sirve: se renueva.
  if (sub && !sameKey(sub, publicKey)) { await sub.unsubscribe().catch(() => {}); sub = null; }
  if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(publicKey) });
  return sub;
}

// Del más concreto al más general: Edge, Opera y Samsung también dicen ser Chrome, y Chrome dice ser Safari.
const BROWSERS: [RegExp, string][] = [
  [/Edg(e|A|iOS)?\//, "Edge"], [/OPR\/|OPT\/|Opera/, "Opera"], [/SamsungBrowser/, "Samsung Internet"], [/Firefox|FxiOS/, "Firefox"],
  [/Chrome|CriOS/, "Chrome"], [/Safari/, "Safari"],
];
const SYSTEMS: [RegExp, string][] = [
  [/iPhone|iPod/, "iPhone"], [/iPad/, "iPad"], [/Android/, "Android"], [/Windows/, "Windows"], [/CrOS/, "Chromebook"], [/Mac/, "Mac"], [/Linux/, "Linux"],
];
const nameIn = (list: [RegExp, string][], ua: string) => list.find(([re]) => re.test(ua))?.[1];

/** Nombre corto del dispositivo para la lista del panel: «Chrome en Windows». */
export function deviceLabel(ua = navigator.userAgent, ios = isIOS()) {
  const system = nameIn(SYSTEMS, ua), browser = nameIn(BROWSERS, ua) ?? "Navegador";
  return `${browser} en ${ios && system === "Mac" ? "iPad" : system ?? "otro aparato"}`; // el iPad se presenta como Mac
}

/** Escucha los toques en un aviso cuando la web ya estaba abierta (ver /sw.js). */
export function onPushOpen(cb: (url: string) => void) {
  if (typeof navigator === "undefined" || !("serviceWorker" in navigator)) return () => {};
  const handler = (e: MessageEvent) => {
    if (e.data?.type === "kidstore-push-open" && typeof e.data.url === "string") cb(e.data.url);
  };
  navigator.serviceWorker.addEventListener("message", handler);
  return () => navigator.serviceWorker.removeEventListener("message", handler);
}
