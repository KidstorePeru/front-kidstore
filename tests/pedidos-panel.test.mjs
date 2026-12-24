// Los pedidos del panel: se piden solo los que cambian, sin perder nunca uno en curso, y las ventas cuadran al céntimo.
// Ejecutar: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { register } from "node:module";

// «@/…» → src/ e importaciones sin extensión → .ts, como hace Next.
const SRC = new URL("../src/", import.meta.url).href;
register(
  "data:text/javascript," +
    encodeURIComponent(`export async function resolve(s, c, next) {
      if (s.startsWith("@/")) s = ${JSON.stringify(SRC)} + s.slice(2);
      if (s === "./ask") return { url: "data:text/javascript,export const ask = async () => null", shortCircuit: true };
      if (s === "./status") s = "./statusInfo";
      if ((s.startsWith(".") || s.startsWith("file:")) && !/\\.[a-z]+$/i.test(s)) { try { return await next(s + ".ts", c); } catch {} }
      return next(s, c);
    }`),
);
const { createOrderSync } = await import("../src/components/admin/panel/orderSync.ts");
const { pushStatus } = await import("../src/components/admin/panel/api.ts");
const { salesOf, salesCsv, safeCell, periodDays, olderMonths, needsHistory } = await import("../src/components/admin/panel/sales.ts");

const DAY = 86_400_000, NOW = Date.now(), wait = (ms = 5) => new Promise((r) => setTimeout(r, ms));
const row = (id, days, extra = {}) => ({ id: String(id), orderId: String(9000 + id), createdAt: new Date(NOW - days * DAY).toISOString(), status: "entregado", newProof: false, chatState: "closed", proofSeenIn: [], ...extra });
const toOrder = (r, twin) => ({ ...r, dbId: r.id, id: r.orderId, sameNumber: twin });
const active = (r) => ["verificar", "pendiente", "procesando"].includes(r.status) || r.newProof || (r.status === "entregado" && r.chatState === "open");

/** Servidor de mentira. `old`: uno anterior, que no entiende los filtros y siempre manda todo. */
function setup(rows, { old = false, days = 60 } = {}) {
  const S = { rows, calls: [], seen: [], down: false, snap: null, news: [], hold: null };
  const fetchOrders = async (query) => {
    S.calls.push(query);
    const rows = structuredClone(S.rows); // lo que había al pedirlo
    if (S.hold) await S.hold;
    if (S.down) return null;
    const p = new URLSearchParams(query), all = rows.sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
    if (old || !query) return { rows: structuredClone(all), total: old ? null : all.length };
    let list = all;
    if (p.get("ids")) list = list.filter((r) => p.get("ids").split(",").includes(r.id));
    if (p.get("days")) list = list.filter((r) => active(r) || Date.parse(r.createdAt) > NOW - Number(p.get("days")) * DAY);
    if (p.get("before")) list = list.filter((r) => Number(r.id) < Number(p.get("before")));
    if (p.get("q")) list = list.filter((r) => r.orderId.includes(p.get("q")));
    if (p.get("limit")) list = list.slice(0, Number(p.get("limit")));
    return { rows: structuredClone(list), total: all.length };
  };
  S.sync = createOrderSync({ fetchOrders, toOrder, days: () => days, onChange: (s) => { S.snap = s; S.seen.push(s.orders.map((o) => o.status).join()); }, onNews: (o, quiet) => S.news.push(quiet) });
  S.ids = () => S.snap.orders.map((o) => o.dbId);
  S.get = (id) => S.snap.orders.find((o) => o.dbId === String(id));
  return S;
}

test("al abrir llegan los recientes y los que siguen en curso; el historial va por detrás", async () => {
  const s = setup([row(1, 300, { status: "procesando" }), row(2, 200), row(3, 100), row(4, 5), row(5, 1)]);
  await s.sync.reload();
  assert.equal(s.calls[0], "days=60");
  assert.ok(s.get(1), "un pedido en curso de hace 300 días tiene que estar desde el principio");
  await wait();
  assert.equal(s.snap.history, "all");
  assert.deepEqual(s.ids(), ["5", "4", "3", "2", "1"], "todos, del más nuevo al más antiguo");
  assert.equal(s.news.at(-1), true, "traer lo antiguo no es una novedad (no avisa)");
  s.sync.stop();
});

test("ante un aviso se piden solo los que cambiaron", async () => {
  const s = setup([row(1, 3), row(2, 2), row(3, 1, { status: "verificar" })]);
  await s.sync.reload(); await wait();
  const same = s.get(1); s.calls.length = 0;
  s.rows[2].status = "procesando"; s.rows.push(row(4, 0, { status: "verificar" }));
  s.sync.changed(["3", "4"]);
  await wait(1700);
  assert.deepEqual(s.calls, ["ids=3,4"]);
  assert.equal(s.get(3).status, "procesando"); assert.ok(s.get(4));
  assert.equal(s.get(1), same, "los que no cambiaron conservan su objeto");
  s.sync.stop();
});

test("un pedido borrado desaparece, y uno que se entregó hace meses no se queda «en curso»", async () => {
  const s = setup([row(1, 200, { status: "procesando" }), row(2, 2), row(3, 1)]);
  await s.sync.reload(); await wait();
  s.rows[0].status = "entregado"; s.rows.splice(1, 1); // sin aviso: solo lo ve el repaso
  await s.sync.reload(); await wait();
  assert.equal(s.get(1).status, "entregado"); assert.equal(s.get(2), undefined);
  s.sync.stop();
});

test("si el servidor falla se conserva lo que había y se avisa; al volver, se pone al día", async () => {
  const s = setup([row(1, 3), row(2, 2)]);
  await s.sync.reload(); await wait();
  s.down = true; await s.sync.reload();
  assert.equal(s.snap.failed, true); assert.equal(s.snap.orders.length, 2, "nunca se vacía la lista por un fallo");
  s.down = false; s.rows[0].status = "reembolsado";
  s.sync.tick(false); await wait();
  assert.equal(s.snap.failed, false); assert.equal(s.get(1).status, "reembolsado");
  s.sync.stop();
});

test("con un servidor anterior (sin filtros) se cargan todos, como siempre", async () => {
  const s = setup([row(1, 300), row(2, 2)], { old: true });
  await s.sync.reload(); await wait();
  assert.equal(s.snap.orders.length, 2); assert.equal(s.snap.history, "all"); assert.equal(s.snap.missing, 0);
  s.calls.length = 0; s.rows[1].status = "verificar"; s.sync.changed(["2"]); await wait(1700);
  assert.deepEqual(s.calls, [""]); assert.equal(s.get(2).status, "verificar");
  s.sync.stop();
});

test("un cambio hecho aquí no lo pisa una respuesta que salió antes", async () => {
  const s = setup([row(1, 1, { status: "verificar" })]);
  await s.sync.reload(); await wait();
  let free; s.hold = new Promise((r) => { free = r; });
  const slow = s.sync.reload(); // sale antes del cambio y llega después, con «verificar»
  s.rows[0].status = "procesando"; s.seen.length = 0;
  s.sync.patch("1", (o) => ({ ...o, status: "procesando" }));
  s.hold = null; free(); await slow; await wait();
  assert.ok(s.seen.length > 1); assert.ok(s.seen.every((x) => x === "procesando"), s.seen.join(" → "));
  s.sync.stop();
});

test("si faltan muchos antiguos no se traen solos; buscar los encuentra sin tenerlos", async () => {
  const many = Array.from({ length: 3200 }, (_, i) => row(i + 1, 400 - i / 100)), s = setup([...many, row(4000, 1)]);
  await s.sync.reload(); await wait();
  assert.equal(s.snap.orders.length, 1); assert.equal(s.snap.missing, 3200); assert.equal(s.snap.history, "part");
  await s.sync.search("9007"); assert.ok(s.get(7));
  s.sync.want("9"); await wait(); assert.ok(s.get(9), "abrir el chat de uno antiguo lo trae aparte");
  assert.equal(await s.sync.loadAll(), true);
  assert.equal(s.snap.orders.length, 3201); assert.equal(s.snap.missing, 0);
  s.sync.stop();
});

test("la captura repetida también se marca en el otro pedido", async () => {
  const s = setup([row(1, 2), row(2, 1, { status: "verificar" })]);
  await s.sync.reload(); await wait(); s.calls.length = 0;
  s.rows[1].proofSeenIn = [{ id: "1", orderId: "9001" }]; s.rows[0].proofSeenIn = [{ id: "2", orderId: "9002" }];
  s.sync.changed(["2"]); await wait(1800);
  assert.deepEqual(s.calls, ["ids=2", "ids=1"]); assert.equal(s.get(1).proofSeenIn.length, 1);
  s.sync.stop();
});

/* ── Ventas ── */
const at = (day, hour = "12:00") => new Date(`${day}T${hour}:00-05:00`).toISOString();
const order = (id, day, extra = {}) => ({ dbId: String(id), id: String(9000 + id), customerName: "Ana", email: "ana@example.com", total: 50, currency: "PEN", paymentMethod: "yape", status: "entregado", createdAt: at(day), items: [{ name: "800 V-Bucks", quantity: 1 }], auto: [], ...extra });
const today = Date.parse(at("2026-12-24"));
const pen = (orders, period) => salesOf(orders, period, today).currencies.find((c) => c.currency === "PEN");

test("el día es el de Lima: un pago de las 11 p. m. cuenta ese día, no el siguiente", () => {
  const late = order(1, "2026-12-23", { createdAt: at("2026-12-23", "23:30") }); // en UTC ya es el 24
  assert.equal(pen([late], "hoy"), undefined);
  assert.equal(pen([late], "7d").paid, 50);
  assert.deepEqual(periodDays("anterior", Date.parse(at("2027-01-01", "00:10"))), { from: "2026-12-01", to: "2026-12-31" });
});

test("cada devolución cuenta el día en que se hizo, también las repetidas; dólares aparte", () => {
  const list = [
    order(1, "2026-11-20", { status: "reembolsado", refundAmount: 20, refundedAt: at("2026-12-24"), refunds: [{ amount: 30, currency: "PEN", at: at("2026-12-02") }, { amount: 20, currency: "PEN", at: at("2026-12-24") }] }),
    order(2, "2026-12-24", { currency: "USD", total: 9.9, paymentMethod: "paypal" }),
    order(3, "2026-12-24", { status: "rechazado" }), order(4, "2026-12-24", { status: "pendiente" }), // no cuentan
  ];
  assert.deepEqual([pen(list, "hoy").paid, pen(list, "hoy").refunded, pen(list, "hoy").orders], [0, 20, 0]);
  assert.equal(pen(list, "mes").refunded, 50); assert.equal(pen(list, "anterior").paid, 50);
  const usd = salesOf(list, "hoy", today).currencies.find((c) => c.currency === "USD");
  assert.equal(usd.net, 9.9);
});

test("si se devolvió todo y el pedido siguió, el cliente volvió a pagar", () => {
  const o = order(1, "2026-12-20", { refundAmount: 50, refundedAt: at("2026-12-21"), refunds: [{ amount: 50, currency: "PEN", at: at("2026-12-21") }] });
  const s = pen([o], "mes"); assert.deepEqual([s.paid, s.refunded, s.net, s.orders], [100, 50, 50, 1]);
});

test("los meses anteriores salen aparte y piden el historial", () => {
  const list = [order(1, "2026-12-01"), order(2, "2026-11-01"), order(3, "2026-08-31"), order(4, "2026-02-28")];
  assert.deepEqual(olderMonths(list, today).map((m) => m.label), ["Agosto 2026", "Febrero 2026"]);
  assert.deepEqual(periodDays("2026-02", today), { from: "2026-02-01", to: "2026-02-28" });
  assert.equal(needsHistory("2026-08"), true); assert.equal(needsHistory("anterior"), false);
});

test("la hoja de Excel no ejecuta lo que escriba un cliente y conserva los números", () => {
  for (const bad of ["=HYPERLINK(\"http://x\")", "+51999", "-1+1", "@SUM(A1)", "  =1+1", "\t=1", "＝1+1"]) assert.match(safeCell(bad), /^"?'/, bad);
  const o = order(1, "2026-12-24", { customerName: '=cmd|"/c calc";x\nEstado', phone: "+51 999", refundAmount: 10, refundedAt: at("2026-12-24"), refunds: [{ amount: 10, currency: "PEN", at: at("2026-12-24") }] });
  const text = salesCsv(salesOf([o], "hoy", today).rows);
  assert.ok(text.startsWith("\uFEFF")); assert.ok(text.includes(`"'=cmd|""/c calc"";x\nEstado"`)); assert.ok(text.includes(";50.00;10.00;40.00;"));
});

test("rechazar también la captura nueva: un solo paso, y el de dos si el servidor todavía no lo acepta", async () => {
  const sent = [], real = globalThis.fetch;
  let answer;
  globalThis.window = new EventTarget();
  globalThis.fetch = async (_url, init) => { const b = JSON.parse(init.body); sent.push(`${b.from}>${b.status}${b.note ? `:${b.note}` : ""}`); const [status, json] = answer(b); return new Response(JSON.stringify(json), { status }); };
  const go = async (fn) => { answer = fn; sent.length = 0; return pushStatus("7", "rechazado", { note: "No llegó", from: "rechazado" }); };
  try {
    assert.equal(await go(() => [200, { success: true }]), true);
    assert.deepEqual(sent, ["rejected>rejected:No llegó"]);
    assert.equal(await go((b) => (b.from === "rejected" && b.status === "rejected" ? [400, { success: false, error: "Ya está rechazado." }] : [200, { success: true }])), true);
    assert.deepEqual(sent, ["rejected>rejected:No llegó", "rejected>payment_review", "payment_review>rejected:No llegó"]);
    // Otra persona ya lo cambió: no se insiste por el otro camino
    assert.match(await go(() => [409, { success: false, code: "STATE_CHANGED", current: "processing" }]), /alguien del equipo lo acaba de pasar/);
    assert.equal(sent.length, 1);
  } finally { globalThis.fetch = real; delete globalThis.window; }
});
