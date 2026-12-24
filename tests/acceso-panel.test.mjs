// Acceso al panel: freno de intentos, segundo paso (TOTP), sesión, cierre de sesión, proxy y política de seguridad.
// Todo con datos inventados y sin red (fetch está simulado). Ejecutar: npm test
import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import { readFileSync, readdirSync } from "node:fs";
import { register } from "node:module";
import vm from "node:vm";

const SRC = new URL("../src/", import.meta.url).href;
register(
  "data:text/javascript," +
    encodeURIComponent(`export async function resolve(s, c, next) {
      if (s.startsWith("@/")) s = ${JSON.stringify(SRC)} + s.slice(2);
      if (s === "next/server") s = "next/server.js";
      if ((s.startsWith(".") || s.startsWith("file:")) && !/\\.[a-z]+$/i.test(s)) { try { return await next(s + ".ts", c); } catch {} }
      return next(s, c);
    }`),
);

const EMAIL = "prueba@example.com", PASS = "clave-inventada-1", SECRET32 = "GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ"; // «12345678901234567890» (RFC 6238)
Object.assign(process.env, {
  ADMIN_EMAIL: EMAIL, ADMIN_PASSWORD: PASS, ADMIN_AUTH_SECRET: "s".repeat(40), ADMIN_SESSION_TOKEN: "t", NEXT_PUBLIC_API_URL: "http://back.test", NEXT_PUBLIC_API_KEY: "k",
});
delete process.env.ADMIN_TOTP_SECRET;

const alerts = [], calls = []; // calls: lo que el servidor de la web le pide al back
globalThis.fetch = backOk;
async function backOk(url, init) {
  if (String(url).endsWith("/admin/login-alert")) alerts.push(JSON.parse(init.body));
  else calls.push({ path: String(url).replace("http://back.test", ""), method: init?.method, headers: init?.headers, body: init?.body && JSON.parse(init.body) });
  return new Response('{"success":true}', { status: 200, headers: { "content-type": "application/json" } });
}
console.warn = console.error = () => {};

const guardLib = await import("../src/lib/loginGuard.ts");
const totp = await import("../src/lib/totp.ts");
const session = await import("../src/lib/adminSession.ts");
const login = (await import("../src/app/api/admin-login/route.ts")).POST;
const logout = (await import("../src/app/api/admin-logout/route.ts")).POST;

const URL_ = "https://www.example.com/api/admin-login";
function req(body, { ip = "203.0.113.9", cookie, site = "same-origin", type = "application/json", headers = {} } = {}) {
  return new Request(URL_, {
    method: "POST", body: typeof body === "string" ? body : JSON.stringify(body),
    headers: { "content-type": type, "x-forwarded-for": ip, "user-agent": "Mozilla/5.0 (Windows NT 10.0) Chrome/140 Safari/537", ...(site ? { "sec-fetch-site": site } : {}), ...(cookie ? { cookie } : {}), ...headers },
  });
}
const good = { email: EMAIL, password: PASS }, bad = { email: EMAIL, password: "no" };
const jar = (res) => res.headers.getSetCookie().map((c) => c.split(";")[0]).filter((c) => !c.endsWith("=")).join("; ");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

beforeEach(() => {
  delete globalThis.__ksLoginGuard; delete globalThis.__ksTotpUsed; delete globalThis.__ksBlockedAlertAt;
  delete globalThis.__ksWrongCodes; delete globalThis.__ksStolenAlertAt;
  delete process.env.ADMIN_TOTP_SECRET; process.env.ADMIN_PASSWORD = PASS; alerts.length = 0; calls.length = 0; globalThis.fetch = backOk;
});

/* ── Código de 6 cifras ── */

test("TOTP: los seis casos oficiales del RFC 6238 (SHA-1)", () => {
  const key = Buffer.from("12345678901234567890");
  assert.deepEqual(totp.base32Decode(SECRET32), key);
  for (const [t, code] of [[59, "94287082"], [1111111109, "07081804"], [1111111111, "14050471"], [1234567890, "89005924"], [2000000000, "69279037"], [20000000000, "65353130"]])
    assert.equal(totp.totpAt(key, Math.floor(t / 30), 8), code, String(t));
});

test("TOTP: 30 s de margen, un código no vale dos veces ni uno anterior al ya usado", () => {
  const key = totp.base32Decode(SECRET32), now = 1_800_000_015_000, step = Math.floor(now / 30_000);
  assert.equal(totp.checkTotp(SECRET32, totp.totpAt(key, step - 2), now), false);
  assert.equal(totp.checkTotp(SECRET32, totp.totpAt(key, step + 2), now), false);
  assert.equal(totp.checkTotp(SECRET32, totp.totpAt(key, step), now), true);
  assert.equal(totp.checkTotp(SECRET32, totp.totpAt(key, step), now), false, "repetido");
  assert.equal(totp.checkTotp(SECRET32, totp.totpAt(key, step - 1), now), false, "anterior al usado");
  assert.equal(totp.checkTotp(SECRET32, totp.totpAt(key, step + 1), now), true, "el siguiente sí");
  for (const x of ["", "12345", "1234567", "abcdef"]) assert.equal(totp.checkTotp(SECRET32, x, now), false);
});

test("TOTP: la clave se acepta como la copie el dueño; mal escrita, no", () => {
  const key = totp.base32Decode(SECRET32);
  for (const s of ["gezd gnbv gy3t qojq gezd gnbv gy3t qojq", `otpauth://totp/KidStore:Panel?secret=${SECRET32}&issuer=KidStore`, `${SECRET32}==`]) assert.deepEqual(totp.base32Decode(s), key);
  for (const s of ["", "ABC", "0189".repeat(8), "otpauth://totp/x"]) assert.equal(totp.base32Decode(s), null);
});

/* ── Freno ── */

test("120 contraseñas a la vez desde una conexión: solo se prueban 5", async () => {
  const all = await Promise.all(Array.from({ length: 120 }, (_, i) => login(req(i === 119 ? good : bad))));
  const n = (s) => all.filter((r) => r.status === s).length;
  assert.deepEqual([n(401), n(429), n(200)], [5, 115, 0]);
  assert.ok(Number(all.find((r) => r.status === 429).headers.get("retry-after")) > 800);
  assert.equal(alerts.filter((a) => a.kind === "blocked").length, 1, "un solo aviso de bloqueo");
});

test("IPv6: todo el bloque /64 cuenta como una conexión; otra casa, no", async () => {
  const from = (i) => `2001:db8:1:2:${i.toString(16)}::${i}`;
  await Promise.all([1, 2, 3, 4, 5].map((i) => login(req(bad, { ip: from(i) }))));
  assert.equal((await login(req(bad, { ip: from(99) }))).status, 429);
  assert.equal((await login(req(good, { ip: "2001:db8:1:3::1" }))).status, 200);
  assert.equal(guardLib.ipKey("2001:DB8:1:2:ffff::1"), "2001:db8:1:2::/64");
  assert.equal(guardLib.ipKey("[2001:0db8:0001:0002::5]:443"), "2001:db8:1:2::/64");
  assert.equal(guardLib.ipKey("::ffff:203.0.113.4"), "203.0.113.4");
  assert.equal(guardLib.ipKey("203.0.113.4:5555"), "203.0.113.4");
  assert.equal(guardLib.ipKey(""), "local");
});

test("un ataque desde muchas IP no deja fuera al dueño en su equipo, y ese equipo también tiene su límite", async () => {
  const device = jar(await login(req(good)));
  assert.match(device, /ks_admin_device=/);
  await Promise.all(Array.from({ length: 40 }, (_, i) => login(req(bad, { ip: `198.51.100.${i}` }))));
  assert.equal((await login(req(good, { ip: "192.0.2.77" }))).status, 429, "equipo desconocido: esperando");
  assert.equal((await login(req(good, { cookie: device }))).status, 200, "equipo conocido: entra");
  for (let i = 0; i < 5; i++) assert.equal((await login(req(bad, { cookie: device }))).status, 401);
  assert.equal((await login(req(good, { cookie: device }))).status, 429, "cinco fallos en ese equipo");
  assert.equal((await login(req(good, { cookie: device.replace(/ks_admin_device=(.)/, (_, c) => `ks_admin_device=${c === "a" ? "b" : "a"}`) }))).status, 429, "cookie falsificada: no cuenta como conocido");
});

test("acertar no gasta intentos; la memoria del freno tiene tope", async () => {
  for (let i = 0; i < 12; i++) assert.equal((await login(req(good))).status, 200);
  assert.equal(guardLib.loginGuard().recent(), 0);
  const g = guardLib.createLoginGuard(100);
  for (let i = 0; i < 1000; i++) g.take(`k${i}`, true);
  assert.ok(g.size() <= 100);
  const t0 = 1_000_000, h = guardLib.createLoginGuard();
  for (let i = 0; i < 5; i++) h.take("a", false, t0);
  assert.ok(h.wait("a", false, t0 + 60_000) > 0);
  assert.equal(h.wait("a", false, t0 + guardLib.WINDOW_MS), 0, "a los 15 min se puede otra vez");
});

test("otra web no puede gastar los intentos del dueño, y un envío enorme no se lee", async () => {
  for (let i = 0; i < 40; i++) assert.equal((await login(req(bad, { site: "cross-site" }))).status, 403);
  assert.equal((await login(req(bad, { site: "same-site" }))).status, 403);
  assert.equal((await login(req(JSON.stringify(good), { type: "text/plain" }))).status, 403);
  assert.equal((await login(req(good, { site: null, headers: { origin: "https://otra.example" } }))).status, 403);
  assert.equal(guardLib.loginGuard().recent(), 0, "ninguno contó");
  let read = 0;
  const big = new Request(URL_, { method: "POST", duplex: "half", headers: { "content-type": "application/json", "sec-fetch-site": "same-origin" },
    body: new ReadableStream({ pull(c) { read += 1024; if (read > 50_000_000) c.close(); else c.enqueue(new Uint8Array(1024)); } }) });
  assert.equal((await login(big)).status, 400);
  assert.ok(read < 20_000, `leyó ${read} bytes`);
  assert.equal((await login(req(good, { site: null, headers: { origin: "https://www.example.com", host: "www.example.com" } }))).status, 200, "iPhone antiguo");
});

test("todo acceso fallido tarda lo mismo", async () => {
  const time = async (b, ip) => { const t = performance.now(); await login(req(b, { ip })); return performance.now() - t; };
  const [a, b] = await Promise.all([time({ email: "x@example.com", password: "y" }, "192.0.2.1"), time({ email: EMAIL, password: "y".repeat(500) }, "192.0.2.2")]);
  assert.ok(a > 600 && b > 600 && Math.abs(a - b) < 60, `${a} ${b}`);
});

/* ── Segundo paso ── */

test("segundo paso: pide el código, no lo acepta dos veces y «recordar este equipo» lo evita 30 días", async () => {
  process.env.ADMIN_TOTP_SECRET = "gezd gnbv gy3t qojq gezd gnbv gy3t qojq";
  const key = totp.base32Decode(SECRET32), code = (d = 0) => totp.totpAt(key, Math.floor(Date.now() / 30_000) + d);
  const first = await login(req(good));
  assert.equal(first.status, 401);
  assert.equal((await first.json()).code, "TOTP_REQUIRED");
  assert.equal(first.headers.getSetCookie().length, 0, "sin código no hay cookie");
  assert.equal((await (await login(req({ ...bad, code: code() }))).json()).code, "BAD_CREDENTIALS", "con mala contraseña no se dice nada del código");
  const now = code();
  const ok = await login(req({ ...good, code: now, remember: true }));
  assert.equal(ok.status, 200);
  const cookie = jar(ok);
  assert.equal((await login(req({ ...good, code: now }))).status, 401, "el mismo código, otra vez");
  assert.equal((await login(req(good, { cookie }))).status, 200, "equipo recordado");
  process.env.ADMIN_TOTP_SECRET = "JBSWY3DPEHPK3PXPJBSWY3DPEHPK3PXP";
  assert.equal((await login(req(good, { cookie }))).status, 401, "clave nueva: todos los equipos vuelven a pedir el código");
});

test("segundo paso: quien ya sabe la contraseña no gana intentos de código", async () => {
  process.env.ADMIN_TOTP_SECRET = SECRET32;
  let wrong = 0;
  for (let i = 0; i < 12; i++) {
    await login(req(good)); // solo la contraseña: no debe poner la cuenta a cero
    if ((await login(req({ ...good, code: "000000" }))).status === 401) wrong++;
  }
  assert.equal(wrong, 5);
});

test("segundo paso: desde mil conexiones distintas, 10 códigos equivocados por hora en total; el equipo del dueño no espera", async () => {
  process.env.ADMIN_TOTP_SECRET = SECRET32;
  const key = totp.base32Decode(SECRET32), code = (d = 0) => totp.totpAt(key, Math.floor(Date.now() / 30_000) + d);
  const device = jar(await login(req({ ...good, code: code(-1), remember: false })));
  const free = code(0), tries = Array.from({ length: 25 }, (_, i) => String((Number(free) + 1000 + i) % 1e6).padStart(6, "0"));
  const all = await Promise.all(tries.map((c, i) => login(req({ ...good, code: c }, { ip: `198.51.100.${i}` }))));
  assert.equal(all.filter((r) => r.status === 401).length, 10);
  assert.equal(all.filter((r) => r.status === 429).length, 15);
  assert.equal((await login(req({ ...good, code: free }, { ip: "192.0.2.50" }))).status, 429, "ni el código bueno entra desde un equipo desconocido");
  assert.equal((await login(req({ ...good, code: free }, { cookie: device, ip: "192.0.2.51" }))).status, 200, "el equipo del dueño, sí");
  const stolen = alerts.filter((a) => a.kind === "blocked");
  assert.equal(stolen.length, 1);
  assert.match(stolen[0].device, /contraseña correcta/);
  assert.ok(stolen[0].device.length <= 60, "el servidor corta en 60 letras");
});

test("segundo paso: con la clave mal escrita no entra nadie, y al quitarla se entra con la contraseña", async () => {
  process.env.ADMIN_TOTP_SECRET = "esto no es una clave!";
  const r = await login(req(good));
  assert.equal(r.status, 503);
  assert.match((await r.json()).error, /ADMIN_TOTP_SECRET/);
  delete process.env.ADMIN_TOTP_SECRET;
  assert.equal((await login(req(good))).status, 200);
});

/* ── Sesión ── */

test("la cookie no deja adivinar la contraseña sin conexión, y cambiarla cierra las sesiones", async () => {
  const cookie = jar(await login(req(good)));
  const data = JSON.parse(Buffer.from(cookie.match(/kidstore_admin=([^.;]+)/)[1], "base64url").toString());
  for (const guess of [PASS, `kidstore-admin:${PASS}`, `${EMAIL}\n${PASS}\n`])
    assert.ok(!crypto.createHash("sha256").update(guess).digest("base64url").startsWith(data.pv));
  assert.equal(session.readAdminSession(cookie), EMAIL);
  process.env.ADMIN_PASSWORD = "otra";
  assert.equal(session.readAdminSession(cookie), null);
});

test("cerrar sesión la invalida de verdad (también una copia de la cookie), y otra web no puede cerrarla", async () => {
  const a = jar(await login(req(good))), b = jar(await login(req(good)));
  assert.equal((await logout(req("{}", { cookie: a, site: "cross-site" }))).status, 403);
  assert.equal(session.readAdminSession(a), EMAIL);
  assert.equal((await logout(req("{}", { cookie: a }))).status, 200);
  assert.equal(session.readAdminSession(a), null);
  assert.equal(session.assertAdmin(new Request(URL_, { headers: { cookie: a } })).status, 401);
  assert.equal(session.readAdminSession(b), EMAIL, "la otra sesión sigue");
});

test("la sesión dura 12 h sin uso, se renueva al usarla y nunca pasa de 30 días", async () => {
  const { NextResponse } = await import("next/server.js");
  const H = 3_600_000, t0 = Date.now(), name = session.ADMIN_COOKIE;
  let cookie = `${name}=${session.createAdminSession(EMAIL, t0).value}`;
  assert.ok(session.readSession(cookie, t0 + 11.9 * H));
  assert.equal(session.readSession(cookie, t0 + 12.1 * H), null);
  assert.equal(session.renewAdminSession(cookie, NextResponse.json({}), t0 + 60_000).headers.getSetCookie().length, 0, "recién creada: no");
  let last = t0;
  for (let t = t0 + 6 * H; t < t0 + 40 * 24 * H; t += 6 * H) {
    if (!session.readSession(cookie, t)) break;
    last = t;
    const set = session.renewAdminSession(cookie, NextResponse.json({}), t).headers.getSetCookie()[0];
    if (set) { assert.match(set, /HttpOnly/i); assert.match(set, /SameSite=lax/i); cookie = set.split(";")[0]; }
  }
  assert.ok(last > t0 + 29 * 24 * H && last < t0 + 30 * 24 * H, `duró ${(last - t0) / H / 24} días`);
});

test("si la sesión se cierra en otra pestaña, el panel que espera novedades se entera al momento", async () => {
  const cookie = jar(await login(req(good))), t0 = Date.now();
  globalThis.fetch = () => new Promise(() => {}); // el back espera hasta 25 s a que cambie algo
  const waiting = (await import("../src/app/api/admin-orders/events/route.ts")).GET(new Request("https://www.example.com/api/admin-orders/events?since=1&wait=1", { headers: { cookie, "sec-fetch-site": "same-origin" } }));
  await sleep(20);
  assert.equal((await logout(req("{}", { cookie }))).status, 200);
  const res = await waiting;
  assert.equal(res.status, 401);
  assert.equal(res.headers.getSetCookie().length, 0, "sin alargar una sesión cerrada");
  assert.ok(Date.now() - t0 < 2_500, `tardó ${Date.now() - t0} ms`);
});

test("aviso al dueño: solo cuando entra un equipo nuevo", async () => {
  const cookie = jar(await login(req(good)));
  await login(req(good, { cookie }));
  assert.deepEqual(alerts, [{ kind: "login", ip: "203.0.113.9", device: "Chrome en Windows" }]);
  globalThis.fetch = async () => { throw new Error("back caído"); };
  assert.equal((await login(req(good))).status, 200, "sin back también se entra");
  await sleep(10);
});

test("otra web no puede usar la sesión del panel, tampoco con un navegador que no dice de dónde viene", async () => {
  const cookie = jar(await login(req(good)));
  const from = (headers) => session.assertAdmin(new Request("https://www.example.com/api/admin-users", { headers: { cookie, host: "www.example.com", ...headers } }))?.status ?? 200;
  assert.equal(from({ "sec-fetch-site": "same-origin" }), 200);
  assert.equal(from({ origin: "https://www.example.com" }), 200, "iPhone antiguo, misma web");
  assert.equal(from({}), 200, "sin ninguna de las dos (abrir una captura en otra pestaña)");
  for (const h of [{ "sec-fetch-site": "cross-site" }, { "sec-fetch-site": "same-site" }, { origin: "https://mal.example" }, { origin: "null" }, { origin: "https://www.example.com.mal.example" }]) assert.equal(from(h), 403, JSON.stringify(h));
});

/* ── Lo que el panel pide al servidor de la tienda ── */

const route = (p) => import(`../src/app/api/${p}/route.ts`);
const admin = async (p, { method = "GET", query = "", body, params } = {}) => {
  const cookie = jar(await login(req(good)));
  calls.length = 0;
  const r = await (await route(p))[method](new Request(`https://www.example.com/api/${p}${query}`, {
    method, headers: { cookie, "sec-fetch-site": "same-origin", ...(body ? { "content-type": "application/json" } : {}) }, ...(body ? { body: JSON.stringify(body) } : {}),
  }), { params: Promise.resolve(params ?? {}) });
  return { status: r.status, call: calls[0], n: calls.length };
};

test("pedidos y reseñas: se reenvían los filtros conocidos; los mal escritos no llegan al servidor", async () => {
  assert.equal((await admin("admin-orders")).call.path, "/admin/orders");
  assert.equal((await admin("admin-orders", { query: "?days=60&limit=200&before=900&q=Ana%20%26%20Luis&ids=1,2,3&otro=1" })).call.path, "/admin/orders?days=60&ids=1%2C2%2C3&q=Ana+%26+Luis&before=900&limit=200");
  for (const q of ["days=0", "days=-1", "ids=1;2", "ids=1,,2", "before=x", "limit=1e9", "limit=99999", "q=" + "a".repeat(201), "q=a%00b"]) {
    const r = await admin("admin-orders", { query: "?" + q });
    assert.deepEqual([r.status, r.n], [400, 0], q);
  }
  assert.equal((await admin("admin-reviews", { query: "?limit=50&offset=100&status=pending" })).call.path, "/admin/reviews?limit=50&offset=100&status=pending");
  for (const q of ["status=x", "offset=-1", "limit=0"]) assert.equal((await admin("admin-reviews", { query: "?" + q })).status, 400, q);
});

test("estado de un pedido: «sin avisar» solo al cancelar, y el estado de partida y la confirmación pasan tal cual", async () => {
  const send = async (body) => (await admin("admin-orders/status", { method: "PATCH", body })).call?.body;
  assert.deepEqual(await send({ id: 7, status: "cancelled", notify: false, from: "pending" }), { id: 7, status: "cancelled", notify: false, from: "pending" });
  assert.deepEqual(await send({ id: 7, status: "delivered", notify: false, from: "processing", confirm: true }), { id: 7, status: "delivered", from: "processing", confirm: true });
  assert.ok(!("notify" in await send({ id: 7, status: "cancelled", notify: 0 })));
  for (const id of [undefined, 0, -1, 1.5, "7x", [7], { a: 1 }, 2147483648]) {
    const r = await admin("admin-orders/status", { method: "PATCH", body: { id, status: "delivered" } });
    assert.deepEqual([r.status, r.n], [400, 0], JSON.stringify(id));
  }
});

test("equipos con avisos: se quita uno o «all»; un número imposible no llega a la base", async () => {
  const me = "a1".repeat(32);
  assert.equal((await admin("admin-push/devices")).call.path, "/admin/push/devices");
  assert.equal((await admin("admin-push/devices", { query: `?me=${me}&otro=1` })).call.path, `/admin/push/devices?me=${me}`);
  for (const bad of [me.slice(1), me + "a", me.toUpperCase(), "https://push.example/x"]) assert.deepEqual([(await admin("admin-push/devices", { query: `?me=${encodeURIComponent(bad)}` })).status, calls.length], [400, 0], bad);
  const del = (id) => admin("admin-push/devices/[id]", { method: "DELETE", params: { id } });
  assert.equal((await del("all")).call.path, "/admin/push/devices/all");
  assert.equal((await del("12")).call.path, "/admin/push/devices/12");
  for (const id of ["0", "ALL", "..", "1/2", "9999999999", "all?x"]) assert.deepEqual([(await del(id)).status, calls.length], [400, 0], id);
});

test("lib/api: al leer no manda Content-Type ni claves (el navegador preguntaría antes de cada petición)", async () => {
  const { api } = await import("../src/lib/api.ts");
  await api("/reviews"); await api("/x", { method: "GET" }); await api("/x", { method: "POST", body: "{}" }); await api("/x", { method: "DELETE" });
  assert.deepEqual(calls.map((c) => Object.keys(c.headers)), [[], [], ["Content-Type"], ["Content-Type"]]);
});

test("ningún archivo que llega al navegador puede arrastrar las claves del servidor", () => {
  const root = new URL("../src/", import.meta.url), files = readdirSync(root, { recursive: true }).map((f) => String(f).replace(/\\/g, "/")).filter((f) => /\.tsx?$/.test(f));
  const code = new Map(files.map((f) => [f, readFileSync(new URL(f, root), "utf8")]));
  const find = (from, spec) => {
    const base = spec.startsWith("@/") ? spec.slice(2) : spec.startsWith(".") ? new URL(spec, new URL(from, "http://x/")).pathname.slice(1) : null;
    return base && [base, `${base}.ts`, `${base}.tsx`, `${base}/index.ts`, `${base}/index.tsx`].find((f) => code.has(f));
  };
  const imports = (f) => [...code.get(f).matchAll(/^(?:import|export)\s+(?!type\b)[^;]*?from\s+["']([^"']+)["']|^import\s+["']([^"']+)["']|import\(\s*["']([^"']+)["']/gm)].map((m) => find(f, m[1] ?? m[2] ?? m[3])).filter(Boolean);
  const seen = new Set(), queue = files.filter((f) => /^\s*(\/\/[^\n]*\n|\/\*[^]*?\*\/|\s)*["']use client["']/.test(code.get(f)));
  assert.ok(queue.length > 60);
  for (let f; (f = queue.pop());) if (!seen.has(f)) { seen.add(f); queue.push(...imports(f)); }
  for (const f of ["lib/adminSession.ts", "lib/backend.ts", "lib/totp.ts"]) assert.ok(!seen.has(f), `${f} llegaría al navegador`);
  for (const f of seen) if (f !== "lib/loginGuard.ts") assert.doesNotMatch(code.get(f), /process\.env\.(NEXT_PUBLIC_API_KEY|NEXT_PUBLIC_ADMIN|ADMIN_|INTERNAL_|RESEND|DATABASE)/, f);
  // El navegador cambia NEXT_PUBLIC_* por su valor al compilar: la clave no puede estar en nada de lo suyo.
  assert.doesNotMatch(code.get("lib/loginGuard.ts"), /process\.env/);
});

/* ── Avisos del celular (/sw.js) ── */

test("un aviso solo abre páginas de esta web, también si la dirección viene disfrazada", async () => {
  const sw = readFileSync(new URL("../public/sw.js", import.meta.url), "utf8"), origin = "https://www.kidstoreperu.com";
  const opened = async (url, stored = false, wins = []) => {
    const on = {}, shown = [], out = [];
    const self = { navigator: { userAgent: "Chrome/140" }, location: { origin }, skipWaiting() {}, addEventListener: (n, fn) => { on[n] = fn; },
      clients: { matchAll: async () => wins, openWindow: async (u) => { out.push(new URL(u, origin).href); } }, registration: { showNotification: async (t, o) => { shown.push(o); } } };
    vm.runInNewContext(sw, { self, URL, Date });
    let done;
    on.push({ data: { json: () => ({ title: "x", url }) }, waitUntil: (p) => { done = p; } }); await done;
    on.notificationclick({ notification: { close() {}, data: stored ? { url } : shown[0].data }, waitUntil: (p) => { done = p; } }); await done;
    return out[0];
  };
  for (const bad of ["https://mal.example/", "//mal.example", "/\\mal.example", "/\t/mal.example", "/\n/mal.example", "\t//mal.example", "/.//mal.example", "/games/..//mal.example", "javascript:alert(1)", null, 7, {}])
    for (const stored of [false, true]) assert.equal(await opened(bad, stored), `${origin}/`, JSON.stringify(bad));
  assert.equal(await opened("/admin?chat=7"), `${origin}/admin?chat=7`);
  assert.equal(await opened("/mi-pedido?c=abc"), `${origin}/mi-pedido?c=abc`);
  // Con la sesión caducada y el acceso abierto se abre la dirección del aviso (el acceso vuelve ahí después de entrar).
  assert.equal(await opened("/admin?chat=7", false, [{ url: `${origin}/admin/login`, focus() {}, postMessage() {} }]), `${origin}/admin?chat=7`);
});

/* ── Panel sin sesión, rutas y cabeceras ── */

test("después de entrar se vuelve solo a páginas del panel", () => {
  assert.equal(guardLib.safeNext("/admin?chat=7"), "/admin?chat=7");
  assert.equal(guardLib.safeNext("/admin/x?a=1#b"), "/admin/x?a=1#b");
  for (const x of [null, "", "/", "/administrador", "//mal.example/admin", "https://mal.example/admin", "/admin/login?next=/admin", "/admin/../games", "/admin/..//mal.example", "/\\mal.example", "javascript:alert(1)", "/admin\\..\\..\\x", "/admin?" + "x".repeat(600)])
    assert.equal(guardLib.safeNext(x), "/admin", String(x));
});

test("proxy: el panel sin sesión va al acceso y recuerda a dónde ibas; con sesión, pasa", async () => {
  const { proxy, config } = await import("../src/proxy.ts");
  const { NextRequest } = await import("next/server.js");
  assert.deepEqual(config.matcher, ["/admin", "/admin/:path*"]);
  const go = (path, cookie) => proxy(new NextRequest(`https://www.example.com${path}`, { headers: cookie ? { cookie } : {} }));
  const r = go("/admin?chat=7&_rsc=abc");
  assert.equal(r.status, 307);
  assert.equal(new URL(r.headers.get("location")).pathname + new URL(r.headers.get("location")).search, "/admin/login?next=%2Fadmin%3Fchat%3D7");
  assert.equal(go("/admin/login").headers.get("location"), null);
  const cookie = jar(await login(req(good)));
  const ok = go("/admin", cookie);
  assert.equal(ok.headers.get("location"), null);
  assert.match(ok.headers.get("cache-control"), /no-store/);
});

test("todas las rutas del panel comprueban la sesión lo primero", () => {
  const dir = new URL("../src/app/api/", import.meta.url);
  const files = readdirSync(dir, { recursive: true }).map(String).map((f) => f.replace(/\\/g, "/")).filter((f) => /^admin-.*route\.ts$/.test(f) && !/^admin-log(in|out)\//.test(f));
  assert.ok(files.length >= 28, String(files.length));
  for (const f of files) {
    const code = readFileSync(new URL(f, dir), "utf8");
    const handlers = [...code.matchAll(/export async function (GET|POST|PUT|PATCH|DELETE)\([^]*?\) \{\n([^]*?)\n\}/g)];
    assert.ok(handlers.length > 0, f);
    assert.equal(handlers.length, (code.match(/export (async function|const) (GET|POST|PUT|PATCH|DELETE)\b/g) ?? []).length, f);
    for (const [, method, body] of handlers) assert.match(body, /^\s*const unauth = assertAdmin\(request\);\n\s*if \(unauth\) return unauth;/, `${f} ${method}`);
    assert.doesNotMatch(code, /request\.(json|text|arrayBuffer|formData)\(/, `${f}: el cuerpo se lee con readJson (tiene tope)`);
    if (f.includes("[")) assert.match(code, /badRequest\(\)/, `${f}: valida los parámetros`);
  }
});

test("nadie llena la memoria enviando archivos enormes a /admin, y nada del panel se guarda en el camino", async () => {
  const config = (await import("../next.config.ts")).default;
  assert.equal(config.experimental.proxyClientMaxBodySize, "16kb", "sin esto Next guarda 10 MB por petición");
  assert.ok((await config.headers()).some((r) => r.source === "/api/:panel(admin-.*)" && r.headers.some((h) => h.key === "Cache-Control" && h.value === "no-store")));
});

test("la política de seguridad cierra lo que no se usa", async () => {
  const rules = await (await import("../next.config.ts")).default.headers();
  const csp = rules[0].headers.find((h) => h.key === "Content-Security-Policy").value;
  for (const part of ["default-src 'self'", "object-src 'none'", "frame-ancestors 'none'", "form-action 'self'", "base-uri 'self'", "connect-src 'self' http://back.test", "report-uri /api/csp-report"]) assert.ok(csp.includes(part), part);
  assert.ok(!/[ ;]\*[ ;]|https:[ ;]/.test(csp), "nada de «cualquier sitio»");
});
