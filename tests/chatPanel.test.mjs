// Chat del panel: el orden de «Siguiente pendiente», qué se entrega y a quién, y los envíos con la red colgada.
// Ejecutar: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { register } from "node:module";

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
const chat = "../src/components/admin/chat/";
const { createRound } = await import(`${chat}next.ts`);
const { deliveriesOf, fortniteAccess } = await import(`${chat}what.ts`);
const { refunded } = await import(`${chat}types.ts`);
const { call, inTime } = await import(`${chat}net.ts`);

const NOW = Date.parse("2026-12-24T16:00:00Z"), ago = (min) => new Date(NOW - min * 60_000).toISOString();
const item = (slug, name, quantity = 1, details) => ({ itemId: 1, slug, name, price: 15.5, quantity, details });
const order = (dbId, status, min, more = {}) => ({
  dbId, id: dbId, status, createdAt: ago(min), chatLastAt: ago(min), hasProof: true, chatUnread: 0, chatProblem: false, newProof: false,
  items: [item("ff-572-diamantes", "572 Diamantes")], formData: {}, ...more,
});
/** Pulsa «Siguiente» n veces, abriendo lo que propone. */
const press = (round, orders, n, at = null) => {
  const out = [];
  for (let i = 0; i < n; i++) {
    const w = round.next(orders, NOW, at);
    at = w?.order.dbId ?? null; out.push(at);
    // React monta dos veces en desarrollo y vuelve a avisar con cada refresco: no debe contar de más.
    if (w) { round.visit(w.order, orders, NOW); round.visit(w.order, orders, NOW); }
  }
  return out.join("");
};

test("«Siguiente» pasa por todos, del más antiguo al más nuevo, y al terminar empieza otra vuelta", () => {
  const orders = [order("d", "verificar", 10), order("a", "procesando", 90), order("c", "procesando", 30), order("b", "verificar", 60), order("x", "entregado", 200)];
  assert.equal(press(createRound(), orders, 9), "abcdabcda");
  assert.equal(press(createRound(), orders.slice(1, 3), 5), "acaca", "con dos va y viene");
  assert.equal(createRound().next([orders[1]], NOW, "a"), null, "el que ya se está viendo no se propone");
});

test("un chat abierto a mano también cuenta como visto", () => {
  const orders = ["a", "b", "c", "d"].map((id, i) => order(id, "verificar", 90 - i)), round = createRound();
  round.visit(orders[1], orders, NOW);
  assert.equal(press(round, orders, 4, "b"), "acda", "«b» no sale en esta vuelta; la siguiente empieza por el más antiguo");
});

test("vuelve a contar si cambió de estado o el cliente escribió algo nuevo; nuestra respuesta no", () => {
  const orders = ["a", "b", "c", "d", "e"].map((id, i) => order(id, "verificar", 90 - i)), round = createRound();
  assert.equal(press(round, orders, 3), "abc");
  const now = (id, more) => orders.map((o) => (o.dbId === id ? { ...o, ...more } : o));
  assert.equal(round.next(now("a", { chatUnread: 1, chatLastAt: ago(1) }), NOW, "c").order.dbId, "a", "escribió");
  assert.equal(round.next(now("b", { status: "procesando" }), NOW, "c").order.dbId, "b", "cambió de estado");
  assert.equal(round.next(now("a", { chatUnread: 0, chatLastAt: ago(1) }), NOW, "c").order.dbId, "d", "le respondimos nosotros");
});

test("lo que se entrega dice cada producto con sus unidades, separado por cuenta", () => {
  const one = deliveriesOf({ formData: {}, items: [item("ff-572-diamantes", "x", 3, { uid: "556677881" })] }, ["572 Diamantes"]);
  assert.deepEqual(one.map((d) => d.lines), [[{ name: "572 Diamantes", quantity: 3 }]]);
  assert.match(one[0].to, /556677881/);
  const two = deliveriesOf({ formData: {}, items: [item("ff-572-diamantes", "A", 2, { uid: "111111111" }), item("ff-110-diamantes", "B", 1, { uid: "222222222" }), item("ff-341-diamantes", "C", 1, { uid: "111111111" })] }, ["A", "B", "C"]);
  assert.deepEqual(two.map((d) => d.lines.map((l) => `${l.name}${l.quantity}`).join("+")), ["A2+C1", "B1"]);
  assert.match(two[1].to, /222222222/);
});

test("Club: «ya mandó su acceso» solo con la cuenta de Fortnite, no con la de otro juego", () => {
  const club = item("club-turquia", "Club de Fortnite · Global"), acc = (id, name, more) => ({ id, from: "customer", kind: "access", accessAvailable: true, at: ago(1), ...(name ? { item: name } : {}), ...more });
  assert.equal(fortniteAccess({ items: [club] }, []), false);
  assert.equal(fortniteAccess({ items: [club] }, [acc(1)]), true, "los accesos de antes no dicen de qué producto son");
  assert.equal(fortniteAccess({ items: [club] }, [acc(1, null, { accessAvailable: false })]), false, "ya se borró");
  const both = { items: [club, item("pokecoins-1300", "1.300 Pokémonedas")] };
  assert.equal(fortniteAccess(both, [acc(1, "1.300 Pokémonedas")]), false);
  assert.equal(fortniteAccess(both, [acc(1, "1.300 Pokémonedas"), acc(2, "Club de Fortnite · Global")]), true);
});

test("lo devuelto es la suma de todos los reembolsos", () => {
  assert.deepEqual(refunded({ refundedAt: ago(5), refundAmount: 3, refunds: [{ amount: 15.1 }, { amount: 3.2 }] }), { amount: 18.3, times: 2 });
  assert.equal(refunded({ refundedAt: ago(5), refundAmount: 3 }).amount, 3);
  assert.equal(refunded({}), null);
});

test("con la red colgada el envío termina y no se da por hecho", async (t) => {
  t.mock.method(globalThis, "fetch", (_url, { signal }) => new Promise((_ok, no) => signal.addEventListener("abort", () => no(signal.reason))));
  assert.deepEqual(await call("/x", {}, 20), { status: 0, ok: false, json: {}, late: true });
  globalThis.fetch.mock.mockImplementation(() => Promise.reject(new TypeError("sin red")));
  assert.equal((await call("/x", {}, 1000)).late, false, "sin conexión no es lo mismo que sin respuesta");
  globalThis.fetch.mock.mockImplementation(async () => new Response("<html>", { status: 502 }));
  assert.deepEqual(await call("/x", {}, 1000), { status: 502, ok: false, json: {}, late: false });
});

test("la espera se corta a su hora, pero no mientras hay una pregunta en pantalla", async (t) => {
  let windows = 1; // la de «Entregar»
  globalThis.document = { querySelectorAll: () => ({ length: windows }) };
  t.after(() => { delete globalThis.document; });
  const never = new Promise(() => {});
  assert.equal(await inTime(Promise.resolve("ok"), 400), "ok");
  assert.equal(await inTime(never, 400), null);
  const asked = inTime(never, 400);
  windows = 2;
  assert.equal(await Promise.race([asked, new Promise((r) => setTimeout(() => r("sigue"), 1300))]), "sigue");
  windows = 1;
  assert.equal(await asked, null);
});
