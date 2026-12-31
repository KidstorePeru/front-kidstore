// El panel y «Mi pedido» en el celular: instalarlo como app, los pasos del iPhone y el sitio que deja el teclado.
// Ejecutar: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { loadPage } from "./paginas.mjs";

const file = (p) => new URL("../" + p, import.meta.url), text = (p) => readFileSync(file(p), "utf8");
const IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko)";
const CHROME = `${IPHONE} CriOS/143.0.7499.38 Mobile/15E148 Safari/604.1`, SAFARI = `${IPHONE} Version/26.1 Mobile/15E148 Safari/604.1`;
const ANDROID = "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Chrome/143.0.0.0 Mobile Safari/537.36";
const PC = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/143.0.0.0 Safari/537.36";

/** Un navegador de mentira: quién dice ser y si la página ya está instalada. */
const world = Object.assign(new EventTarget(), { matchMedia: () => ({ matches: world.installed }), installed: false });
let ua = CHROME;
Object.defineProperty(globalThis, "navigator", { configurable: true, value: { get userAgent() { return ua; }, platform: "", maxTouchPoints: 5 } });
globalThis.window = world;
const kept = new Map();
Object.defineProperty(globalThis, "localStorage", { configurable: true, value: { getItem: (k) => kept.get(k) ?? null, setItem: (k, v) => kept.set(k, v), removeItem: (k) => kept.delete(k) } });
const I = await loadPage("lib/install.ts");
const { iosSteps, InstallGuide } = await loadPage("components/admin/AdminInstall.tsx");
const as = (agent, installed = false) => { ua = agent; world.installed = installed; return I.installWay(); };

test("cómo se instala: a mano en el iPhone, con botón donde el navegador lo ofrece, y nada si ya está", async () => {
  assert.deepEqual([as(CHROME), as(SAFARI), as(ANDROID), as(PC)], ["ios", "ios", "android", "none"]);
  assert.deepEqual([as(CHROME, true), as(ANDROID, true)], ["none", "none"], "ya instalado");
  let asked = 0;
  const offer = Object.assign(new Event("beforeinstallprompt", { cancelable: true }), { prompt: async () => { asked++; }, userChoice: Promise.resolve({ outcome: "dismissed" }) });
  world.dispatchEvent(offer);
  assert.ok(offer.defaultPrevented, "sin la barra del navegador encima del panel"); assert.equal(as(ANDROID), "prompt"); assert.equal(as(PC), "prompt");
  await I.installNow(); await I.installNow();
  assert.equal(asked, 1, "cada aviso del navegador sirve una vez"); assert.equal(as(ANDROID), "android", "dijo que no: quedan los pasos a mano");
  world.dispatchEvent(new Event("appinstalled")); assert.equal(as(ANDROID), "none"); assert.equal(kept.get("kidstore_admin_installed"), "1", "otro día, desde el navegador, no lo vuelve a pedir");
  world.dispatchEvent(new Event("beforeinstallprompt", { cancelable: true })); assert.equal(kept.size, 0, "lo desinstaló: se puede ofrecer otra vez"); assert.equal(as(ANDROID), "prompt");
});

test("los pasos del iPhone dicen dónde está «Compartir» en su navegador", () => {
  assert.deepEqual([CHROME, SAFARI, `${IPHONE} EdgiOS/143.0 Mobile/15E148 Safari/604.1`, `${IPHONE} Mobile/15E148 Instagram 390.0`].map((x) => I.iosBrowser(x)), ["chrome", "safari", "other", "app"]);
  const chrome = iosSteps("chrome"), app = iosSteps("app");
  assert.match(chrome[0].text, /a la derecha de la dirección/); assert.equal(app.length, chrome.length + 1); assert.match(app[0].title, /Chrome o Safari/);
  const all = chrome.map((s) => `${s.title} ${s.text}`).join(" ");
  for (const must of [/«Agregar a Inicio»/, /«Abrir como app web»/, /«KS Panel»/, /«Activar avisos»/]) assert.match(all, must);
  assert.match(text("public/admin.webmanifest"), /"short_name": "KS Panel"/, "el nombre que saldrá en el icono");
  ua = CHROME; assert.doesNotThrow(() => renderToStaticMarkup(h(InstallGuide, { open: false, onClose() {}, way: "ios" })));
});

test("el panel y «Mi pedido» son dos apps distintas, con iconos que existen y del tamaño que dicen", async () => {
  const panel = JSON.parse(text("public/admin.webmanifest")), order = await (await loadPage("app/mi-pedido/app.webmanifest/route.ts")).GET().json();
  assert.deepEqual([panel.id, panel.start_url, panel.scope, panel.display], ["/admin", "/admin", "/admin", "standalone"]);
  assert.equal(order.start_url, undefined, "cada pedido abre el suyo"); assert.notEqual(order.id, panel.id);
  for (const m of [panel, order]) {
    assert.ok(["192x192", "512x512"].every((s) => m.icons.some((i) => i.sizes === s && (i.purpose ?? "any") === "any"))); assert.ok(m.icons.some((i) => i.purpose === "maskable"));
    for (const i of m.icons) { const png = readFileSync(file(`public${i.src}`)); assert.equal(`${png.readUInt32BE(16)}x${png.readUInt32BE(20)}`, i.sizes, i.src); }
  }
  assert.match(text("src/app/admin/layout.tsx"), /apple: \{ url: "\/brand\/panel-apple-180\.png"/); assert.ok(!existsSync(file("src/app/admin/apple-icon.png")), "dentro de /admin pediría la sesión");
  for (const p of ["src/app/apple-icon.png", "public/brand/panel-apple-180.png"]) { const png = readFileSync(file(p)); assert.equal(png.readUInt32BE(16), 180); assert.ok(![4, 6].includes(png[25]) && !png.includes("tRNS"), `${p}: con fondo, el iPhone pinta de negro lo transparente`); }
});

test("mientras carga «Mi pedido», el hueco del chat mide lo mismo que el chat", () => {
  const height = (p) => text(p).match(/ h-\[clamp\([^\]]+\]/)?.[0];
  assert.ok(height("src/components/orders/OrderChat.tsx")); assert.equal(height("src/components/orders/OrderSkeleton.tsx"), height("src/components/orders/OrderChat.tsx"));
});

test("las páginas que se instalan llegan hasta el borde, y la caja de escribir no queda debajo de la franja de gestos", () => {
  for (const p of ["src/app/admin/layout.tsx", "src/app/mi-pedido/page.tsx"]) assert.match(text(p), /viewportFit: "cover"/);
  for (const p of ["src/components/admin/chat/Composer.tsx", "src/components/orders/chat/Composer.tsx"]) { assert.match(text(p), /max\([\d.]+rem,var\(--safe-b\)\)/); }
  assert.match(text("src/app/globals.css"), /--safe-b: env\(safe-area-inset-bottom, 0px\)/);
  assert.match(text("src/components/admin/chat/ChatPanel.tsx"), /pb-\[max\(0\.875rem,var\(--safe-b\)\)\][^\n]*Pedido cancelado/);
});

test("instalada como app, la pantalla se ata a los bordes: en el iPhone 100vh cuenta la franja de la hora y cortaba lo de abajo", () => {
  const css = text("src/app/globals.css"), at = css.indexOf("@media (display-mode: standalone)");
  const block = css.slice(at, css.indexOf(".panel {", at));
  assert.match(block, /\.screen-h \{\s*position: fixed; inset: 0; height: auto;/); assert.doesNotMatch(block, /height: 100[dls]?vh/);
  assert.match(block, /html \{ min-height: min\(100lvh, calc\(100% \+ env\(safe-area-inset-top, 0px\)\)\); \}/);
  for (const p of ["src/components/admin/AdminDashboard.tsx", "src/components/orders/OrderChat.tsx", "src/lib/phoneView.ts"]) assert.match(text(p), /"screen-h|`screen-h/, `${p}: las tres cajas se miden igual`);
});

test("las cabeceras van pegadas arriba y con fondo liso: si no, el iPhone difumina el título que queda bajo la hora", () => {
  for (const [p, bg] of [["src/components/admin/panel/shell.tsx", "bg-surface"], ["src/components/admin/chat/ChatPanel.tsx", "bg-card"], ["src/components/layout/Navbar.tsx", "bg-surface"]]) {
    const cls = text(p).match(/<header[^>]*className="([^"]+)"/)?.[1] ?? "";
    assert.match(cls, /\bsticky top-0\b/, p); assert.match(cls, new RegExp(`(^| )${bg}( |$)`), p); assert.doesNotMatch(cls, /backdrop|opacity/, p);
  }
  const z = (p, re) => Number(text(p).match(re)?.[1]);
  const chat = z("src/components/admin/chat/ChatPanel.tsx", /<header className="sticky top-0 z-\[?(\d+)/), bar = z("src/components/admin/panel/shell.tsx", /<header[^>]*sticky top-0 z-\[?(\d+)/), replies = z("src/components/admin/chat/Composer.tsx", /bottom-full z-(\d+)/);
  assert.ok(chat > 10 && chat < replies && chat < bar, `la del chat no tapa ni la campana ni los atajos: ${[chat, replies, bar]}`);
  assert.match(text("src/components/orders/OrderChat.tsx"), /<header[^>]*bg-card[^>]*full \? "sticky top-0/); assert.match(text("src/components/ui/Dialog.tsx"), /sticky top-0 z-\[1\][^"]*bg-surface/);
  assert.match(text("src/components/admin/AdminLoginPage.tsx"), /fixed inset-x-0 top-0 z-10 h-3 bg-page/);
});
