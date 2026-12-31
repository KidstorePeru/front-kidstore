// KidStore — avisos push (dic 2026). Solo muestra avisos: no guarda páginas en caché ni intercepta nada.
// Los envía el servidor (back/src/lib/push.js) a los administradores (panel) y a los clientes (su pedido).

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));

const UA = self.navigator.userAgent || "";
// Safari y todo lo del iPhone exigen mostrar SIEMPRE un aviso por cada push; si no, desactivan los avisos. La web instalada en el
// iPhone no dice «Safari» (ni la que se instaló desde Chrome): se reconoce por el motor, que en los demás dice además «Chrome/».
const MUST_SHOW = /AppleWebKit/.test(UA) && !/Chrome\//.test(UA);

// Al tocar un aviso solo se abren páginas de esta web. Se resuelve como lo hará el navegador, que quita tabuladores y
// «./»: «/<tab>/otra.web» o «/.//otra.web» parecen rutas de aquí y son otra web.
const ownPath = (raw) => {
  if (typeof raw !== "string" || !raw.startsWith("/")) return "/";
  try {
    const u = new URL(raw, self.location.origin);
    return u.origin === self.location.origin && !u.pathname.startsWith("//") ? u.pathname + u.search + u.hash : "/";
  } catch { return "/"; }
};
const isLogin = (clientUrl) => new URL(clientUrl).pathname.startsWith("/admin/login");

const sameScreen = (clientUrl, url) => {
  const a = new URL(clientUrl);
  const b = new URL(url, self.location.origin);
  // Panel: cualquier pantalla del panel. Pedido: la misma página de ese pedido.
  return b.pathname.startsWith("/admin") ? a.pathname.startsWith("/admin") : a.pathname === b.pathname && a.search === b.search;
};

self.addEventListener("push", (event) => {
  let d = {};
  try { d = event.data ? event.data.json() : {}; } catch { d = { body: event.data ? event.data.text() : "" }; }
  if (!d || typeof d !== "object") d = {};
  const url = ownPath(d.url);

  event.waitUntil((async () => {
    const wins = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    // Si esa pantalla está abierta y a la vista, ella misma avisa (sonido / mensaje en el chat). El inicio de sesión
    // del panel no avisa de nada (la sesión caduca sola), y un aviso urgente (un problema) se muestra siempre.
    const onScreen = !d.test && !d.urgent && wins.some((w) => w.focused && w.visibilityState === "visible"
      && sameScreen(w.url, url) && !isLogin(w.url));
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
  const url = ownPath(event.notification.data && event.notification.data.url); // un aviso de antes de esta versión también se revisa
  event.waitUntil((async () => {
    const wins = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    // Con la sesión del panel cerrada se abre la dirección del aviso: pide entrar y luego lleva justo ahí.
    const win = wins.find((w) => sameScreen(w.url, url) && !isLogin(w.url));
    if (win) {
      // El panel abre el chat del aviso sin recargar; la página del pedido ya está al día.
      win.postMessage({ type: "kidstore-push-open", url });
      return win.focus();
    }
    return self.clients.openWindow(url);
  })());
});
