// Monedas de TikTok en el panel: de quién es el turno, qué se le manda al servidor y qué no debe salir nunca de aquí.
// Todo con datos inventados y sin red. Ejecutar: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { loadPage } from "./paginas.mjs";

Object.assign(process.env, { ADMIN_EMAIL: "prueba@example.com", ADMIN_PASSWORD: "clave-inventada-1", ADMIN_AUTH_SECRET: "s".repeat(40), ADMIN_SESSION_TOKEN: "t", NEXT_PUBLIC_API_URL: "http://back.test" });
delete process.env.ADMIN_TOTP_SECRET;

const T = await loadPage("components/admin/chat/tiktok.ts");
const { waitingList } = await loadPage("components/admin/panel/waiting.ts");
const { nextPending } = await loadPage("components/admin/chat/next.ts");
const { toOrder } = await loadPage("components/admin/panel/api.ts");
const { quickReplies } = await loadPage("components/admin/quickReplies.ts");
const F = await loadPage("components/admin/orderFields.ts");
const { chatDoubts, oddHosts, textDoubts } = await loadPage("components/admin/chat/claims.ts");
const { catalogPrice, orderWarnings, paymentWarnings } = await loadPage("components/admin/priceCheck.ts");
const { orderNotes } = await loadPage("components/admin/chat/notes.tsx");
const { auditText } = await loadPage("lib/auditText.ts");
const { plainChat } = await loadPage("lib/chatFormat.ts");
const { MONEDAS } = await loadPage("data/tiktok.ts");
const { TIKTOK_TERMS } = await loadPage("lib/tiktok.ts");

const NOW = Date.parse("2026-12-29T18:00:00Z"), ago = (min) => new Date(NOW - min * 60_000).toISOString();
const coins = (user = "ana_perez", n = 2) => ({ itemId: 1, slug: MONEDAS[n].slug, name: MONEDAS[n].name, price: MONEDAS[n].price, quantity: 1, details: { gameName: user, terms: TIKTOK_TERMS } });
const order = (more = {}) => ({
  dbId: "7", id: "8001", customerName: "Ana Pérez", email: "ana@example.com", status: "procesando", createdAt: ago(60), chatLastAt: ago(2), total: 45.9, currency: "PEN", paymentMethod: "yape",
  hasProof: true, chatUnread: 0, chatProblem: false, newProof: false, proofSeenIn: [], formData: { gameName: "ana_perez" }, items: [coins()], tiktokStep: "start", ...more,
});
const URL_QR = "https://www.tiktok.com/t/ZTinventado9/";

/* ── De quién es el turno ── */

test("listo y «ya aprobó» van antes que quien lleva más tiempo; lo que le toca al cliente no es una tarea", () => {
  const list = ["start", "again", "waiting", "qr", "expired", "approved", "open", "late"].map((s) => order({ dbId: s, id: s, tiktokStep: s }));
  const old = order({ dbId: "viejo", status: "verificar", tiktokStep: null, createdAt: ago(300), chatLastAt: ago(300) }), bad = order({ dbId: "mal", tiktokStep: "waiting", chatProblem: true });
  const out = waitingList([...list, old, bad], NOW);
  assert.deepEqual(out.map((w) => [w.order.dbId, w.reason]), [["mal", "problema"], ["waiting", "qr"], ["approved", "aprobo"], ["viejo", "verificar"], ["open", "entregar"], ["late", "tarde"]]);
  assert.equal(out[1].since, Date.parse(ago(2)), "espera desde que tocó «Estoy listo», no desde que compró");
  assert.match(nextPending([list[2]], NOW).why, /QR/);
  assert.equal(nextPending([list[0]], NOW), null);
  assert.match(nextPending([list[7]], NOW).why, /pasó el tiempo/, "su «Estoy listo» venció: sigue siendo tarea nuestra");
});

test("el código recién escrito va primero; ya borrado (5 minutos) no le quita el sitio a quien espera el QR", () => {
  const first = (min) => waitingList([order({ dbId: "b", tiktokStep: "waiting", chatLastAt: ago(12) }), order({ dbId: "a", tiktokStep: "code_sent", chatLastAt: ago(min) })], NOW).map((w) => [w.order.dbId, w.reason]);
  assert.deepEqual(first(4), [["a", "clave"], ["b", "qr"]]);
  assert.deepEqual(first(6), [["b", "qr"], ["a", "clave"]]);
});

test("si pasa un día sin que el cliente toque nada, el pedido vuelve a salir en Inicio", () => {
  const quiet = (min) => waitingList([order({ createdAt: ago(min + 9), chatLastAt: ago(min) })], NOW).map((w) => w.reason);
  assert.deepEqual(quiet(60 * 23), []);
  assert.deepEqual(quiet(60 * 25), ["entregar"]);
});

test("un aviso por cada vez que nos toca, y ninguno si no cambió", () => {
  assert.match(T.tiktokNews("waiting", "start"), /está listo/);
  assert.match(T.tiktokNews("approved", "qr"), /ya aprobó/);
  for (const [now, before] of [["waiting", "waiting"], ["qr", "waiting"], ["start", null], [null, "open"], ["open", "approved"]]) assert.equal(T.tiktokNews(now, before), null, `${before} → ${now}`);
});

test("el paso que llega de la lista solo se acepta si se conoce", () => {
  const row = { id: 7, orderId: 8001, status: "processing", createdAt: ago(9), items: [] };
  for (const s of ["waiting", "late"]) assert.equal(toOrder({ ...row, tiktokStep: s }).tiktokStep, s);
  for (const v of [undefined, null, "", "otro", 3]) assert.equal(toOrder({ ...row, tiktokStep: v }).tiktokStep, null);
});

/* ── El reloj ── */

test("el QR y el «Estoy listo» se vencen en pantalla aunque el servidor todavía no conteste", () => {
  const qr = T.tiktokLive({ step: "qr", id: 5, left: 100, user: "ana" }, NOW);
  assert.equal(T.stepNow(qr, NOW + 99_000), "qr"); assert.equal(T.stepNow(qr, NOW + 100_000), "expired");
  assert.equal(T.leftNow(qr, NOW + 40_500), 60); assert.equal(T.leftNow(qr, NOW - 999_000), 100, "con el reloj de este equipo atrasado, nunca más de lo que dura");
  const ready = T.tiktokLive({ step: "waiting", id: 4, left: 900, user: "ana" }, NOW);
  assert.equal(T.stepNow(ready, NOW + 900_000), "late", "no es lo mismo que no haberlo tocado nunca");
  assert.equal(T.tiktokLive({ step: "start", id: 4, user: "ana" }).step, "late"); assert.equal(T.tiktokLive({ step: "start", id: 0, user: "ana" }).step, "start");
  assert.equal(T.stepNow(T.tiktokLive({ step: "open", id: 6, user: "ana" }, NOW), NOW + 9e9), "open");
  assert.equal(T.tiktokLive(null), null); assert.equal(T.tiktokLive({ step: "raro", id: 1, user: null }), null);
  assert.equal(T.clock(65), "1:05");
  assert.deepEqual(["start", "late", "again", "waiting", "qr", "expired", "approved", "open", null].filter(T.canSendQr), ["waiting", "qr", "expired"]);
});

test("cada fallo dice qué hacer, y «Reintentar» solo sale si el mismo QR todavía puede servir", () => {
  const e = (r) => T.tiktokError(r, "qr");
  assert.match(e({ status: 409, code: "NOT_READY" }).text, /«Estoy listo»/); assert.ok(!e({ status: 409, code: "NOT_READY" }).retry);
  assert.match(e({ status: 409, code: "QR_BUSY", error: "Hay un QR en curso en el pedido #8123." }).text, /#8123/); assert.ok(e({ status: 409, code: "QR_BUSY" }).retry);
  assert.match(e({ status: 409, code: "STEP_CHANGED" }).text, /cambiar de paso/);
  assert.match(e({ status: 409, code: "TOTP_NEEDED" }).text, /6 cifras en Seguridad\.$/);
  assert.match(e({ status: 0 }).text, /Sin conexión/); assert.ok(e({ status: 0 }).retry);
  assert.match(e({ status: 0, late: true }).text, /no sabemos/); assert.ok(!e({ status: 0, late: true }).retry, "pudo llegarle: primero se mira");
  assert.match(T.tiktokError({ status: 500 }, "open").text, /guardar/);
});

/* ── La barra y las ventanas ── */

test("la barra tiene un botón principal en los pasos que nos tocan y ninguno mientras le toca al cliente", async () => {
  const require = createRequire(import.meta.url), { createElement: h } = require("react"), { renderToStaticMarkup } = require("react-dom/server");
  const { TiktokBar } = await loadPage("components/admin/chat/TiktokBar.tsx");
  const desk = { busy: "", error: null, arrived: false }, html = (step, more = {}, props = {}) => renderToStaticMarkup(h(TiktokBar, { t: { step, id: 5, user: "ana.live", ...more }, online: true, desk, busy: false, onQr() {}, onOther() {}, onWrite() {}, onDeliver() {}, ...props }));
  const buttons = (s) => [...s.matchAll(/<button[^>]*class="([^"]*)"[^>]*>([^]*?)<\/button>/g)].map(([, c, t]) => [t.replace(/<[^>]*>/g, "").trim(), /btn-(primary|success)/.test(c)]);
  const plain = (s) => s.replace(/<[^>]*>/g, ""), whose = [["Se abrió otra cuenta", false], ["Sí, es @ana.live", true]], entered = [whose[0], ["Entró: es @ana.live", true]], where = [["Su celular", false], ["Su correo", false]];
  assert.deepEqual(buttons(html("start", { id: 0 })), []); assert.deepEqual(buttons(html("again")), []);
  assert.match(html("start", { id: 0 }), /Esperando a que toque «Estoy listo»/); 
  assert.deepEqual(buttons(html("late")), [["Escribirle", true]]); assert.match(html("late"), /Se le pasó el tiempo[^]*más de 15 minutos/);
  // Ya se le escribió después de vencer: le toca a él. Lo que se le dijo antes, un automático o lo suyo no cuentan.
  assert.deepEqual(buttons(html("late", {}, { wrote: true })), []); assert.match(html("late", {}, { wrote: true }), /Esperando a que toque «Estoy listo»/);
  const at = (min) => new Date(Date.UTC(2026, 11, 29, 15, min)).toISOString(), ready = { id: 5, from: "customer", kind: "status", status: "tt_ready", at: at(0) };
  const said = (min, more = {}) => T.wroteAfter([ready, { id: 6, from: "admin", kind: "text", at: at(min), ...more }], 5);
  assert.deepEqual([said(16), said(16, { kind: "image" }), said(14), said(16, { auto: "x" }), said(16, { from: "customer" }), T.wroteAfter([], 5)], [true, true, false, false, false, false]);
  assert.match(plain(html("again", { why: "account" })), /Se abrió otra cuenta: ya le dijimos en su página que se cambie a @ana\.live/); assert.doesNotMatch(html("again"), /otra cuenta/);
  assert.deepEqual(buttons(html("waiting", { until: Date.now() + 60_000 })), [["Enviar QR", true]]);
  assert.match(html("waiting", { until: Date.now() + 60_000 }, { online: false }), /no está en la página/);
  assert.deepEqual(buttons(html("qr", { until: Date.now() + 60_000 })), [...whose, ...where]);
  assert.match(html("qr", { until: Date.now() - 1 }), /El QR se venció/); assert.deepEqual(buttons(html("expired")), [["Mandar otro QR", false], ...whose, ...where]);
  assert.deepEqual(buttons(html("expired", {}, { late: true })), [...whose, ...where]); assert.match(html("expired", {}, { late: true }), /ya pasaron 15 minutos/); // el servidor ya no lo acepta
  assert.deepEqual(buttons(html("approved")), [["No se abrió nada: pedirle otro QR", false], ...whose, ...where]);
  assert.deepEqual(buttons(html("open")), [["Marcar entregado", true], ...where]);
  // El código: un toque para decir a dónde lo mandó TikTok. Al llegar se pide aparte y no viene con el resto.
  const soon = { until: Date.now() + 60_000 };
  assert.match(plain(html("qr", soon)), /¿Tu ventana de TikTok pide un código\? Mira a dónde lo mandó:/); assert.doesNotMatch(html("waiting", soon), /Su correo/);
  assert.deepEqual(buttons(html("waiting", soon, { sent: true })), [["Enviar QR", true], ...where]); // tocó «Pedir otro» con tu ventana pidiendo el código
  assert.deepEqual(buttons(html("code", { ...soon, via: "phone" })), [...entered.map(([t]) => [t, false]), ["Su correo", false]]); assert.match(plain(html("code", { ...soon, via: "email" })), /Esperando su código[^]*TikTok se lo mandó a su correo\./);
  assert.deepEqual(buttons(html("code_sent", { ...soon, via: "phone" })), [["No sirvió: pedirle otro código", false], ...entered]); assert.match(html("code_sent", soon), /Cargando el código/);
  assert.deepEqual(buttons(html("code_sent", { until: Date.now() - 1 })).map(([t]) => t), ["Pedirle otro código", ...entered.map(([t]) => t)]); assert.match(html("code_sent", { until: Date.now() - 1 }), /El código ya se borró/);
  assert.deepEqual(buttons(html("code_sent", { ...soon, inside: true })), [["No sirvió: pedirle otro código", false], ["Funcionó: sigo recargando", true]]);
  assert.match(html("code", { until: Date.now() - 1 }), /No escribió el código a tiempo/); assert.deepEqual(buttons(html("again", { why: "code" })), [["Escribirle", false]]);
  for (const s of [html("code", { until: Date.now() - 1, inside: true }), html("open", { why: "code" })]) assert.match(s, /Carga sus monedas[^]*No escribió el código a tiempo\. Si TikTok lo sigue pidiendo/);
  assert.doesNotMatch(html("open"), /a tiempo/);
  assert.deepEqual(["waiting", "qr", "expired", "approved", "code", "code_sent", "open", "start"].filter((s) => T.canSendQr(s)), ["waiting", "qr", "expired"]);
  assert.deepEqual([T.insideTiktok({ status: "procesando", tiktokStep: "code", tiktokInside: true }), T.insideTiktok({ status: "procesando", tiktokStep: "open" }), T.insideTiktok({ status: "procesando", tiktokStep: "code" }), T.insideTiktok({ status: "entregado", tiktokStep: "open", tiktokInside: true })], [true, true, false, false]);
  assert.match(plain(html("open")), /@ana\.live.*1\) captura el @ y el saldo.*2\) quita tu tarjeta, 3\) cierra la sesión, 4\) márcalo entregado/);
  assert.match(T.TIKTOK_TAG.open.title, /captura el @ y el saldo, quita tu tarjeta, cierra la sesión/, "el mismo orden en la etiqueta");
  assert.match(html("waiting", {}, { desk: { ...desk, error: { text: "Sin conexión" } } }), /role="alert"[^]*Sin conexión/);
});

test("Entregar pide las tres casillas y Confirmar, haber visto el dinero; los demás juegos siguen igual", async () => {
  const require = createRequire(import.meta.url), { createElement: h } = require("react"), { renderToStaticMarkup } = require("react-dom/server");
  const S = await loadPage("components/admin/chat/Sheets.tsx"), shots = { shots: [], error: "", add() {}, remove() {}, reset() {}, setError() {} };
  globalThis.document ??= { activeElement: null };
  const base = { busy: false, error: "", onClose() {}, onStatus() {}, warnings: [], what: [], shots, wide: true, dragging: false, auto: "", autoOk: false, linkSent: false, isLink: false, byCode: false, clubWarning: null, codes: [] };
  const boxes = (C, o, more = {}) => { const s = renderToStaticMarkup(h(C, { ...base, order: o, ...more })); return { s, n: (s.match(/type="checkbox"/g) ?? []).length, off: /<button[^>]*disabled=""[^>]*class="btn btn-(success|danger)"/.test(s) }; };
  const other = order({ items: [{ itemId: 1, slug: "ff-572-diamantes", name: "572 Diamantes", price: 15.5, quantity: 1 }], tiktokStep: null });

  const give = boxes(S.DeliverSheet, order());
  assert.equal(give.n, 3); assert.ok(give.off); assert.ok(give.s.includes("Antes de entregar, confirma"));
  assert.ok(give.s.indexOf("Subir capturas de la entrega") < give.s.indexOf("Quité mi tarjeta"), "primero la captura: con la sesión cerrada ya no se puede tomar");
  for (const t of [/es <span[^>]*>@ana_perez</, /Quité mi tarjeta de esa cuenta/, /Cerré la sesión de TikTok/, /su saldo de monedas/]) assert.match(give.s, t);
  assert.equal(boxes(S.DeliverSheet, other).n, 0); assert.ok(!boxes(S.DeliverSheet, other).off);

  const pay = boxes(S.ConfirmSheet, order({ status: "verificar" }));
  assert.equal(pay.n, 1); assert.ok(pay.off); assert.ok(pay.s.includes(T.SAW_MONEY));
  assert.equal(boxes(S.ConfirmSheet, other).n, 0);

  assert.match(boxes(S.RefundSheet, order()).s, /TikTok no permitió la recarga/); assert.match(boxes(S.RefundSheet, order()).s, /cierra la sesión/);
  assert.doesNotMatch(boxes(S.RefundSheet, other).s, /TikTok/);
  assert.match(boxes(S.RejectSheet, order()).s, /cierra la sesión/); assert.doesNotMatch(boxes(S.RejectSheet, order({ status: "verificar" })).s, /cierra la sesión/);
  for (const C of [S.RefundSheet, S.RejectSheet]) {
    assert.equal(boxes(C, order()).n, 0);
    const cut = boxes(C, order({ tiktokStep: "open" }), { entered: true }); assert.equal(cut.n, 1); assert.ok(cut.off); assert.ok(cut.s.includes(T.CLOSED_TIKTOK), "ya se entró: hay que confirmarlo");
  }

  const desk = { busy: "", error: null, arrived: false }, sheet = (t, d = {}) => renderToStaticMarkup(h(S.QrSheet, { order: order(), t, online: true, desk: { ...desk, ...d }, dragging: false, onClose() {}, onTake() {}, onRetry() {} }));
  const ready = { step: "waiting", id: 4, until: Date.now() + 60_000, user: "ana_perez" };
  assert.match(sheet(ready), /tiktok\.com\/login\/qrcode[^]*Ctrl \+ V/); assert.match(sheet(ready), /no se sube/);
  assert.match(sheet(ready, { error: { text: "Enciéndelo.", code: "TOTP_NEEDED" } }), /href="\/admin\?tab=seguridad"/);
  assert.doesNotMatch(sheet(ready, { error: { text: "Ese no es." } }), /Reintentar/); assert.match(sheet(ready, { error: { text: "Sin conexión.", retry: true } }), /Reintentar/);
  assert.match(sheet({ step: "approved", id: 9, user: "ana_perez" }), /no hace falta un QR/);
  assert.doesNotMatch(sheet(ready), /el anterior deja de servir/); assert.match(sheet({ ...ready, step: "qr" }), /Ya tiene un QR en pantalla: si mandas otro, el anterior deja de servir/);
});

/** Mueve un hook de verdad sin navegador: guarda su estado y lo repite hasta que se queda quieto. */
function runHook(hook) {
  const inner = createRequire(import.meta.url)("react").__CLIENT_INTERNALS_DO_NOT_USE_OR_WARN_USERS_THEY_CANNOT_UPGRADE, slots = [];
  let dirty = false;
  return (...args) => {
    for (;;) {
      let i = 0, out;
      const before = inner.H, later = [], slot = (make) => (slots[i++] ??= make());
      dirty = false;
      inner.H = {
        useState: (v) => { const s = slot(() => ({ v: typeof v === "function" ? v() : v })); return [s.v, (n) => { if (!Object.is(n, s.v)) { s.v = n; dirty = true; } }]; },
        useRef: (v) => slot(() => ({ current: v })), useEffect: (f) => later.push(f),
      };
      try { out = hook(...args); } finally { inner.H = before; }
      later.forEach((f) => f());
      if (!dirty) return out;
    }
  };
}

test("si el paso cambió al mandar el QR, solo se reenvía solo a quien lo está esperando; y el aviso de que no salió no se pierde", async () => {
  const { useTiktok } = await loadPage("components/admin/chat/useTiktok.ts"), real = globalThis.fetch;
  const at = (step, id) => T.tiktokLive({ step, id, user: "ana", ...(step === "waiting" ? { left: 600 } : step === "qr" ? { left: 60 } : {}) }), changed = (step, id) => ({ status: 409, body: { success: false, code: "STEP_CHANGED", tiktok: { step, id, user: "ana", left: 50 } } });
  const done = { status: 200, body: { success: true, tiktok: { step: "qr", id: 50, user: "ana", left: 100 } } };
  async function send(answers, from = at("waiting", 41)) {
    const sent = [], desk = runHook(useTiktok);
    let t = from;
    globalThis.fetch = async (_, init) => { sent.push(JSON.parse(init.body)); const a = answers.shift(); if (!a) throw new TypeError("sin red"); return Response.json(a.body, { status: a.status }); };
    const render = (to) => { t = to ?? t; return desk("7", t, (x) => { t = x; }); };
    const ok = await render().send({ url: URL_QR, look: "3L6" });
    return { ok, sent, render };
  }
  try {
    const again = await send([changed("waiting", 42), done]);
    assert.deepEqual([again.ok, again.sent.map((b) => b.id)], [true, [41, 42]], "pidió otro justo entonces: el mismo sirve"); assert.ok(again.sent.every((b) => b.url === URL_QR && b.look === "3L6")); assert.equal(again.render().error, null);

    // Otra persona del equipo le acaba de mandar uno: reenviar este lo borraría.
    for (const step of ["qr", "expired", "approved"]) {
      const r = await send([changed(step, 43), done]);
      assert.deepEqual([r.ok, r.sent.length], [false, 1], step); assert.ok(r.render().error.retry);
      assert.equal(await r.render().retry(), true); assert.deepEqual([r.sent[1].url, r.sent[1].look], [URL_QR, "3L6"]); assert.equal(r.sent[1].id, 43, "reintentarlo es decisión suya, ya con el paso nuevo");
    }

    const off = await send([]); // sin red
    assert.match(off.render().error.text, /el QR no salió/);
    assert.match(off.render(at("waiting", 44)).error?.text ?? "", /el QR no salió/, "llegó otro paso y el QR sigue sin salir");
    assert.equal(off.render().arrived, false);
    off.render(at("qr", 45)); assert.equal(off.render().error, null, "sí le había llegado: el aviso se va");

    const move = await send([changed("again", 46)]); // un aviso de otra acción sí se va con su paso
    await move.render().move("open"); assert.equal(move.render(at("waiting", 47)).error, null);
  } finally { globalThis.fetch = real; }
});

/* ── Lo que se le manda al servidor ── */

const { createAdminSession, ADMIN_COOKIE } = await loadPage("lib/adminSession.ts");
const cookie = () => `${ADMIN_COOKIE}=${createAdminSession("prueba@example.com").value}`;
async function hit(path, method, params, body, headers = { cookie: cookie() }) {
  const mod = await loadPage(`app/api/admin-orders/${path}/route.ts`), before = [globalThis.fetch, console.error], calls = [], said = [];
  globalThis.fetch = async (url, init) => { calls.push({ path: String(url).replace("http://back.test", ""), body: init?.body && JSON.parse(init.body) }); return Response.json({ success: true }); };
  console.error = (...a) => said.push(a.join(" "));
  try {
    const res = await mod[method](new Request("https://www.example.com/api/x", { method, headers: { "sec-fetch-site": "same-origin", "content-type": "application/json", ...headers }, body: JSON.stringify(body) }), { params: Promise.resolve(params) });
    return { status: res.status, json: await res.json(), calls, said: said.join("\n") };
  } finally { [globalThis.fetch, console.error] = before; }
}
const qr = (body, id = "7", headers) => hit("[id]/tiktok", "POST", { id }, body, headers);

test("el proxy del QR: solo con sesión, solo un enlace de TikTok y solo los datos que tocan", async () => {
  assert.equal((await qr({ action: "qr", url: URL_QR, id: 4 }, "7", {})).status, 401);
  const ok = await qr({ action: "qr", url: ` ${URL_QR} `, id: 4, otro: "x", image: "data:…" });
  assert.equal(ok.status, 200); assert.deepEqual(ok.calls, [{ path: "/admin/orders/7/tiktok", body: { action: "qr", url: URL_QR, id: 4 } }]);
  assert.deepEqual((await qr({ action: "qr", url: URL_QR, look: "3L6", id: 4 })).calls[0].body, { action: "qr", url: URL_QR, look: "3L6", id: 4 }, "con el dibujo de TikTok");
  for (const look of ["99L6", "3L6<", 7, { a: 1 }]) assert.deepEqual((await qr({ action: "qr", url: URL_QR, look, id: 4 })).calls[0].body, { action: "qr", url: URL_QR, id: 4 });
  assert.deepEqual((await qr({ action: "open", id: 5, url: URL_QR, look: "3L6" })).calls[0].body, { action: "open", id: 5 }, "el enlace solo viaja al mandar el QR");
  assert.deepEqual((await qr({ action: "again", id: 5 })).calls[0].body, { action: "again", id: 5 });
  assert.deepEqual((await qr({ action: "again", id: 5, other: true, closed: true })).calls[0].body, { action: "again", id: 5, other: true, closed: true });
  assert.deepEqual((await qr({ action: "again", id: 5, other: "true", closed: 1 })).calls[0].body, { action: "again", id: 5 }, "solo un sí de verdad");
  assert.deepEqual((await qr({ action: "open", id: 5, other: true })).calls[0].body, { action: "open", id: 5 });
  for (const url of ["https://www.tiktok.com/link/v2?target=https://malo.example", "https://tiktok.malo.example/t/ZTinventado9/", "javascript:alert(1)", "", null, 7]) {
    const r = await qr({ action: "qr", url, id: 4 });
    assert.equal(r.status, 400); assert.equal(r.json.code, "BAD_QR"); assert.equal(r.calls.length, 0);
    if (url) assert.ok(!JSON.stringify(r.json).includes(String(url)) && !r.said.includes(String(url)), "el enlace no se repite");
  }
  for (const [body, id] of [[{ action: "borrar", id: 1 }], [{ action: "open" }], [{ action: "open", id: -1 }], [{ action: "open", id: "1;2" }], [{ action: "open", id: 1 }, "1/../2"]]) {
    const r = await qr(body, id); assert.equal(r.status, 400); assert.equal(r.calls.length, 0);
  }
});

test("en la web de verdad, sin el código de 6 cifras no se manda ningún QR (lo demás sí)", async () => {
  const env = process.env.NODE_ENV;
  try {
    process.env.NODE_ENV = "production";
    const r = await qr({ action: "qr", url: URL_QR, id: 4 });
    assert.deepEqual([r.status, r.json.code, r.calls.length], [409, "TOTP_NEEDED", 0]);
    assert.equal((await qr({ action: "open", id: 4 })).status, 200);
    process.env.ADMIN_TOTP_SECRET = "GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ";
    assert.equal((await qr({ action: "qr", url: URL_QR, id: 4 })).status, 200);
  } finally { delete process.env.ADMIN_TOTP_SECRET; if (env === undefined) delete process.env.NODE_ENV; else process.env.NODE_ENV = env; }
});

test("al marcar Entregado o al cortar el pedido, las casillas viajan como sí o no y nada más", async () => {
  const send = async (tiktok, status = "delivered") => (await hit("status", "PATCH", {}, { id: "7", status, tiktok })).calls[0]?.body;
  assert.deepEqual((await send({ card: true, session: true }, "cancelled")).tiktok, { account: false, card: true, session: true });
  assert.deepEqual((await send({ account: true, card: true, session: true, extra: "x" })).tiktok, { account: true, card: true, session: true });
  assert.deepEqual((await send({ account: "true", card: 1 })).tiktok, { account: false, card: false, session: false });
  for (const v of [undefined, null, "sí"]) assert.equal((await send(v)).tiktok, undefined);
});

test("cancelar o regresar un pedido de TikTok recuerda cerrar su cuenta, y si ya se entró lo confirma", async () => {
  const { askStatusChange } = await loadPage("components/admin/panel/askStatus.tsx"), { pushStatus } = await loadPage("components/admin/panel/api.ts"), before = [globalThis.window, globalThis.fetch];
  const said = [], sent = [];
  globalThis.window = { confirm: (t) => { said.push(t); return true; }, dispatchEvent() {} };
  try {
    const cut = async (more, to = "cancelado") => [await askStatusChange(order(more), to, {}), said.pop()];
    for (const to of ["cancelado", "pendiente"]) {
      const [plain, text] = await cut({}, to); assert.equal(plain.tiktok, undefined); assert.ok(text.includes(T.CLOSE_TIKTOK), to);
      assert.deepEqual((await cut({ tiktokStep: "open" }, to))[0].tiktok, { card: true, session: true }, to);
    }
    assert.ok(!(await cut({ items: [{ itemId: 1, slug: "ff-572-diamantes", name: "572 Diamantes", price: 15.5, quantity: 1 }], tiktokStep: null }))[1].includes("TikTok"), "los demás juegos siguen igual");
    // La lista iba atrasada y el servidor dice que ya se entró: se pregunta y se repite.
    globalThis.fetch = async (_, init) => { const b = JSON.parse(init.body); sent.push(b.tiktok); return b.tiktok?.session ? Response.json({ success: true }) : Response.json({ success: false, code: "TIKTOK_CLOSE", error: "Antes de seguir…" }, { status: 409 }); };
    assert.equal(await pushStatus("7", "cancelado", { from: "procesando" }), true);
    assert.deepEqual(sent, [undefined, { card: true, session: true }]); assert.match(said.pop(), /TikTok/);
  } finally { [globalThis.window, globalThis.fetch] = before; }
});

test("en la web de verdad, TikTok no se enciende sin el código de 6 cifras", async () => {
  const { canSellTiktok } = await loadPage("components/admin/panel/siteConfig.ts"), before = [globalThis.window, globalThis.fetch, process.env.NODE_ENV];
  let said = "", yes = false, went = 0;
  const can = (body, status = 200) => { said = ""; globalThis.fetch = async (url) => { assert.equal(url, "/api/admin-security"); return Response.json(body, { status }); }; return canSellTiktok(() => { went += 1; }); };
  globalThis.window = { confirm: (t) => { said = t; return yes; } };
  try {
    delete process.env.NODE_ENV; assert.equal(await can({ success: true, totp: "off" }), true, "en desarrollo no estorba");
    process.env.NODE_ENV = "production";
    assert.equal(await can({ success: true, totp: "on" }), true); assert.equal(said, "");
    for (const totp of ["off", "bad"]) { assert.equal(await can({ success: true, totp }), false); assert.match(said, /código de 6 cifras[^]*TikTok sigue oculto/); }
    assert.equal(went, 0); yes = true;
    assert.equal(await can({ success: true, totp: "off" }), false, "aceptar lleva a Seguridad, no lo enciende"); assert.equal(went, 1);
    assert.equal(await can({ success: false }, 502), true, "sin poder saberlo, lo decide la persona"); assert.match(said, /No pudimos ver/);
    yes = false; assert.equal(await can({ success: false }, 502), false);
  } finally { [globalThis.window, globalThis.fetch] = before; if (before[2] === undefined) delete process.env.NODE_ENV; else process.env.NODE_ENV = before[2]; }
});

/* ── El juego en el panel ── */

test("el usuario se ve con @ y la aceptación del aviso no es un dato para copiar", () => {
  const o = order();
  assert.deepEqual(F.deliveryFields(o).map((f) => [f.label, f.value]), [["Usuario de TikTok", "@ana_perez"]]);
  assert.deepEqual(F.deliveryFields({ ...o, formData: {} }).map((f) => [f.label, f.value]), [["Usuario de TikTok", "@ana_perez"]]);
  assert.equal(F.itemDetailsLine(o.items[0]), "Usuario de TikTok: @ana_perez");
  assert.ok(!F.orderInfoText(o, "Pagado").includes(TIKTOK_TERMS));
  assert.match(F.productKind("tiktok-1000-monedas"), /TikTok/);
  assert.deepEqual(F.accountClashes(o), [], "con y sin @ es la misma cuenta");
  assert.equal(T.tiktokUserOf(o), "ana_perez"); assert.equal(T.tiktokUserOf(order({ items: [coins("no vale!")] })), "");
});

test("precios y productos: todos cuadran con el catálogo y uno alterado se ve", () => {
  for (const p of MONEDAS) assert.equal(catalogPrice({ slug: p.slug, name: p.name, price: p.price, quantity: 1 }, NOW), p.price, p.slug);
  assert.deepEqual(orderWarnings(order({ status: "verificar", tiktokStep: null }), { now: NOW }), []);
  const cheap = paymentWarnings(order({ status: "verificar", items: [{ ...coins(), price: 9.9 }], total: 9.9 }), { now: NOW });
  assert.ok(cheap.length > 0);
});

test("maria.live o www.maria son usuarios, no enlaces; un enlace de verdad sigue avisando", () => {
  const doubt = (value) => textDoubts({ fields: [{ key: "gameName", label: "Usuario de TikTok", value, slug: MONEDAS[0].slug }] });
  for (const u of ["maria.live", "www.maria", "@ana.shop", "tienda.com"]) assert.deepEqual(doubt(u), [], u);
  assert.equal(doubt("https://malo.example/entra")[0]?.tone, "danger"); assert.equal(doubt("ana perez")[0]?.tone, "danger");
  for (const u of ["maria.live", "www.maria"]) assert.deepEqual(orderWarnings(order({ status: "verificar", tiktokStep: null, items: [coins(u)], formData: { gameName: u } }), { now: NOW }), [], u);
  assert.deepEqual(oddHosts("mi perfil es https://www.tiktok.com/@ana.perez?lang=es"), []); assert.deepEqual(oddHosts("(tiktok.com/@ana_perez)"), []);
  for (const bad of ["https://www.tiktok.com/link/v2?target=https://malo.example", "https://tiktok.com.malo.example/@ana", "https://malo.example/tiktok.com/@ana", "https://tiktok.com/@ana@malo.example/x"]) assert.ok(oddHosts(bad).length > 0, bad);
  assert.deepEqual(chatDoubts([{ id: 1, from: "customer", kind: "text", text: "soy tiktok.com/@ana" }]), []);
});

test("los atajos no piden códigos ni contraseñas y no prometen de más", () => {
  for (const status of ["verificar", "procesando", "entregado", "rechazado", "reembolsado"]) {
    const groups = quickReplies(order({ status }), status), all = groups.flatMap((g) => g.replies);
    assert.equal(new Set(all.map((r) => r.id)).size, all.length, "sin repetidos");
    for (const r of all) {
      const text = plainChat(r.text);
      assert.doesNotMatch(text, /oficial|autorizad|garantiz|más barato|al instante|siempre/i, r.id);
      assert.doesNotMatch(text, /botón seguro|enviar acceso|código de verificación|tu UID|pásanos|ese código|último que te llegó/i, r.id);
      if (/contraseña/i.test(text)) assert.match(text, /Nunca te pedimos tu contraseña/, r.id);
      if (/código/i.test(text) && !/código QR/.test(text)) assert.match(text, /casilla/, r.id); // nunca por el chat
    }
  }
  const now = quickReplies(order(), "procesando"), text = (id) => now.flatMap((g) => g.replies).find((r) => r.id === id).text;
  assert.ok(now.some((g) => g.title === "TikTok · aprueba un QR"));
  assert.match(text("tt-one"), /Galería/); assert.match(text("tt-risk"), /no permiten este tipo de recarga[^]*te devolvemos tu dinero/);
  assert.ok(plainChat(text("tt-other")).includes("@ana_perez"), "el guion bajo no se lee como cursiva"); assert.match(text("tt-other"), /Cuando te vuelva a salir/, "en «Lo estamos comprobando» ese botón no está");
  assert.match(plainChat(text("tt-late")), /no alcanzamos a atenderte[^]*«Estoy listo» otra vez/);
  assert.ok(quickReplies(order(), "entregado")[0].replies.some((r) => r.id === "tt-devices"));
});

test("la nota de «mira primero el dinero» sale antes de confirmar y no estorba después", () => {
  const live = { club: null, after: {}, chat: {}, tiktok: null }, has = (s) => orderNotes(order({ status: s }), s, live, false).some((n) => n.id === "tiktok");
  assert.deepEqual(["verificar", "pendiente", "rechazado", "procesando", "entregado"].filter(has), ["verificar", "pendiente", "rechazado"]);
});

test("el registro cuenta cada paso del QR, con los nombres del servidor", () => {
  for (const a of ["qr", "open", "again", "code", "code_view"]) for (const sep of a.startsWith("code") ? ["."] : [".", "_"]) {
    const t = auditText({ action: `tiktok${sep}${a}`, detail: { orderId: "8001" } });
    assert.match(t.text, /TikTok[^]*#8001/); assert.doesNotMatch(t.text, /Otro cambio/); assert.equal(t.note, undefined);
  }
  assert.equal(auditText({ action: "tiktok.open", detail: { orderId: "8001" } }).kind, "access");
  assert.match(auditText({ action: "tiktok.again", detail: { orderId: "8001", other: true } }).text, /otra cuenta de TikTok[^]*#8001/);
});

test("el juego está en las listas del panel y el enlace del QR no se escribe en ningún registro", () => {
  const code = (f) => readFileSync(new URL(`../src/${f}`, import.meta.url), "utf8");
  assert.doesNotMatch(code("components/admin/panel/TabFlujo.tsx"), /PROOF_FLOW_KEYS\.tiktok/, "su captura es obligatoria: no hay nada que apagar");
  assert.match(code("components/admin/TabResenas.tsx"), /tiktok: "TikTok"/);
  assert.match(code("components/admin/AdminGuide.tsx"), /tiktok\.com\/login\/qrcode/);
  for (const f of ["components/admin/chat/tiktok.ts", "components/admin/chat/tiktokSend.ts", "components/admin/chat/useTiktok.ts", "components/admin/chat/TiktokBar.tsx", "app/api/admin-orders/[id]/tiktok/route.ts", "lib/qrRead.ts"])
    assert.doesNotMatch(code(f), /console\.|localStorage|sessionStorage/, f);
});
