// Invitación a kidstoreperu.net después de entregar un regalo de la tienda de Fortnite (src/lib/netInvite.ts).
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

const { hasShopGift } = await import("../src/lib/paymentProof.ts");
const { NET_INVITE, showNetInvite } = await import("../src/lib/netInvite.ts");
const { quickReplies } = await import("../src/components/admin/quickReplies.ts");

const OFFER = "v2:/17fe9b7908485ae800e611cbff3108d419b46d243de656a1678d62ebf1431087";

test("solo pedidos que se entregan como regalo y llevan algo de la tienda", () => {
  for (const ids of [[OFFER], [OFFER, OFFER], [OFFER, "pase-batalla"]]) assert.equal(hasShopGift(ids), true, ids.join());
  for (const ids of [[], ["pase-batalla"], ["pavos-800"], [OFFER, "pavos-800"], [OFFER, "club-turquia"], ["tokens-80"]]) {
    assert.equal(hasShopGift(ids), false, ids.join());
  }
});

const review = (rating) => ({ rating, comment: "", consent: true, status: "approved", withImage: false });
const done = {
  shopGift: true, status: "delivered", messages: [{ from: "customer", kind: "text" }, { from: "system", kind: "status", status: "delivered" }, { from: "admin", kind: "text" }],
  chat: { closed: "received", state: "auto", problem: false }, delivery: { received: true, review: null, deliveryShot: null },
};
const show = (o = {}) => showNetInvite({ ...done, ...o });

test("sale cuando ya no queda nada pendiente", () => {
  assert.equal(show(), true); // confirmó que lo recibió
  for (const r of [4, 5]) assert.equal(show({ delivery: { ...done.delivery, review: review(r) } }), true, `${r} estrellas`);
  assert.equal(show({ delivery: { ...done.delivery, received: false }, chat: { closed: "timeout", state: "auto", problem: false } }), true); // 48 h sin avisos
});

test("no sale si falta confirmar, hubo un problema, la reseña fue mala o el pedido no está entregado", () => {
  const notYet = { ...done.delivery, received: false };
  assert.equal(show({ delivery: notYet, chat: { closed: null, state: "auto", problem: false } }), false);
  assert.equal(show({ delivery: notYet, chat: { closed: "admin", state: "closed", problem: false } }), false);
  assert.equal(show({ delivery: notYet, chat: { closed: null, state: "open", problem: true } }), false);
  assert.equal(show({ chat: { closed: null, state: "open", problem: false } }), false); // chat reabierto por el equipo
  assert.equal(show({ messages: [...done.messages, { kind: "status", status: "problem" }, { kind: "status", status: "received" }] }), false);
  for (const r of [1, 2, 3]) assert.equal(show({ delivery: { ...done.delivery, review: review(r) } }), false, `${r} estrellas`);
  for (const status of ["payment_review", "processing", "refunded", "cancelled", "rejected"]) assert.equal(show({ status }), false, status);
  assert.equal(show({ shopGift: false }), false);
});

test("cierre por 48 h: no sale si escribió después de la entrega; tampoco si el equipo reabrió el chat", () => {
  const timeout = { delivery: { ...done.delivery, received: false }, chat: { closed: "timeout", state: "auto", problem: false } };
  for (const kind of ["text", "image"]) {
    const messages = [...done.messages, { from: "customer", kind }];
    assert.equal(show({ ...timeout, messages }), false, kind); // «no me llegó»
    assert.equal(show({ messages }), true, `${kind} y luego confirmó`);
  }
  assert.equal(show({ messages: [...done.messages, { from: "admin", kind: "status", status: "chat_open" }, { from: "customer", kind: "status", status: "received" }] }), false);
});

test("los textos no prometen de más", () => {
  for (const t of Object.values(NET_INVITE)) {
    assert.doesNotMatch(Object.values(t).join(" "), /al instante|instantly|siempre|always|más barato|cheaper/i);
  }
});

test("atajo «Otro regalo» del panel", () => {
  const order = (slugs) => ({ customerName: "Ana Pérez", total: 19.5, currency: "PEN", formData: {}, items: slugs.map((slug) => ({ slug, name: slug, quantity: 1, price: 1 })) });
  const find = (slugs, status = "entregado") => quickReplies(order(slugs), status).flatMap((g) => g.replies).find((r) => r.id === "done-net");
  const reply = find([OFFER]);
  assert.ok(reply && find([OFFER, "pase-batalla"]));
  assert.ok(reply.text.length < 400, `${reply.text.length} caracteres`); // el correo de «mensaje nuevo» corta en 400
  assert.match(reply.text, /https:\/\/www\.kidstoreperu\.net\/store/);
  assert.doesNotMatch(reply.text, /al instante|siempre|más barato/i);
  for (const slugs of [["pase-batalla"], ["pavos-800"], [OFFER, "pavos-800"]]) assert.equal(find(slugs), undefined, slugs.join());
  assert.equal(find([OFFER], "procesando"), undefined);
});
