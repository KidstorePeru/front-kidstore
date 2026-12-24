// Respaldos en el panel: qué dice cada estado, el código de recuperación (pide la contraseña) y la descarga. Sin red: fetch está
// simulado. El servidor y la restauración se prueban en back-kidstore-main (npm run test:respaldo).
import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { register } from "node:module";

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
const PASS = "clave-inventada-1", EMAIL = "prueba@example.com", CODE = "AAAA-BBBB";
Object.assign(process.env, { ADMIN_EMAIL: EMAIL, ADMIN_PASSWORD: PASS, ADMIN_AUTH_SECRET: "s".repeat(40), ADMIN_SESSION_TOKEN: "t", NEXT_PUBLIC_API_URL: "http://back.test", NEXT_PUBLIC_API_KEY: "k" });
console.warn = console.error = () => {};

const { backupInfo, sizeText, stepText } = await import("../src/lib/backupInfo.ts");
const { auditText } = await import("../src/lib/auditText.ts");
const session = await import("../src/lib/adminSession.ts");
const { NextResponse } = await import("next/server.js");
const base = await import("../src/app/api/admin-backups/route.ts");
const file = (await import("../src/app/api/admin-backups/[id]/file/route.ts")).GET;
const key = (await import("../src/app/api/admin-backups/key/route.ts")).POST;
const login = (await import("../src/app/api/admin-login/route.ts")).POST;

let calls = [], answer;
globalThis.fetch = async (url, init) => { calls.push({ path: String(url).replace("http://back.test", ""), method: init?.method ?? "GET", admin: init?.headers?.["x-admin-key"], body: init?.body && JSON.parse(init.body) }); return answer(); };
const json = (data, status = 200) => () => new Response(JSON.stringify(data), { status, headers: { "content-type": "application/json" } });
beforeEach(() => { calls = []; answer = json({ success: true, code: CODE }); delete globalThis.__ksLoginGuard; delete globalThis.__ksBlockedAlertAt; delete globalThis.__ksInsideAlertAt; });

const jar = (() => {
  const res = NextResponse.json({}), { value, maxAge } = session.createAdminSession(EMAIL);
  session.setAdminCookie(res, session.ADMIN_COOKIE, value, maxAge); session.setDeviceCookie(res, null, false);
  return res.headers.getSetCookie().map((c) => c.split(";")[0]).join("; ");
})();
const ask = (path, { method = "GET", body, cookie = jar, site = "same-origin" } = {}) => new Request(`https://www.example.com/api/${path}`, {
  method, headers: { "sec-fetch-site": site, "x-forwarded-for": "203.0.113.9", ...(cookie ? { cookie } : {}), ...(body ? { "content-type": "application/json" } : {}) }, ...(body ? { body: JSON.stringify(body) } : {}),
});
const params = (id) => ({ params: Promise.resolve({ id }) });

/* ── Qué se le dice al dueño ── */

const NOW = Date.parse("2026-12-24T15:00:00Z"); // 10:00 a. m. en Lima
const b = (hoursAgo, over = {}) => ({ id: 1, day: "", at: new Date(NOW - hoursAgo * 3_600_000).toISOString(), auto: true, status: "ok", size: 1, orders: 734, users: 152, error: null, ...over });
const OK = { ready: true, storage: true, key: "ok" };
const say = (backups, over = {}) => backupInfo({ config: OK, backups, last: backups.find((x) => x.status === "ok") ?? null, running: null, next: null, newCode: false, ...over }, NOW);
const plain = (s) => s.replace(/\u00a0/g, " ");

test("al día en verde, con la hora de Lima y lo que trae dentro", () => {
  const r = say([b(5 + 58 / 60)]);
  assert.deepEqual([r.tone, plain(r.title), r.text], ["ok", "Último respaldo: hoy, 4:02 a. m.", "734 pedidos y 152 clientes · comprobado"]);
  assert.equal(say([b(1, { orders: 1, users: 1 })]).text, "1 pedido y 1 cliente · comprobado");
  assert.equal(say([b(1, { orders: null })]).text, "Comprobado");
  assert.equal(say([b(35.9)]).tone, "ok");
});
test("ámbar si pasaron más de 36 h o aún no hay ninguno", () => {
  assert.equal(say([b(36.1)]).tone, "warn");
  assert.match(say([b(36.1)]).text, /Pasaron más de 36 horas/);
  assert.match(say([b(72)]).text, /Pasaron 3 días/);
  assert.deepEqual([say([]).tone, say([]).title], ["warn", "Todavía no hay ningún respaldo"]);
  const first = b(0, { status: "running" });
  assert.equal(say([first], { running: { id: 1, at: first.at, step: "read" } }).tone, "info");
});
test("rojo si falló el último intento o falta configurar, con el motivo y sin olvidar el último bueno", () => {
  const r = say([b(1, { status: "failed", error: "Cloudflare R2 no respondió bien (error 503)." }), b(29)]);
  assert.deepEqual([r.tone, r.pill], ["danger", "Falló"]);
  assert.match(plain(r.text), /error 503\)\. El último bueno es de ayer, 5:00 a\. m\.$/);
  assert.match(say([b(1, { status: "failed" })]).text, /Todavía no hay ninguno bueno/);
  // Mientras se hace otro, el fallo de antes no se esconde; y si ya hay uno bueno después, no se menciona.
  assert.equal(say([b(0, { status: "running" }), b(1, { status: "failed" }), b(29)], { running: { id: 9, at: "", step: null } }).tone, "danger");
  assert.equal(say([b(1), b(2, { status: "failed" })]).tone, "ok");
  const off = say([b(29)], { config: { ready: false, storage: true, key: "missing" } });
  assert.equal(off.tone, "danger");
  assert.match(plain(off.text), /no se está guardando ninguna copia\. El último bueno es de ayer/);
});
test("tras un fallo solo se promete lo que va a pasar: otro intento hoy, o ninguno hasta mañana", () => {
  const bad = b(0.1, { status: "failed", error: "No se pudo guardar." }), text = (backups, next, over) => plain(say(backups, { next, ...over }).text);
  const TOMORROW = "2026-12-25T09:00:00.000Z";
  assert.match(text([bad, b(29)], new Date(NOW + 22 * 60_000).toISOString()), /Se vuelve a intentar solo en unos 30 minutos\.$/);
  assert.match(text([bad, b(29)], new Date(NOW - 60_000).toISOString()), /en unos 10 minutos\.$/);
  assert.equal(text([bad, b(1.6)], TOMORROW), "No se pudo guardar. El último bueno es de hoy, 8:24 a. m. El próximo se hace solo mañana, desde las 4:00 a. m.");
  assert.match(text([bad, b(29)], TOMORROW), /Hoy ya no se intenta más: sigue solo mañana, desde las 4:00 a\. m\., o hazlo tú ahora\.$/);
  assert.match(text([bad, b(29)], TOMORROW, { running: { id: 9, at: "", step: null } }), /Ahora mismo se está haciendo otro\.$/);
  // De madrugada, antes de las 4:00: toca hoy.
  const night = Date.parse("2026-12-24T06:00:00Z");
  assert.match(plain(backupInfo({ config: OK, backups: [bad], last: null, running: null, newCode: false, next: "2026-12-24T09:00:00.000Z" }, night).text), /solo hoy, desde las 4:00 a\. m\.$/);
});
test("tamaños, pasos y registro de movimientos en palabras", () => {
  assert.deepEqual([sizeText(300), sizeText(25_600), sizeText(1_572_864), sizeText(null)], ["1 KB", "25 KB", "1.5 MB", ""]);
  assert.deepEqual(["read", "save", "check", null].map(stepText).filter((t) => !t.endsWith("…")), []);
  assert.equal(auditText({ action: "backup.run", detail: { id: 3 } }).text, "Se pidió un respaldo a mano", "se anota al empezar: puede fallar");
  const inside = auditText({ action: "admin_login", detail: { kind: "blocked", inside: true, ip: "1.2.3.4", device: "Chrome en Windows" } });
  assert.deepEqual([inside.kind, inside.note], ["alert", "Si no fuiste tú, cámbiala ya en Railway. Chrome en Windows · IP 1.2.3.4"]);
  assert.match(inside.text, /dentro del panel/);
  assert.equal(auditText({ action: "backup.download", detail: { id: 3, day: "2026-12-24" } }).text, "Se descargó el respaldo del 24/12/2026");
  assert.equal(auditText({ action: "backup.key", detail: {} }).kind, "access");
  assert.match(auditText({ action: "backup.alert", detail: { days: 2 } }).text, /llevaba 2 días sin respaldo/);
});

/* ── Rutas ── */

test("sin sesión, o desde otra web, no se llega al servidor", async () => {
  for (const [over, status] of [[{ cookie: null }, 401], [{ site: "cross-site" }, 403]]) {
    assert.equal((await base.GET(ask("admin-backups", over))).status, status);
    assert.equal((await base.POST(ask("admin-backups", { method: "POST", ...over }))).status, status);
    assert.equal((await file(ask("admin-backups/1/file", over), params("1"))).status, status);
    assert.equal((await key(ask("admin-backups/key", { method: "POST", body: { password: PASS }, ...over }))).status, status);
  }
  assert.equal(calls.length, 0);
});

test("el código de recuperación pide la contraseña otra vez, y sus fallos cuentan con los de la entrada", async () => {
  const say = async (body) => { const r = await key(ask("admin-backups/key", { method: "POST", body })); return [r.status, await r.json()]; };
  assert.deepEqual(await say({ password: PASS }), [200, { success: true, code: CODE }]);
  assert.deepEqual(calls.map((c) => [c.method, c.path, c.admin]), [["GET", "/admin/backups/key", "t"]]);
  assert.equal((await say({}))[0], 400);
  assert.equal((await say({ password: [PASS] }))[0], 400);
  calls = [];
  const all = await Promise.all(Array.from({ length: 30 }, () => say({ password: "no" })));
  assert.deepEqual([403, 429].map((s) => all.filter(([x]) => x === s).length), [5, 25]);
  assert.ok(all.every(([, r]) => !("code" in r) || r.code !== CODE));
  assert.equal(calls.length, 1, "no se pidió el código; solo se avisó al dueño, una vez");
  assert.deepEqual([calls[0].path, calls[0].body.kind, calls[0].body.inside], ["/admin/login-alert", "blocked", true], "quien falla aquí ya está dentro: no es el aviso de «nadie entró»");
  assert.equal((await say({ password: PASS }))[0], 429, "agotados los intentos, ni con la buena");
  const enter = await login(new Request("https://www.example.com/api/admin-login", { method: "POST", headers: { "content-type": "application/json", "sec-fetch-site": "same-origin", cookie: jar }, body: JSON.stringify({ email: EMAIL, password: PASS }) }));
  assert.equal(enter.status, 429, "es la misma cuenta que la de la entrada");
});

test("un bloqueo reciente en la entrada no tapa el aviso de quien ya está dentro", async () => {
  globalThis.__ksBlockedAlertAt = Date.now();
  await Promise.all(Array.from({ length: 5 }, () => key(ask("admin-backups/key", { method: "POST", body: { password: "no" } }))));
  assert.deepEqual(calls.map((c) => c.body.inside), [true]);
});

test("acertar no gasta intentos", async () => {
  for (let i = 0; i < 12; i++) assert.equal((await key(ask("admin-backups/key", { method: "POST", body: { password: PASS } }))).status, 200);
});

test("la descarga pasa por partes, cifrada y con su nombre", async () => {
  let sent = 0;
  answer = () => new Response(new ReadableStream({ pull(c) { if (sent >= 400) c.close(); else { sent++; c.enqueue(new Uint8Array(65_536)); } } }),
    { headers: { "content-type": "application/octet-stream", "content-disposition": 'attachment; filename="kidstore-db-2026-12-24-0402.ksb"' } });
  const r = await file(ask("admin-backups/7/file"), params("7"));
  assert.equal(calls[0].path, "/admin/backups/7/file");
  assert.deepEqual([r.status, r.headers.get("content-disposition"), r.headers.get("x-content-type-options")], [200, 'attachment; filename="kidstore-db-2026-12-24-0402.ksb"', "nosniff"]);
  await new Promise((r) => setTimeout(r, 30));
  assert.ok(sent < 20, `no se junta en memoria (${sent} partes)`);
  let n = 0; for await (const p of r.body) n += p.length;
  assert.equal(n, 400 * 65_536);
});

test("si no llega un archivo no se descarga nada: se vuelve a Seguridad con el aviso", async () => {
  const html = () => new Response("<h1>error</h1>", { headers: { "content-type": "text/html", "content-disposition": 'attachment; filename="x.ksb"' } });
  for (const bad of [json({ success: false, code: "GONE" }, 410), json({ success: true }), html, () => { throw new Error("sin red"); }, () => new Response("x", { headers: { "content-type": "application/octet-stream", "content-disposition": 'attachment; filename="..\\\\x"' } })]) {
    answer = bad;
    const r = await file(ask("admin-backups/7/file"), params("7"));
    assert.deepEqual([r.status, r.headers.get("location"), r.headers.get("content-disposition")], [303, "/admin?tab=seguridad&descarga=no", null]);
  }
  calls = [];
  for (const id of ["0", "x", "1/../key", "99999999999"]) assert.equal((await file(ask("admin-backups/x/file"), params(id))).status, 400);
  assert.equal(calls.length, 0);
});
