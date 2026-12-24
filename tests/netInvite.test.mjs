// Invitación a kidstoreperu.net después de entregar regalos de la tienda, pavos, paquetes o Club de Fortnite (src/lib/netInvite.ts).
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

const { netInviteKind } = await import("../src/lib/paymentProof.ts");
const { NET_INVITE, NET_INVITE_LINK, showNetInvite } = await import("../src/lib/netInvite.ts");
const { quickReplies } = await import("../src/components/admin/quickReplies.ts");

const OFFER = "v2:/17fe9b7908485ae800e611cbff3108d419b46d243de656a1678d62ebf1431087";

// Igual que en el back (tests/tienda.test.mjs).
const KINDS = [
  ["gift", [OFFER], [OFFER, OFFER], [OFFER, "pase-batalla"]],
  ["pavos", ["pavos-800"], [OFFER, "pavos-800"], ["pavos-2400", "club-turquia"]],
  ["packs", ["mainframe-break-pack"], ["pack-dorado-tactico", "pase-batalla"], ["club-turquia", "mainframe-break-pack"]],
  ["club", ["club-turquia"], ["club-xbox"], ["club-xbox", OFFER]],
  [null, [], ["pase-batalla"], ["tokens-80"], ["pavos-800", "tokens-80"], ["pavos-800-ua"], ["pavos-800", "mainframe-break-pack-ua"], ["discord-nitro-boost-3-meses"], [OFFER, "cuenta-1000-robux"], ["producto-desconocido"]],
];

test("cada pedido invita a lo suyo; pases solos, otros juegos y región Ucrania, a nada", () => {
  for (const [kind, ...orders] of KINDS) for (const ids of orders) assert.equal(netInviteKind(ids), kind, ids.join() || "vacío");
});

const review = (rating) => ({ rating, comment: "", consent: true, status: "approved", withImage: false });
const done = {
  invite: "gift", status: "delivered", messages: [{ from: "customer", kind: "text" }, { from: "system", kind: "status", status: "delivered" }, { from: "admin", kind: "text" }],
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
  assert.equal(show({ invite: null }), false);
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

test("Club con código: hasta que confirme puede no haberlo canjeado, así que no se le invita a comprar otro", () => {
  const timeout = { invite: "club", codePending: true, delivery: { ...done.delivery, received: false }, chat: { closed: "timeout", state: "auto", problem: false } };
  assert.equal(show(timeout), false);
  assert.equal(show({ ...timeout, codePending: false }), true); // lo activamos nosotros en su cuenta
  assert.equal(show({ invite: "club", codePending: true }), true); // confirmó que lo recibió
});

test("los textos no prometen de más", () => {
  for (const [lang, kinds] of Object.entries(NET_INVITE)) for (const [kind, t] of Object.entries(kinds)) {
    const all = Object.values(t).join(" ");
    assert.doesNotMatch(all, /al instante|instantly|siempre|always|más barato|cheaper/i, `${lang} ${kind}`);
    // Solo los regalos cuestan lo mismo en las dos webs y dependen de un bot.
    assert.equal(/lo mismo que aquí|the same as here/.test(all), kind === "gift", `${lang} ${kind}`);
    assert.equal(/\bbot\b|48 h/.test(all), kind === "gift", `${lang} ${kind}`);
    assert.match(all, /con saldo cargado|balance (is )?loaded/, `${lang} ${kind}`); // sin saldo no es «a cualquier hora»
  }
  // Comprar otro Club con uno activo lo hace perder: el aviso no puede faltar.
  assert.match(NET_INVITE.ES.club.point, /Espera a que termine.*pierdes el nuevo y no hay reembolso/);
  assert.match(NET_INVITE.EN.club.point, /Wait until your current one ends.*lose the new one.*no refund/);
  assert.deepEqual(Object.values(NET_INVITE_LINK).map((l) => l.path), ["/store", "/pavos", "/packs", "/club"]);
});

test("atajos de un pedido con varias entregas sin contraseña: salen los de cada una", () => {
  const ids = (slugs) => quickReplies({ customerName: "Ana", total: 1, currency: "PEN", formData: {}, items: slugs.map((slug) => ({ slug, name: slug, quantity: 1, price: 1 })) }, "procesando")
    .find((g) => g.id === "game");
  const mix = ids(["tokens-240", "usuario-500-robux", "discord-nitro-boost-3-meses"]);
  for (const id of ["uid-confirm", "rbxu-other", "key-here"]) assert.ok(mix.replies.some((r) => r.id === id), id);
  assert.match(mix.title, /sin contraseña$/);
  assert.equal(new Set(mix.replies.map((r) => r.id)).size, mix.replies.length);
  assert.ok(!ids(["tokens-240"]).replies.some((r) => r.id.startsWith("rbx") || r.id.startsWith("key")));
  assert.equal(ids(["usuario-500-robux"]).title, "Roblox · solo con su usuario");
  // Junto a algo que sí pide su cuenta también salen, menos «sin contraseña»
  const both = ids(["pavos-1000", "usuario-500-robux", "tokens-240"]);
  for (const id of ["acc-button", "rbxu-other", "uid-confirm"]) assert.ok(both.replies.some((r) => r.id === id), id);
  assert.ok(!both.replies.some((r) => r.id.endsWith("nopass")));
  assert.match(both.replies.find((r) => r.id === "uid-confirm").text, /de Honor of Kings\?/);
  // «Ofrecer Vía Cuenta» pregunta primero y nunca pide la contraseña por el chat
  assert.match(mix.replies.find((r) => r.id === "rbxu-other").text, /nunca escribas tu contraseña en el chat.*te devolvemos tu dinero/);
});

test("atajos del panel para comprar otra vez", () => {
  const order = (slugs) => ({ customerName: "Ana Pérez", total: 19.5, currency: "PEN", formData: {}, items: slugs.map((slug) => ({ slug, name: slug, quantity: 1, price: 1 })) });
  const find = (slugs, status = "entregado") => quickReplies(order(slugs), status).flatMap((g) => g.replies).find((r) => r.id === "done-net");
  const LABEL = { gift: "⚡ Otro regalo", pavos: "⚡ Más pavos", packs: "⚡ Otro paquete", club: "⚡ Renovar el Club" };
  for (const [kind, ...orders] of KINDS) for (const ids of orders) {
    const reply = find(ids);
    assert.equal(reply?.label, kind ? LABEL[kind] : undefined, ids.join() || "vacío");
    if (!reply) continue;
    assert.ok(reply.text.length < 400, `${kind}: ${reply.text.length} caracteres`); // el correo de «mensaje nuevo» corta en 400
    assert.ok(reply.text.includes(`https://www.kidstoreperu.net${NET_INVITE_LINK[kind].path}?utm_source=chat`), kind);
    assert.doesNotMatch(reply.text, /al instante|siempre|más barato/i);
    assert.equal(find(ids, "procesando"), undefined);
  }
  assert.match(find(["club-turquia"]).text, /Espera a que termine.*pierdes el nuevo y no hay reembolso/);
});

test("atajo «Botón seguro»: con League of Legends en LAN y en LAS dice que son dos cuentas, como el mensaje automático", () => {
  const text = (...items) => quickReplies({ customerName: "Ana", total: 1, currency: "PEN", formData: {}, items: items.map(([slug, server]) => ({ slug, name: slug, quantity: 1, price: 1, details: { server } })) }, "procesando")
    .flatMap((g) => g.replies).find((r) => r.id === "acc-button").text;
  const TWO = /son dos cuentas, una de LAN y otra de LAS/;
  assert.match(text(["lol-1380-rp", "LAN"], ["lol-1380-rp", "LAS"]), TWO);
  assert.match(text(["wild-cores-425", "LAN"], ["lol-1380-rp", "LAN"], ["lol-575-rp", "LAS"]), TWO);
  assert.doesNotMatch(text(["lol-1380-rp", "LAN"], ["lol-575-rp", "LAN"]), TWO);
  assert.doesNotMatch(text(["wild-cores-425", "LAN"], ["lol-575-rp", "LAS"]), TWO);
});
