// Panel de entregas automáticas: a qué cuenta irá cada recarga antes de confirmar, y precios de lo que pasó a «Vía Cuenta».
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
      if ((s.startsWith(".") || s.startsWith("file:")) && !/\\.[a-z]+$/i.test(s)) { try { return await next(s + ".ts", c); } catch {} }
      return next(s, c);
    }`),
);
const { autoConfirmNote } = await import("../src/lib/autoOrders.ts");
const { checkOrderPrices, confirmPaymentQuestion } = await import("../src/components/admin/priceCheck.ts");
const { SOLO_USUARIO, VIA_CUENTA } = await import("../src/data/roblox.ts");
const now = new Date().toISOString();

test("antes de confirmar se ve a qué cuenta irá cada recarga", () => {
  const items = [{ itemId: 1, slug: "tokens-240", name: "240 Tokens", price: 12.9, quantity: 2 }, { itemId: 2, slug: "usuario-1000-robux", name: "1.000 Robux", price: 34.9, quantity: 1 }];
  const autoTargets = [{ item: 1, game: "hok", uid: "123456789", server: null, raw: "123456789" }, { item: 2, game: "roblox", uid: null, server: null, raw: "Ana Pérez" }];
  const text = autoConfirmNote({ autoReady: 2, autoTargets, items });
  assert.match(text, /• 240 Tokens ×2 → ID 123456789\n/);
  assert.match(text, /• 1\.000 Robux → ⚠ «Ana Pérez» no es válido: no se comprará/);
  assert.match(text, /^⚡ Al confirmar, una parte de este pedido se compra/);
  const bad = autoConfirmNote({ autoReady: 1, autoTargets: [autoTargets[1]], items: [items[1]] });
  assert.ok(/^⚠ No se comprará sola/.test(bad) && !/se compra y se entrega sola/.test(bad));
  const many = autoConfirmNote({ autoReady: 1, autoTargets: [{ ...autoTargets[0], many: true }], items });
  assert.ok(/^🖐️ No se comprará sola/.test(many) && /va a mano/.test(many) && !/se compra y se entrega sola/.test(many));
  assert.equal(autoConfirmNote({ autoReady: 2, autoTargets, items, deliveredAt: now }), "", "lo ya entregado no se vuelve a comprar al confirmar");
  assert.equal(autoConfirmNote({ autoReady: 0, autoTargets: [], items }), "");
  const o = { items: [items[1]], total: 34.9, currency: "PEN", createdAt: now, paymentMethod: "Yape", autoReady: 1, autoTargets: [{ ...autoTargets[1], uid: "Ana_123" }] };
  assert.match(confirmPaymentQuestion(o, "S/ 34.90"), /1\.000 Robux → Usuario Ana_123/);
  assert.equal(confirmPaymentQuestion({ ...o, autoReady: 0, autoTargets: [] }, "S/ 34.90"), null); // nada que comprar: no se pregunta
});

test("pasado a Vía Cuenta conserva su precio sin marcarse como raro; antes de pagar sí se marca", () => {
  for (const c of VIA_CUENTA) {
    const u = SOLO_USUARIO.find((p) => p.robux === c.robux);
    if (!u) continue;
    const check = (price, paid) => checkOrderPrices([{ slug: c.slug, name: c.name, price, quantity: 1 }], price, "PEN", now, "Yape", paid).flagged;
    assert.deepEqual([check(u.price, true), check(u.price, false), check(c.price, true), check(1, true)], [0, 1, 0, 1], c.slug);
  }
});
