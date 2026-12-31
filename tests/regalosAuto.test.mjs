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

test("ya lo tiene, ya va en camino o no acepta regalos: se dice eso, y no «no alcanza a llegarte»", () => {
  const v = (reason) => ({ id: "a", name: "Pico", ok: false, reason, leavesAt: iso(90), from: null });
  for (const EN of [false, true]) {
    for (const reason of ["owned", "coming", "off"]) {
      const all = [G.lateTitle(v(reason), EN, "Pico"), G.lateReason(v(reason), EN), G.lateShort(v(reason), EN), G.lateBlock(v(reason), "Pico", EN)].join(" ");
      assert.doesNotMatch(all, /no alcanza|in time|48/, reason); assert.doesNotMatch(all, EN ? /cuenta|regalo/ : /account|gift/, reason);
    }
    assert.match(G.lateTitle(v("leaves"), EN), EN ? /^This item can't reach/ : /^Este objeto no alcanza/);
  }
  assert.equal(G.lateBlock(v("owned"), "Pico", false), "«Pico» ya está en esa cuenta. Quítalo del carrito para continuar.");
  assert.equal(G.lateBlock(v("off"), "Pico", false), "Esa cuenta no acepta regalos. Actívalos y vuelve a comprobar, o cambia el usuario.");
});

test("la cuenta que agregó está llena: ve a cuáles agregar, y no «la aceptamos en unos minutos»", () => {
  const open = { status: "pending_acceptance" }, full = { ...open, accounts: ["K1", "K2"] };
  assert.ok(!G.needsAdd(open) && G.needsAdd(full) && G.needsAdd({ status: "not_added" }) && !G.needsAdd({ status: "unknown", accounts: ["K1"] }));
  assert.match(G.giftSays(full, true).text, /full friend list/); assert.match(G.giftSays(open, true).text, /accept it in a few minutes/);
  const g = { player: "Ana", platform: "epic", message: "", readyAt: null, addBefore: null, items: [{ name: "Pico", state: "waiting" }], ...full };
  assert.ok(G.mustAdd([g])); assert.match(G.giftTitle([g], false), /Agrega a una/);
});

test("los envíos detenidos: se le dice que va a tardar, sin frenar la compra ni contarle por qué", () => {
  for (const EN of [false, true]) {
    const buy = G.giftSays({ status: "unavailable_api", slow: true }, EN), paid = G.giftSays({ status: "unknown", slow: true }, EN, true);
    assert.match(buy.text + buy.more, EN ? /longer than usual.*buy anyway/ : /más de lo normal.*Puedes comprar igual/); assert.match(paid.text, EN ? /payment is confirmed/ : /pago está confirmado/);
    assert.doesNotMatch(Object.values({ ...buy, ...paid }).join(" "), /panel|servidor|server|pavos/i);
    const g = { player: "Ana", platform: "epic", status: "checking", message: "", readyAt: null, accounts: [], addBefore: null, items: [{ name: "Pico", state: "waiting" }] };
    assert.match(G.giftTitle([{ ...g, slow: true }], EN), EN ? /longer than usual/ : /va a tardar/); assert.match(G.giftTitle([g], EN), EN ? /We're sending/ : /Estamos enviando/);
  }
  assert.ok(!G.mustRead({ status: "unavailable_api", slow: true }));
  assert.match(G.giftSays({ status: "unavailable_api" }, false).text, /no pudimos comprobar/);
});

test("volver a comprobar sin respuesta no borra lo que se sabía, pero sí cuenta que ya acepta regalos", () => {
  const v = (id, reason) => ({ id, name: id, ok: !reason, reason, leavesAt: null, from: null }), had = { status: "ready", items: [v("a", "off"), v("b", "owned")] };
  const lost = G.keepKnown(had, { status: "unavailable_api" }, true);
  assert.deepEqual([lost.status, lost.wait, lost.items.map((i) => i.reason)], ["ready", 15, ["off", "owned"]], "el botón pide un momento en vez de no decir nada");
  assert.deepEqual(G.keepKnown(had, { status: "unknown", items: [v("a"), v("b")] }, true).items.map((i) => i.reason), [undefined, "owned"]);
  assert.equal(G.keepKnown(had, { status: "unknown" }, false).wait, undefined);
});

test("ya lo tiene, con más regalos para el mismo jugador: no se le dice que cambie el usuario de todos", () => {
  const v = { id: "a", name: "Pico", ok: false, reason: "owned", leavesAt: null, from: null };
  assert.match(G.lateReason(v, false), /cambia el usuario/); assert.match(G.lateReason(v, false, true), /Quítalo y, si es para otra persona, agrégalo otra vez/); assert.match(G.lateReason(v, true, true), /add it again/);
});

test("antes de pagar se lee el aviso que toca: uno tapado o distinto del que ya vio no cuenta como leído", () => {
  const v = (id, reason) => ({ id, name: id, ok: !reason, reason, leavesAt: null, from: null }), add = { status: "not_added", accounts: ["K1"] };
  assert.equal(G.noticeKey({ ...add, items: [v("a", "off")] }, ["a"]), "", "«no acepta regalos» tapa a quién agregar");
  assert.ok(G.noticeKey({ ...add, items: [v("a")] }, ["a"]));
  assert.equal(G.noticeKey({ ...add, items: [v("a", "leaves")] }, ["a"]), ""); assert.ok(G.noticeKey({ ...add, items: [v("a", "leaves"), v("b")] }, ["a", "b"]));
  assert.notEqual(G.noticeKey({ status: "pending_acceptance" }, ["a"]), G.noticeKey({ status: "pending_acceptance", accounts: ["K1"] }, ["a"]), "«la aceptamos» y «agrega otra» no son el mismo aviso");
  for (const a of [null, undefined, { status: "ready" }, { status: "unknown" }]) assert.equal(G.noticeKey(a, ["a"]), "");
});

test("va con otro que espera la amistad, pero este sale ya: no es «ya no da tiempo»", () => {
  const gift = { friend: "waiting_friendship", leaves: iso(12), readyAt: iso(15) }, o = (g) => ({ status: "procesando", auto: [row({ gift: g })], items: [{ itemId: 1 }] });
  assert.equal(A.autoStage(o(gift), NOW), "stuck"); assert.equal(A.autoStage(o({ ...gift, goes: true }), NOW), "waiting");
});

test("amigos, pero sin poder enviar: solo se habla del límite del día cuando es eso", () => {
  for (const EN of [false, true]) {
    assert.match(G.giftSays({ status: "unavailable", readyAt: iso(9) }, EN).text, EN ? /5 gifts every 24 hours/ : /5 regalos cada 24 horas/);
    for (const paid of [false, true]) assert.match(G.giftSays({ status: "unavailable", message: "Ahora no podemos.", readyAt: new Date(Date.now() + 9 * 3_600_000).toISOString() }, EN, paid).more, EN ? /nother one frees up .*\d:\d\d\s.M \(Peru time\)/ : /e libera otro .*\d:\d\d\s.\.\sm\. \(hora de Perú\)/);
    assert.doesNotMatch(Object.values(G.giftSays({ status: "unavailable", readyAt: null }, EN)).join(" "), EN ? /24 hours|frees up/ : /24 horas|libera/);
  }
});

test("tiene pocos bots: se le recomienda agregar más, antes y después de pagar", () => {
  const at = iso(9);
  for (const EN of [false, true]) for (const status of ["ready", "waiting_friendship", "pending_acceptance", "unavailable"]) {
    assert.match(G.botsTip({ status, added: 1 }, EN), EN ? /^You only have 1 of our \d+ bots/ : /^Solo tienes 1 de nuestros \d+ bots/);
    assert.match(G.botsTip({ status, added: 3 }, EN), EN ? /^You have 3/ : /^Tienes 3/);
    for (const added of [undefined, 0, 5, 12]) assert.equal(G.botsTip({ status, added }, EN), null);
  }
  // Le toca agregar a otra cuenta, o no se sabe: eso ya se le dice aparte.
  for (const a of [{ status: "pending_acceptance", accounts: ["K1"], added: 1 }, { status: "not_added", added: 0 }, { status: "unknown", added: 1 }]) assert.equal(G.botsTip(a, false), null);
  assert.doesNotMatch(G.giftSays({ status: "unavailable", readyAt: at, added: 1 }, false).text, /pavos|recarg/);
});

test("al regalo le falta algo del dueño: es una tarea cuando ya tendría que salir, no mientras corren las 48 h", () => {
  const o = (gift) => ({ status: "procesando", items: [{ itemId: 1 }], auto: [row({ gift })] }), owner = "recargar 800 pavos en Tienda1";
  assert.equal(A.autoStage(o({ friend: "unavailable", owner }), NOW), "stuck");
  assert.ok(A.needsHands(o({ friend: "unavailable", owner }), NOW) && A.autoIsGift(o({ friend: "unavailable", owner }), NOW));
  assert.equal(A.giftLabel(row({ gift: { friend: "unavailable", owner } })).text, "Te toca a ti");
  for (const friend of ["waiting_friendship", "pending_acceptance", "not_added"]) assert.equal(A.autoStage(o({ friend, owner, readyAt: iso(30) }), NOW), "waiting", friend);
  assert.equal(A.autoStage(o({ friend: "unavailable", owner: null }), NOW), "waiting", "sin cupo hoy: sale solo");
});

test("el mensaje de la API se muestra tal cual en español; en inglés, el nuestro", () => {
  // «unavailable» no: el suyo no dice por qué ni la hora. Salvo que una parte sí salga ya.
  const part = "Podemos enviarte una parte ahora y el resto en 5 h.";
  assert.equal(G.giftSays({ status: "unavailable", message: part, readyAt: iso(5) }, false).text, part);
  for (const status of ["ready", "waiting_friendship", "pending_acceptance", "not_added"]) {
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
    assert.match(G.giftTitle([g(s)], false), s === "unavailable" ? /^Tu regalo sigue en la cola$/ : /Estamos enviando/, s);
  }
  assert.equal(G.giftTitle([g("unavailable")], true), "Your gift is still in line");
  assert.equal(G.giftTitle([g("unavailable", { items: [{ name: "Pico", state: "sent" }, { name: "Traje", state: "waiting" }] })], false), "Tu regalo sigue en la cola", "solo cuenta lo que falta");
  assert.match(G.giftTitle([g("unavailable", { message: "Podemos enviarte una parte ahora y el resto después." })], false), /Estamos enviando/);
  assert.match(G.giftTitle([g("waiting_friendship")], false, false), /sale solo/);
  const busy = g("unavailable", { readyAt: new Date(Date.now() + 20 * 3600_000).toISOString() });
  assert.equal(G.giftTitle([busy], false, false), "Tu regalo espera un envío libre"); assert.deepEqual([G.inLine(busy), G.inLine(g("unavailable", { slotLate: true })), G.inLine(g("unavailable")), G.inLine(g("ready"))], [true, true, false, false]);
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
  // Tu panel caído: aún no se pudo pedir. `since` se renueva en cada intento; cuenta desde cuándo no contesta.
  const down = (h) => ({ status: "queued", since: iso(-3), gift: { since: iso(0), lostAt: iso(h) } });
  assert.deepEqual([A.autoStage(o(down(-1)), NOW), A.autoStage(o(down(0)), NOW)], ["slow", "running"]);
  assert.equal(A.giftLabel(row(down(-1))).text, "Esperando a tu panel"); assert.equal(A.giftLabel(row({ status: "queued" })).text, "Pidiéndolo…");
  // Contesta, pero tiene detenidos los envíos: tampoco «se está enviando solo».
  const held = { gift: { friend: "ready", goes: true, slowAt: iso(0) } };
  assert.deepEqual([A.autoStage(o(held), NOW), A.giftLabel(row(held)).text, A.needsHands(o(held), NOW)], ["slow", "Envíos detenidos en tu panel", true]);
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

test("ya son amigos y no hay envíos libres: se dice por qué, con su hora, y sin prometer lo que no llega", () => {
  const at = new Date(Date.now() + 20 * 3600_000).toISOString(), a = (extra = {}) => ({ status: "unavailable", message: "", readyAt: at, accounts: [], added: 1, ...extra });
  const all = (x, EN = false) => { const s = G.giftSays(x, EN); return `${s.text} ${s.more ?? ""}`; };
  assert.match(all(a()), /5 regalos cada 24 horas[\s\S]*libera otro/i); assert.match(all(a(), true), /5 gifts every 24 hours[\s\S]*frees up/i);
  const late = a({ readyAt: null, slotLate: true });
  assert.match(all(late), /podría irse de la tienda antes[\s\S]*te escribe por el chat/); assert.match(all(late, true), /could leave the shop before/);
  assert.equal(G.botsTip(late, false), null); assert.ok(G.botsTip(a(), false));
  const part = a({ message: "Podemos enviarte una parte ahora y el resto después." });
  assert.match(all(part), /una parte ahora[\s\S]*el resto puede salir desde/i); assert.match(all(part, true), /part of your order now[\s\S]*the rest can go out from/i);
  // Uno o varios, y con otro que todavía no cumple sus 48 h: igual que el chat.
  assert.match(all(a({ bots: 1 })), /el bot que agregaste no tiene envíos/); assert.match(all(a({ bots: 2, added: 2 })), /los bots que agregaste no tienen envíos/); assert.match(all(a({ bots: 1, added: 3 })), /el bot que cumplió sus 48 horas no tiene envíos/);
  assert.match(all(a({ bots: 1, added: 3 }), true), /the bot past its 48 hours has no gifts left/); assert.match(all(a({ bots: 1, readyAt: null })), /El bot que agregaste no puede enviarlo/);
  // Sale antes con otro de los que agregó: ya son amigos, no se le habla de «48 horas de amistad» como si no lo fueran.
  const y = a({ status: "waiting_friendship", bots: 1, added: 2 });
  assert.match(all(y), /el bot que cumplió sus 48 horas no puede enviarlo ahora: otro de los que agregaste[\s\S]*tu regalo puede salir/i); assert.match(all(y, true), /another one you added/); assert.doesNotMatch(all(y), /Ya casi/);
  assert.match(all({ ...y, bots: 0, added: 1 }), /Ya casi/);
  const v = { id: "x", name: "Pico", ok: false, reason: "slots", leavesAt: new Date(Date.now() + 6 * 3600_000).toISOString(), from: at };
  assert.match(G.lateReason(v, false), /antes de que se libere otro envío para ti/); assert.match(G.lateReason(v, true), /before another gift frees up for you/); assert.doesNotMatch(G.lateReason(v, false), /48 h/);
});

test("panel: sin un envío libre antes de que salga de la tienda, le toca al equipo", () => {
  const h = (n) => new Date(Date.now() + n * 3600_000).toISOString();
  const row = (gift) => ({ id: 1, item: 1, game: A.GIFT_GAME, status: "processing", since: h(-1), gift: { friend: "unavailable", ...gift } });
  const o = (r) => ({ status: "procesando", items: [{ itemId: 1 }], auto: [r] }), late = row({ readyAt: h(20), leaves: h(6), slotLate: true });
  assert.equal(A.autoStage(o(late), Date.now()), "stuck"); assert.equal(A.giftLabel(late).text, "Sin envíos a tiempo");
  assert.notEqual(A.giftLabel(row({ readyAt: h(20), leaves: h(60) })).text, "Sin envíos a tiempo");
});

test("nada le puede llegar: se muestra lo que dice el panel de regalos (en inglés, nuestro texto)", () => {
  const v = (id, ok, reason) => ({ id, name: id, ok, reason, leavesAt: iso(5), from: null }), message = "Ese objeto sale de la tienda de Fortnite antes de que podamos enviártelo.";
  const a = { status: "ready", message, items: [v("a", false, "slots"), v("b", false, "leaves")] };
  assert.equal(G.noneSays(a, ["a"], false), message); assert.equal(G.noneSays(a, ["a", "b"], false), message); assert.equal(G.noneSays(a, ["a"], true), "");
  // Algo sí le llega, no lo dijo, o todavía no se sabe: ese mensaje no va.
  assert.equal(G.noneSays({ ...a, items: [v("a", false, "slots"), v("b", true)] }, ["a", "b"], false), ""); assert.equal(G.noneSays({ ...a, message: "" }, ["a"], false), "");
  assert.equal(G.noneSays(null, ["a"], false), ""); assert.equal(G.noneSays(a, [], false), "");
  // «Una parte ahora y el resto en 20 h»: el resto es justo el que tiene que quitar.
  const part = { status: "unavailable", message: "Podemos enviarte una parte ahora y el resto en 20 h 5 min.", items: [v("a", false, "slots"), v("b", true)] };
  assert.ok(G.partIsLate(part, ["a", "b"])); assert.ok(!G.partIsLate(part, ["b"])); assert.ok(!G.partIsLate({ ...part, message: "¡Todo listo!" }, ["a", "b"])); assert.ok(!G.partIsLate({ ...part, items: [v("a", false, "owned"), v("b", true)] }, ["a", "b"]));
});

test("cumple las 48 horas pero su bot no tiene un envío libre hasta más tarde: la hora es la del panel y no se dice que falten las 48 horas", () => {
  const at = new Date(Date.now() + 30 * 3600_000).toISOString(), a = { status: "waiting_friendship", message: "", readyAt: at, bots: 0, added: 1, behind: true };
  const s = G.giftSays(a, false, true); assert.match(s.text, /se cumplen antes, pero el bot que agregaste todavía no tendrá un envío libre\. Fortnite permite 5 regalos/); assert.ok(s.more.includes(limaWhen(at))); assert.match(G.giftSays(a, true, true).text, /the bot you added won't have a gift left to send yet/);
  assert.match(G.giftSays({ ...a, added: 3 }, false, true).text, /los bots que agregaste todavía no tendrán/);
  assert.match(G.giftSays({ ...a, behind: undefined }, false, true).text, /Fortnite exige 48 horas/);
  assert.equal(A.giftLabel(row({ gift: { friend: "waiting_friendship", behind: true, readyAt: iso(30), leaves: iso(60) } })).text, "En la cola: van otros antes");
  assert.equal(A.giftLabel(row({ gift: { friend: "waiting_friendship", behind: true, code: "no_slots", readyAt: iso(30), leaves: iso(60) } })).text, "Esperando cupo de regalos");
});

test("varios regalos a horas distintas: la hora del aviso es la del primero", () => {
  const at = new Date(Date.now() + 5 * 3600_000).toISOString(), a = { status: "waiting_friendship", message: "", readyAt: at, bots: 0, added: 1 }, full = { ...a, status: "unavailable", bots: 1 };
  assert.match(G.giftSays(a, false, true, true).more, /^El primero sale solo /); assert.match(G.giftSays(a, true, true, true).more, /^The first one goes out /); assert.match(G.giftSays(a, false, true).more, /^Tu regalo sale solo /);
  assert.match(G.giftSays(full, false, true, true).more, /desde ahí puede salir el primero\.$/); assert.match(G.giftSays(full, false, true).more, /puede salir tu regalo\.$/);
  // Uno sale ya: esa hora es la del resto.
  const part = { ...a, message: "Podemos enviarte una parte ahora y el resto después, cuando se cumplan las 48 horas de amistad." };
  assert.equal(G.giftSays(part, false, true, true).text, part.message); assert.match(G.giftSays(part, false, true, true).more, /^El resto puede salir desde /); assert.match(G.giftSays(part, true, true, true).text, /part of your order now/);
});
