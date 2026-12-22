// KidStore — avisos push (dic 2026). Solo muestra avisos: no guarda páginas en caché ni intercepta nada.
// Los envía el servidor (back/src/lib/push.js) a los administradores (panel) y a los clientes (su pedido).
/* eslint-disable no-restricted-globals */

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));

const UA = self.navigator.userAgent || "";
// Safari (iPhone/Mac) exige mostrar SIEMPRE un aviso por cada push; si no, desactiva los avisos.
const MUST_SHOW = /Safari/.test(UA) && !/Chrome|CriOS|Chromium|Edg|Firefox|FxiOS/.test(UA);

const sameScreen = (clientUrl, url) => {
  const a = new URL(clientUrl);
  const b = new URL(url, self.location.origin);
  // Panel: cualquier pantalla del panel. Pedido: la misma página de ese pedido.
  return b.pathname.startsWith("/admin") ? a.pathname.startsWith("/admin") : a.pathname === b.pathname && a.search === b.search;
};

self.addEventListener("push", (event) => {
  let d = {};
  try { d = event.data ? event.data.json() : {}; } catch { d = { body: event.data ? event.data.text() : "" }; }
  const url = typeof d.url === "string" && /^\/(?![\/\\])/.test(d.url) ? d.url : "/";

  event.waitUntil((async () => {
    const wins = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    // Si esa pantalla está abierta y a la vista, ella misma avisa (sonido / mensaje en el chat). El inicio de sesión
    // del panel no avisa de nada (la sesión caduca sola), y un aviso urgente (un problema) se muestra siempre.
    const onScreen = !d.test && !d.urgent && wins.some((w) => w.focused && w.visibilityState === "visible"
      && sameScreen(w.url, url) && !new URL(w.url).pathname.startsWith("/admin/login"));
    if (onScreen && !MUST_SHOW) return;
    await self.registration.showNotification(d.title || "KidStore", {
      body: d.body || "",
      icon: "/brand/app-192.png",
      badge: "/brand/push-badge.png",
      tag: d.tag || undefined,
      renotify: !!d.tag,          // un aviso nuevo del mismo pedido reemplaza al anterior y vuelve a sonar
      silent: onScreen,           // (Safari con la pantalla abierta: sin sonido)
      requireInteraction: d.audience === "admin" && !d.test,
      timestamp: Date.now(),
      data: { url },
    });
  })());
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = (event.notification.data && event.notification.data.url) || "/";
  event.waitUntil((async () => {
    const wins = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    const win = wins.find((w) => sameScreen(w.url, url));
    if (win) {
      // El panel abre el chat del aviso sin recargar; la página del pedido ya está al día.
      win.postMessage({ type: "kidstore-push-open", url });
      return win.focus();
    }
    return self.clients.openWindow(url);
  })());
});
