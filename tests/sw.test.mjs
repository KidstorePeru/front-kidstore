// Avisos push (/sw.js): cuándo se muestra el aviso del sistema y cuándo se calla porque la pantalla ya avisa.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

const CODE = readFileSync(new URL("../public/sw.js", import.meta.url), "utf8");
const CHROME = "Mozilla/5.0 (Windows NT 10.0) AppleWebKit/537.36 Chrome/140.0 Safari/537.36";
const SAFARI = "Mozilla/5.0 (iPhone) AppleWebKit/605.1.15 Version/18.0 Mobile/15E148 Safari/604.1";
const IPHONE_APP = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148"; // instalada: no dice «Safari»
const FIREFOX = "Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:140.0) Gecko/20100101 Firefox/140.0";

/** Avisos que muestra /sw.js al llegar `data` con esas ventanas abiertas. */
async function push(data, wins = [], userAgent = CHROME) {
  const shown = [], on = {};
  const self = {
    navigator: { userAgent }, location: { origin: "https://www.kidstoreperu.com" }, skipWaiting() {},
    addEventListener: (name, fn) => { on[name] = fn; },
    clients: { matchAll: async () => wins.map((w) => ({ focused: true, visibilityState: "visible", ...w, url: `https://www.kidstoreperu.com${w.url}` })) },
    registration: { showNotification: async (title, options) => { shown.push({ title, ...options }); } },
  };
  vm.runInNewContext(CODE, { self, URL, Date });
  let done;
  on.push({ data: { json: () => data }, waitUntil: (p) => { done = p; } });
  await done;
  return shown;
}
const message = { audience: "admin", title: "💬 Ana", url: "/admin?chat=7", tag: "chat-7" };
const problem = { ...message, title: "⚠️ Problema", urgent: true };

test("mensaje: con el panel a la vista no se duplica; cerrado o en segundo plano, sí sale", async () => {
  assert.equal((await push(message, [{ url: "/admin" }])).length, 0);
  assert.equal((await push(message)).length, 1);
  assert.equal((await push(message, [{ url: "/admin", focused: false }])).length, 1);
  assert.equal((await push(message, [{ url: "/games/fortnite" }])).length, 1);
});

test("con la sesión del panel caducada (inicio de sesión a la vista) el aviso sale", async () => {
  assert.equal((await push(message, [{ url: "/admin/login" }])).length, 1);
});

test("un problema sale siempre y con sonido, también con el panel a la vista", async () => {
  for (const ua of [CHROME, SAFARI]) {
    const [n] = await push(problem, [{ url: "/admin" }], ua);
    assert.equal(n?.title, "⚠️ Problema");
    assert.equal(n.silent, false);
  }
  const [quiet] = await push(message, [{ url: "/admin" }], SAFARI); // Safari exige mostrarlo: va sin sonido
  assert.equal(quiet.silent, true);
});

test("iPhone con la web instalada: cada push se muestra siempre, o el iPhone quita los avisos", async () => {
  for (const ua of [SAFARI, IPHONE_APP]) {
    const shown = await push(message, [{ url: "/admin" }], ua);
    assert.equal(shown.length, 1); assert.equal(shown[0].silent, true, "con el panel a la vista, sin sonido");
  }
  for (const ua of [CHROME, FIREFOX]) assert.equal((await push(message, [{ url: "/admin" }], ua)).length, 0);
});
