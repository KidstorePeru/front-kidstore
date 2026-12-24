// Panel: a quién se atiende primero (Inicio y «Siguiente») y atajos que no digan algo falso al cliente.
// Ejecutar: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { register } from "node:module";

const SRC = new URL("../src/", import.meta.url).href;
register(
  "data:text/javascript," +
    encodeURIComponent(`export async function resolve(s, c, next) {
      if (s.startsWith("@/")) s = ${JSON.stringify(SRC)} + s.slice(2);
      if ((s.startsWith(".") || s.startsWith("file:")) && !/\\.[a-z]+$/i.test(s)) { try { return await next(s + ".ts", c); } catch {} }
      return next(s, c);
    }`),
);
const { waitingList } = await import("../src/components/admin/panel/waiting.ts");
const { nextPending } = await import("../src/components/admin/chat/next.ts");
const { quickReplies } = await import("../src/components/admin/quickReplies.ts");

const NOW = Date.parse("2026-12-24T16:00:00Z"), ago = (min) => new Date(NOW - min * 60_000).toISOString();
const order = (dbId, status, min, more = {}) => ({
  dbId, id: dbId, status, createdAt: ago(min), chatLastAt: ago(min), hasProof: true, chatUnread: 0, chatProblem: false, newProof: false,
  items: [{ itemId: 1, slug: "ff-572-diamantes", name: "572 Diamantes", price: 15.5, quantity: 1 }], ...more,
});

test("un problema recién avisado va primero; luego, quien lleva más tiempo; los regalos en sus 48 h, al final", () => {
  const gift = [{ itemId: 1, slug: "v2:/abc", name: "Regalo", price: 19.5, quantity: 1 }];
  const orders = [order("regalo", "procesando", 300, { items: gift }), order("nuevo", "verificar", 5), order("viejo", "verificar", 90), order("problema", "entregado", 600, { chatLastAt: ago(1), chatProblem: true }), order("listo", "entregado", 50)];
  assert.deepEqual(waitingList(orders, NOW).map((w) => w.order.dbId), ["problema", "viejo", "nuevo", "regalo"]);
  assert.equal(nextPending(orders, NOW).order.dbId, "problema", "«Siguiente» propone lo mismo que Inicio");
  assert.equal(nextPending(orders, NOW, "problema").order.dbId, "viejo");
  assert.equal(nextPending([orders[0]], NOW), null, "un regalo que cumple sus 48 h no se propone");
});

test("Club entregado con código: ningún atajo dice que borramos un acceso que nunca envió", () => {
  const club = { id: "1", customerName: "Diego", total: 19.9, currency: "PEN", paymentMethod: "plin", createdAt: ago(9), formData: {}, items: [{ slug: "club-turquia", name: "Club", price: 19.9, quantity: 1 }] };
  const has = (o) => quickReplies(o, "entregado").some((g) => g.replies.some((r) => r.id === "done-pass"));
  assert.equal(has({ ...club, clubChoice: "code" }), false);
  assert.equal(has({ ...club, clubChoice: "access" }), true);
  assert.equal(has({ ...club, clubChoice: "code", items: [...club.items, { slug: "pavos-800", name: "800", price: 22.9, quantity: 1 }] }), true, "los pavos sí se cargan entrando a su cuenta");
});
