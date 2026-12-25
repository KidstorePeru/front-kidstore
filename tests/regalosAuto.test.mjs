// Regalos automáticos de la tienda de Fortnite: qué frena la compra, qué se le dice al cliente y cómo los ve el panel.
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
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
process.env.NEXT_PUBLIC_API_URL = "http://api.local";
const A = await import("../src/lib/autoOrders.ts");
const G = await import("../src/lib/giftCheck.ts");
const { auditText } = await import("../src/lib/auditText.ts");
const { limaWhen } = await import("../src/lib/limaWhen.ts");
const { itemDetails } = await import("../src/components/checkout/itemDetails.ts");
const { buildOrder } = await import("../src/components/checkout/saveOrder.ts");

const NOW = Date.parse("2026-12-24T20:00:00Z"), iso = (h) => new Date(NOW + h * 3600_000).toISOString();
const row = (o = {}) => ({ id: 1, item: 1, unit: 1, game: "fngift", status: "processing", reason: null, uid: "Ana", server: "epic", player: null, at: iso(-1), since: iso(-1), simulated: false, supplier: "gift", gift: {}, ...o });
const SHOP = "v2:/aaaa000000000000000000000000000000000000000000000000000000000001";

test("solo frenan la compra el usuario que no sirve y el objeto que no llega; lo que no se sabe, no", () => {
  for (const s of ["not_found", "ambiguous", "format"]) assert.ok(G.badName({ status: s }), s);
  for (const s of ["ready", "waiting_friendship", "pending_acceptance", "not_added", "unavailable", "unknown", "unavailable_api"]) assert.ok(!G.badName({ status: s }), s);
  assert.ok(!G.badName(null) && !G.badName(undefined));
  const a = { status: "not_added", items: [{ id: "a", name: "A", ok: false, reason: "leaves", leavesAt: iso(5), from: iso(48) }, { id: "b", name: "B", ok: null, leavesAt: null, from: null }, { id: "c", name: "C", ok: true, leavesAt: null, from: null }] };
  assert.deepEqual(["a", "b", "c", "d"].map((id) => !!G.lateItem(a, id)), [true, false, false, false]);
  assert.equal(G.lateItem(null, "a"), null);
  assert.match(G.lateReason(a.items[0], false), /48 horas de amistad/);
  assert.match(G.lateReason({ ...a.items[0], reason: "gone" }, false), /Ya salió/);
});

test("el mensaje de la API se muestra tal cual en español; en inglés, el nuestro", () => {
  for (const status of ["ready", "waiting_friendship", "pending_acceptance", "not_added", "unavailable"]) {
    const a = { status, message: "Texto de la API.", readyAt: iso(30) };
    assert.equal(G.giftSays(a, false).text, "Texto de la API.", status);
    assert.doesNotMatch(G.giftSays(a, true).text, /API|amigo|Fortnite exige/, status);
    assert.doesNotMatch(G.giftSays(a, false, true).more ?? "", /[Pp]uedes pagar|confirmemos/, "ya pagó");
  }
  assert.match(G.giftSays({ status: "unknown", message: "Fortnite no respondió." }, false).more, /comprar igual/);
});

test("null = apagados: la compra sigue como siempre; sin respuesta tampoco se frena", async () => {
  const real = globalThis.fetch, group = { player: " Ana ", platform: "epic", offers: [SHOP] };
  try {
    let sent;
    globalThis.fetch = async (u, o) => { sent = [u, JSON.parse(o.body)]; return Response.json({ success: true, enabled: false }); };
    assert.equal(await G.checkGift(group), null);
    assert.deepEqual(sent, ["http://api.local/gift-check", { player: "Ana", platform: "epic", offers: [SHOP] }]);
    globalThis.fetch = async () => { throw new TypeError("Failed to fetch"); };
    const off = await G.checkGift(group);
    assert.ok(off.offline && !G.badName(off) && !G.mustRead(off));
    globalThis.fetch = async (u, o) => { sent = JSON.parse(o.body); return Response.json({ success: true, enabled: true, status: "not_added", accounts: ["K1"], items: [] }); };
    assert.ok(G.mustRead(await G.checkGift(group, true)) && sent.refresh === true);
  } finally { globalThis.fetch = real; }
});

test("«Mi pedido»: el título dice lo que toca", () => {
  const g = (status, ...states) => ({ player: "Ana", platform: "epic", status, message: "", readyAt: null, accounts: [], addBefore: null, items: states.map((state, i) => ({ name: `Objeto ${i}`, state })) });
  assert.match(G.giftTitle([g("not_added", "waiting")], false), /Agrega a una/);
  assert.ok(G.mustAdd([g("not_added", "waiting")]) && !G.mustAdd([g("not_added", "sent")]), "lo que ya salió no le pide nada");
  assert.equal(G.giftTitle([g("waiting_friendship", "waiting")], false), "Tu regalo sale solo");
  assert.equal(G.giftTitle([g("ready", "sent", "sent")], false), "Tus regalos ya se enviaron");
  assert.equal(G.giftTitle([g("ready", "team")], false), "Estamos enviando tu regalo");
  assert.equal(G.giftTitle([g("ready", "sending")], false), "Tu regalo está saliendo");
});

test("«Mi pedido»: sin confirmar el pago no dice que ya se envía, y sin tiempo no promete el regalo", () => {
  const g = (status, extra = {}) => ({ player: "Ana", platform: "epic", status, message: "", readyAt: null, accounts: ["K1"], addBefore: null, items: [{ name: "Pico", state: "waiting" }], ...extra });
  for (const s of ["ready", "unavailable", "unknown", "checking"]) {
    assert.equal(G.giftTitle([g(s)], false, false), "Tu regalo sale al confirmar tu pago", s);
    assert.match(G.giftTitle([g(s)], false), /Estamos enviando/, s);
  }
  assert.match(G.giftTitle([g("waiting_friendship")], false, false), /sale solo/);
  const item = (name, late, state = "waiting") => ({ name, state, ...(late ? { late } : {}) });
  for (const s of ["not_added", "pending_acceptance", "waiting_friendship"]) {
    const past = g(s, { items: [item("Pico", true)] });
    assert.deepEqual([G.tooLate(past), G.mustAdd([past]), G.tooLate(g(s))], [true, false, false], s);
    assert.match(G.giftTitle([past], false), /Ya no hay tiempo/, s);
  }
  const mixed = g("not_added", { items: [item("Pico", true), item("Traje")] });
  assert.deepEqual([G.tooLate(mixed), G.mustAdd([mixed])], [false, true], "uno ya no llega, pero el otro sí: sigue viendo qué cuenta agregar");
  assert.equal(G.giftTitle([{ ...mixed, status: "waiting_friendship" }], false), "Tu regalo sale solo", "en singular: solo uno");
  assert.ok(G.tooLate(g("not_added", { items: [item("Pico", true), item("Traje", false, "sent")] })));
});

test("«Ya la agregué» sin respuesta clara no borra las cuentas que tenía que agregar", () => {
  const g = (status, player = "Ana", state = "waiting") => ({ player, platform: "epic", status, message: "", readyAt: null, accounts: [], addBefore: null, items: [{ name: "Pico", state }] });
  for (const after of [[], [g("checking")], [g("unknown")]]) assert.ok(G.lostTrack([g("not_added")], after));
  assert.ok(G.lostTrack([g("not_added"), g("not_added", "Beto")], [g("not_added")]), "falta uno");
  assert.ok(!G.lostTrack([g("not_added")], [g("waiting_friendship", "AnaCorregida")]), "el equipo corrigió el usuario");
  assert.ok(G.lostTrack([g("not_added")], [g("unknown", "ana")]), "el mismo, en minúsculas");
  assert.ok(!G.lostTrack([g("not_added")], [g("pending_acceptance")]));
  assert.ok(!G.lostTrack([g("not_added")], [g("checking", "Ana", "sent")]), "ya salió");
  assert.ok(!G.lostTrack([g("checking")], []) && !G.lostTrack(null, []));
});

test("si están apagados se sabe con una sola pregunta, sin nombre", async () => {
  const real = globalThis.fetch, sent = [];
  try {
    globalThis.fetch = async (u, o) => { sent.push(JSON.parse(o.body)); return Response.json({ success: true, enabled: true, status: "format" }); };
    await G.checkGift({ player: "", platform: "epic", offers: [] });
    assert.equal(G.giftsPower(), true);
    await G.learnPower();
    assert.equal(sent.length, 1, "lo que ya se sabe no se vuelve a preguntar");
    globalThis.fetch = async () => Response.json({ success: true, enabled: false });
    await G.checkGift({ player: "Ana", platform: "epic", offers: [SHOP] });
    assert.equal(G.giftsPower(), false);
  } finally { globalThis.fetch = real; }
});

test("la plataforma viaja con el regalo y no se cuela en los datos generales del pedido", () => {
  const item = (o) => ({ slug: SHOP, name: "Pico", img: "", price: 10.4, priceOld: 10.4, region: "Global", format: "", tabLabel: "Tienda", quantity: 1, ...o });
  const pay = (items) => ({ method: "yape", contact: { name: "Ana", email: "a@b.pe", phone: "" }, items, total: 1, number: "1", key: "k", at: 0 });
  const { order } = buildOrder(pay([item({ orderData: { user: "Ana PSN", platform: "playstation" } }), item({ slug: "pokecoins-600", tabLabel: "PokéCoins", orderData: { user: "x", platform: "ptc" } })]), null, "ES");
  assert.deepEqual(order.items[0].details, { gameName: "Ana PSN", platform: "PlayStation" });
  assert.equal(order.formData.platform, "Central de Entrenadores Pokémon");
  assert.equal(order.formData.epicUser, "Ana PSN");
  assert.deepEqual(buildOrder(pay([item({ orderData: { user: "Ana" } })]), null, "ES").order.items[0].details, { gameName: "Ana" }, "apagados: como siempre");
  assert.deepEqual(itemDetails(item({ orderData: { user: "Ana PSN", platform: "playstation" } }), false), [{ label: "Usuario de PlayStation", value: "Ana PSN" }]);
  assert.deepEqual(itemDetails(item({ orderData: { user: "Ana" } }), false), [{ label: "Usuario de Epic Games", value: "Ana" }]);
});

test("el panel distingue el regalo que espera las 48 h del que necesita ayuda", () => {
  const o = (auto, extra = {}) => ({ status: "procesando", auto, items: [], ...extra });
  const wait = o([row({ gift: { friend: "waiting_friendship" } })]);
  assert.equal(A.autoStage(wait, NOW), "waiting");
  assert.equal(A.needsHands(wait, NOW), false, "no hay nada que hacer: no se pone en rojo");
  assert.match(A.autoTag(wait, NOW).text, /\w/);
  const mixed = o([row({ gift: { friend: "waiting_friendship" } })], { items: [{ itemId: 1 }, { itemId: 2 }] });
  assert.ok(A.needsHands(mixed, NOW) && A.autoTag(mixed, NOW) === null, "con un pase a mano, la lista dice «Por entregar»");
  for (const [r, stage] of [[{ status: "held" }, "stuck"], [{ status: "failed" }, "stuck"], [{ status: "sending" }, "running"], [{ status: "completed" }, null]]) assert.equal(A.autoStage(o([row(r)]), NOW), stage, r.status);
  assert.equal(A.autoStage({ ...wait, giftOff: true }, NOW), "stuck", "sin clave nadie lo sigue");
  assert.equal(A.autoStage({ ...wait, autoOff: true }, NOW), "waiting", "la clave de EyadStore no tiene que ver");
  assert.equal(A.giftLabel(row({ status: "held", gift: { check: true } })).tone, "danger");
  assert.notEqual(A.giftLabel(row({ status: "held", gift: { stop: true } })).text, A.giftLabel(row({ status: "held" })).text);
});

test("sin respuesta del panel, o sin tiempo para la amistad, el pedido vuelve a la lista del equipo", () => {
  const o = (r) => ({ status: "procesando", auto: [row(r)], items: [{ itemId: 1 }] });
  assert.equal(A.autoStage(o({ status: "sending", gift: { lostAt: iso(-1) } }), NOW), "slow");
  assert.equal(A.autoStage(o({ status: "sending", gift: { lostAt: null } }), NOW), "running");
  const late = o({ gift: { friend: "not_added", leaves: iso(40) } });
  assert.equal(A.autoStage(late, NOW), "stuck"); assert.ok(A.needsHands(late, NOW) && A.autoIsGift(late, NOW));
  for (const gift of [{ friend: "pending_acceptance", leaves: iso(40) }, { friend: "waiting_friendship", leaves: iso(40), readyAt: iso(47) }]) assert.equal(A.autoStage(o({ gift }), NOW), "stuck", "nos agregó tarde: " + gift.friend);
  for (const gift of [{ friend: "waiting_friendship", leaves: iso(40), readyAt: iso(30) }, { friend: "not_added", leaves: iso(60) }, { friend: "not_added" }, { friend: "waiting_friendship", leaves: iso(40) }]) assert.equal(A.autoStage(o({ gift }), NOW), "waiting", JSON.stringify(gift));
});

test("el registro de actividad no dice «se detuvo» si no se pudo", () => {
  const text = (status) => auditText({ action: "gifts.stop", detail: { order: 1, status } }).text;
  assert.match(text(["held"]), /se detuvo/i); assert.match(text(["completed"]), /ya se había enviado/); assert.match(text(["processing"]), /sin confirmar/);
});

test("antes de confirmar el pago se ve a quién va cada regalo, junto a las recargas", () => {
  const items = [{ itemId: 1, name: "Pico", quantity: 1, price: 10.4, slug: SHOP }, { itemId: 2, name: "240 Tokens", quantity: 1, price: 12, slug: "tokens-240" }, { itemId: 3, name: "Pase", quantity: 1, price: 22, slug: "pase-batalla" }];
  const gift = { item: 1, game: "fngift", uid: "Ana PSN", server: "psn", raw: "Ana PSN" }, buy = { item: 2, game: "hok", uid: "123456789", server: null, raw: "123456789" };
  const only = A.autoConfirmNote({ autoReady: 1, autoTargets: [gift], items: [items[0]] });
  assert.match(only, /Pico → .*Ana PSN/); assert.match(only, /PlayStation/); assert.doesNotMatch(only, /se compra/);
  const both = A.autoConfirmNote({ autoReady: 2, autoTargets: [gift, buy], items });
  assert.match(both, /240 Tokens → ID 123456789/); assert.match(both, /Pico → /);
  assert.match(A.autoConfirmNote({ autoReady: 1, autoTargets: [{ ...gift, uid: null, raw: "?" }], items: [items[0]] }), /no es válido/);
});

test("el servidor pregunta antes de tocar un regalo: solo se acepta una pregunta completa", () => {
  assert.deepEqual(A.giftAskOf({ code: "GIFT_ASK", ask: "gift_sent", title: "T", error: "E", confirm: "C" }), { ask: "gift_sent", title: "T", error: "E", confirm: "C" });
  for (const bad of [null, {}, { code: "OTRO", ask: "gift_sent" }, { code: "GIFT_ASK" }]) assert.equal(A.giftAskOf(bad), null);
});

test("las horas van en hora de Perú, iguales que en los mensajes del servidor", async (t) => {
  const plain = (s) => s.replace(/\u00a0/g, " "); // «p. m.» no se separa de su hora
  assert.equal(plain(limaWhen("2026-12-25T18:15:00Z", false, NOW)), "mañana a la 1:15 p. m.");
  assert.equal(plain(limaWhen("2026-12-25T04:59:00Z", false, NOW)), "hoy a las 11:59 p. m.");
  assert.equal(plain(limaWhen("2026-12-27T00:00:00Z", true, NOW)), "on Saturday, December 26 at 7:00 PM");
  assert.equal(limaWhen("nada", false, NOW), "");
  const back = new URL("../../back-kidstore-main/src/lib/giftRules.js", import.meta.url);
  if (!existsSync(back)) return t.skip("sin el servidor al lado");
  process.env.DATABASE_URL ??= "postgresql://nadie@127.0.0.1:1/nada";
  const { readFileSync } = await import("node:fs"), src = readFileSync(back, "utf8");
  const fn = src.slice(src.indexOf("export function limaWhen")).split(/\n}\n/)[0] + "\n}";
  const head = [...src.matchAll(/^const (?:DAY|LIMA|DAYS|MONTHS|WEEK|H)\b[\s\S]*?;\n(?=\S|\n)/gm)].map((m) => m[0]).join("");
  const theirs = new Function(`${head}${fn.replace("export ", "")}; return limaWhen;`)();
  for (const at of ["2026-12-25T18:15:00Z", "2026-12-24T21:00:00Z", "2026-12-24T03:00:00Z", "2026-12-31T00:00:00Z"]) {
    assert.equal(plain(limaWhen(at, false, NOW)), plain(theirs(at, "ES", NOW)), at);
    assert.equal(plain(limaWhen(at, true, NOW)), plain(theirs(at, "EN", NOW)), at);
  }
});
