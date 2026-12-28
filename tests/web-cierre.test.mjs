import { readFileSync, readdirSync } from "node:fs";
import test from "node:test";
import assert from "node:assert/strict";
import { load } from "./pedidoWeb.mjs";

const { USD_FALLBACK } = await load("lib/rates.ts");
const { usdRate } = await load("lib/usdRate.ts");
const { CATALOG } = await load("config/catalog.ts");

const HOUR = 3_600_000, NOW = Date.UTC(2026, 11, 24);
/** Servicio de tipo de cambio de mentira: responde `rate`, o falla si es null. */
function service(t, first) {
  const real = globalThis.fetch, s = { rate: first, asked: 0 };
  globalThis.fetch = async () => { s.asked++; if (s.rate === null) throw new Error("sin servicio"); return new Response(JSON.stringify({ rates: { USD: s.rate } })); };
  t.after(() => { globalThis.fetch = real; delete globalThis.ksUsdRate; });
  delete globalThis.ksUsdRate;
  return s;
}
/** Con un valor anterior no se hace esperar a nadie: el nuevo llega después. */
const settle = () => new Promise((r) => setTimeout(r, 5));

test("el tipo de cambio guarda el último valor bueno y lo usa si el servicio falla", async (t) => {
  const s = service(t, 0.29);
  assert.deepEqual(await usdRate(NOW), { usd: 0.29, live: true, fresh: true });
  s.rate = null;
  await usdRate(NOW + 7 * HOUR); await settle();
  const later = await usdRate(NOW + 7 * HOUR + 1000);
  assert.deepEqual([later.usd, later.live, later.fresh], [0.29, true, false]);
  assert.equal(s.asked, 2, "tras fallar no insiste en cada visita");
  s.rate = 0.3;
  await usdRate(NOW + 7 * HOUR + 61_000); await settle();
  assert.equal((await usdRate(NOW + 7 * HOUR + 62_000)).usd, 0.3, "en cuanto vuelve, toma el nuevo");
});

test("el valor de reserva solo vale si nunca hubo uno, y se dice que no es el de hoy", async (t) => {
  const s = service(t, null);
  const r = await usdRate(NOW);
  assert.deepEqual([r.usd, r.live], [USD_FALLBACK, false]);
  s.rate = 0.28;
  assert.deepEqual([(await usdRate(NOW + 61_000)).usd, (await usdRate(NOW + 61_000)).live], [0.28, true]);
});

test("un tipo de cambio absurdo no se usa", async (t) => {
  service(t, "nada");
  assert.equal((await usdRate(NOW)).live, false);
});

test("cada producto del catálogo (también los ocultos y los de fecha) tiene su página, y el resto da 404", async () => {
  const dir = new URL("../src/app/games/", import.meta.url);
  const games = readdirSync(dir, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name);
  assert.deepEqual(games.toSorted(), CATALOG.map((g) => g.slug).toSorted());
  for (const game of games) {
    const src = readFileSync(new URL(`${game}/[slug]/page.tsx`, dir), "utf8");
    assert.match(src, /export const dynamicParams = false/, game);
    const list = /generateStaticParams\(\) \{\s*return (\w+)\.map\(\(p\) => \(\{ slug: (?:p\.slug|urlSlug\(p\.slug\)) \}\)\)/.exec(src)?.[1];
    const from = new RegExp(`import \\{[^}]*\\b${list}\\b[^}]*\\} from "@/(data/\\w+)"`).exec(src)?.[1];
    assert.ok(list && from, `${game}: no se reconoce su lista`);
    const slugs = new Set((await load(`${from}.ts`))[list].map((p) => p.slug));
    const missing = CATALOG.find((g) => g.slug === game).products.filter((p) => !slugs.has(p.slug)).map((p) => p.slug);
    assert.deepEqual(missing, [], game);
  }
});

test("sin almacenamiento la sesión vive en memoria durante la visita", async (t) => {
  const { getToken, setToken } = await load("lib/api.ts");
  const blocked = () => { throw new DOMException("bloqueado", "SecurityError"); };
  globalThis.window = {};
  globalThis.localStorage = { getItem: blocked, setItem: blocked, removeItem: blocked };
  t.after(() => { delete globalThis.window; delete globalThis.localStorage; });
  assert.equal(getToken(), null);
  setToken("abc");
  assert.equal(getToken(), "abc");
  setToken(null);
  assert.equal(getToken(), null);
});

// Historial de navegador de mentira: lo justo para probar lib/backStep.
function browser(t, path) {
  const target = new EventTarget(), entries = [{ url: path, state: null }];
  let at = 0;
  const location = { get href() { return `http://x${entries[at].url}`; } };
  const history = {
    get state() { return entries[at].state; },
    pushState(state, _u, url) { entries.splice(++at, Infinity, { url: url ?? entries[at - 1].url, state }); },
    replaceState(state, _u, url) { entries[at] = { url: url ?? entries[at].url, state }; },
    back() { setTimeout(() => { if (at) { at--; target.dispatchEvent(new Event("popstate")); } }, 1); },
  };
  globalThis.window = { location, history, setTimeout, clearTimeout, addEventListener: target.addEventListener.bind(target), removeEventListener: target.removeEventListener.bind(target) };
  t.after(() => { delete globalThis.window; });
  return { history, urls: () => entries.slice(0, at + 1).map((e) => e.url) };
}
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

test("una ventana abierta ocupa un paso: «atrás» la cierra, y al cerrarla lo devuelve", async (t) => {
  const { holdBackStep } = await load("lib/backStep.ts");
  const b = browser(t, "/a");
  let closed = 0;
  let release = holdBackStep(() => closed++);
  await wait(80);
  assert.deepEqual(b.urls(), ["/a", "/a"]);
  b.history.back(); await wait(20); release();
  await wait(20);
  assert.deepEqual([closed, b.urls()], [1, ["/a"]]);
  release = holdBackStep(() => closed++);
  await wait(80); release(); await wait(20);
  assert.deepEqual([closed, b.urls()], [1, ["/a"]], "cerrada con la X no quedan pasos de sobra");
});

test("un enlace dentro de la ventana no se cancela al cerrarse y no deja pasos repetidos", async (t) => {
  const { holdBackStep, noteNavigation } = await load("lib/backStep.ts");
  const b = browser(t, "/a");
  const release = holdBackStep(() => {});
  await wait(80);
  noteNavigation("/b", "push"); // Next avisa antes de pedir la página…
  release();                    // …la ventana se cierra…
  await wait(20);
  assert.deepEqual(b.urls(), ["/a", "/a"], "no vuelve atrás mientras se va");
  b.history.pushState({}, "", "/b"); // …y la página nueva llega después
  assert.deepEqual(b.urls(), ["/a", "/b"]);
});
