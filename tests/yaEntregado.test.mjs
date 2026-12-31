// «Ya lo entregué»: un pedido con algo a mano (pavos) y algo que sale solo (un regalo que espera sus 48 h). Datos inventados y
// sin red. Ejecutar: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { loadPage } from "./paginas.mjs";

Object.assign(process.env, { ADMIN_EMAIL: "prueba@example.com", ADMIN_PASSWORD: "clave-inventada-1", ADMIN_AUTH_SECRET: "s".repeat(40), ADMIN_SESSION_TOKEN: "t", NEXT_PUBLIC_API_URL: "http://back.test" });
delete process.env.ADMIN_TOTP_SECRET;
const A = await loadPage("lib/autoOrders.ts");
const { waitingList } = await loadPage("components/admin/panel/waiting.ts");
const { toOrder } = await loadPage("components/admin/panel/api.ts");
const { quickReplies } = await loadPage("components/admin/quickReplies.ts");
const { isTiktok } = await loadPage("components/admin/chat/tiktok.ts");
const { limaWhen } = await loadPage("lib/limaWhen.ts");
const { createElement: h } = createRequire(import.meta.url)("react"), { renderToStaticMarkup } = createRequire(import.meta.url)("react-dom/server");
globalThis.document ??= { activeElement: null };

const PACK = "v2:/0123456789abcdef0123456789abcdef";
const NOW = Date.now(), iso = (hours) => new Date(NOW + hours * 3_600_000).toISOString();
const plain = (s) => s.replace(/<[^>]+>/g, " ").replace(/&nbsp;|\u00a0/g, " ").replace(/\s+/g, " ").replace(/ ([.,:])/g, "$1");
const pavos = (o = {}) => ({ itemId: 1, slug: "pavos-800", name: "800 V-Bucks", price: 22.9, quantity: 1, details: { platform: "Epic Games" }, ...o });
const pack = (o = {}) => ({ itemId: 2, slug: PACK, name: "Lote de ejemplo", price: 26, quantity: 1, details: { gameName: "Ana" }, ...o });
const row = (o = {}) => ({ id: 9, item: 2, unit: 1, product: PACK, game: "fngift", status: "processing", reason: null, uid: "Ana", server: "epic", player: null, at: iso(-1), since: iso(-1), simulated: false, gift: { friend: "not_added", accounts: ["K1", "K2"], leaves: iso(70), next: iso(3) }, ...o });
const order = (o = {}) => ({
  dbId: "7", id: "8001", customerName: "Ana Pérez", email: "ana@example.com", status: "procesando", createdAt: iso(-2), updatedAt: iso(-1), chatLastAt: iso(-1), total: 48.9, currency: "PEN", paymentMethod: "yape",
  hasProof: true, chatUnread: 0, chatProblem: false, newProof: false, proofSeenIn: [], formData: {}, items: [pavos(), pack()], auto: [row()], autoTargets: [], ...o,
});
const done = () => order({ items: [pavos({ done: true }), pack()] });

/* ── Qué falta y a quién le toca ── */

test("marcados los pavos, el pedido deja de ser una tarea y pasa a «Regalo en espera»", () => {
  assert.ok(A.needsHands(order(), NOW)); assert.equal(A.autoTag(order(), NOW), null, "mientras falten los pavos, eso es lo que se ve");
  assert.deepEqual(waitingList([order()], NOW).map((w) => w.reason), ["entregar"]);
  assert.ok(!A.needsHands(done(), NOW)); assert.equal(A.autoTag(done(), NOW).text, "Regalo en espera");
  assert.deepEqual(waitingList([done()], NOW), []);
  // Si después el regalo no sale, sí vuelve a pedir algo.
  assert.deepEqual(waitingList([{ ...done(), auto: [row({ status: "held", reason: "x" })] }], NOW).map((w) => w.reason), ["recarga"]);
});

test("cada parte por su lado: a mano, sola o la que no salió", () => {
  const states = (o) => A.partsOf(o).map((p) => p.state), mixed = (o) => A.isMixed(A.partsOf(o));
  assert.deepEqual([states(order()), mixed(order())], [["hand", "auto"], true]);
  assert.deepEqual([states(done()), mixed(done())], [["auto"], false], "ya solo falta el regalo");
  const held = order({ auto: [row({ status: "held" })] }); assert.deepEqual([states(held), mixed(held)], [["hand", "stuck"], true]);
  const sent = order({ auto: [row({ status: "completed" })] }); assert.deepEqual([states(sent), mixed(sent)], [["hand"], false], "el regalo ya salió: se entrega como siempre");
  const plainOne = order({ auto: [] }); assert.ok(!mixed(plainOne), "sin nada automático, como siempre");
  const both = order({ auto: [row({ status: "held" }), row({ id: 8, item: 1, product: "pavos-800", status: "failed" })] }); assert.ok(!mixed(both));
  // Pasó a «Vía Cuenta»: la compra anulada era de otro producto y ahora va a mano.
  assert.deepEqual(states(order({ items: [pavos({ slug: "cuenta-1000-robux" })], auto: [row({ item: 1, product: "usuario-1000-robux", status: "cancelled" })] })), ["hand"]);
});

test("lo ya entregado no pide su cuenta ni sus atajos, y viene marcado del servidor", () => {
  const ids = (o) => quickReplies(o, "procesando").flatMap((g) => g.replies.map((r) => r.id));
  assert.ok(ids(order()).includes("acc-button")); assert.ok(!ids(done()).includes("acc-button") && ids(done()).includes("gift-48h"));
  const items = [{ id: "pavos-800", itemId: 1, name: "800 V-Bucks", price: 22.9, quantity: 1, done: true }, { id: "regalo-x", itemId: 2, name: "X", price: 26, quantity: 1, done: false }];
  assert.deepEqual(toOrder({ id: 7, orderId: 8001, status: "processing", createdAt: iso(0), items }).items.map((i) => i.done), [true, undefined]);
  const coins = { itemId: 3, slug: "tiktok-1000-monedas", name: "1.000 Monedas", quantity: 1 };
  assert.ok(isTiktok({ items: [coins] }) && !isTiktok({ items: [{ ...coins, done: true }, pack()] }));
  assert.deepEqual([A.undone([{ done: true }, { a: 1 }]), A.undone([{ done: true }])], [[{ a: 1 }], [{ done: true }]], "si no falta nada, cuenta todo");
});

/* ── La caja del regalo ── */

const GiftBox = (await loadPage("components/admin/GiftBox.tsx")).default, AutoBox = (await loadPage("components/admin/AutoBox.tsx")).default;
const box = (o, C = GiftBox) => renderToStaticMarkup(h(C, { order: o, status: o.status, now: NOW, onHand() {} }));

test("la caja ofrece «Ya lo entregué» y, después, dice qué se entregó y deja deshacerlo", () => {
  const before = plain(box(order())), after = plain(box(done()));
  assert.match(before, /No sale solo, va a mano: 800 V-Bucks\. Ya lo entregué/); assert.doesNotMatch(before, /Deshacer/);
  assert.match(after, /Ya entregaste: 800 V-Bucks\. Deshacer/); assert.doesNotMatch(after, /va a mano|Ya lo entregué/);
  // Con el pago sin confirmar no se ofrece.
  assert.doesNotMatch(box(order({ status: "verificar", auto: [] })), /Ya lo entregué/);
  // El Club con código se marca solo al enviarlo: ahí no va este botón. Junto a un regalo no puede elegir código: va con su cuenta.
  const club = order({ items: [{ itemId: 1, slug: "club-turquia", name: "Club de Fortnite", price: 19.9, quantity: 1 }, pack()] });
  for (const clubChoice of [null, "access"]) assert.match(box({ ...club, clubChoice }), /Ya lo entregué/); assert.doesNotMatch(box({ ...club, clubChoice: "code" }), /Ya lo entregué/);
});

test("cada cosa entregada se deshace por su lado, y el Club que ya fue con su código no", () => {
  const club = { itemId: 5, slug: "club-turquia", name: "Club de Fortnite", price: 19.9, quantity: 1, done: true }, o = order({ items: [club, pavos({ done: true }), pack()] });
  const says = (x) => plain(box({ ...o, ...x }));
  assert.match(says({}), /Ya entregaste: Club de Fortnite · Global\. Deshacer Ya entregaste: 800 V-Bucks\. Deshacer/);
  assert.match(says({ clubCodeSent: true }), /Ya entregaste: Club de Fortnite · Global\. Ya entregaste: 800 V-Bucks\. Deshacer/);
  assert.equal(says({ clubCodeSent: true, clubChoice: "access" }).match(/Deshacer/g).length, 2, "después del código pidió que lo activemos nosotros");
});

test("el Club va con código solo si puede elegirlo o ya lo eligió", async () => {
  const { clubGoesByCode: by } = await loadPage("lib/club.ts"), C = "club-turquia";
  assert.deepEqual([by([C]), by([C], "code"), by([C], "access"), by([C, "tokens-240"]), by([C, "pavos-800"]), by([C, PACK]), by([C, PACK], "code")], [true, true, false, true, false, false, true]);
});

test("con recargas en el mismo pedido, el botón sale una sola vez", () => {
  const coins = { itemId: 3, slug: "tokens-240", name: "240 Tokens", price: 12.9, quantity: 1 }, buy = row({ id: 5, item: 3, product: "tokens-240", game: "hok", gift: null });
  const s = plain(box(order({ items: [pavos(), pack(), coins], auto: [row(), buy] }), AutoBox));
  assert.equal(s.match(/Ya lo entregué/g).length, 1); assert.match(s, /No se compra solo, va a mano: 800 V-Bucks\./);
});

test("si no nos agregó no se inventa una hora: se dice hasta cuándo puede hacerlo", () => {
  const says = (gift) => plain(box(order({ auto: [row({ gift })] })));
  const none = says({ friend: "not_added", accounts: ["K1"], leaves: iso(70), next: iso(3) });
  assert.match(none, /Tiene que agregar a K1: ya se lo dijimos en el chat\. Sale solo a las 48 h de que nos agregue\./);
  assert.ok(none.includes(`tiene hasta ${plain(limaWhen(iso(22)))}`), none); assert.ok(!none.includes(plain(limaWhen(iso(3)))), "esa hora es la de la próxima revisión");
  assert.doesNotMatch(says({ friend: "not_added", accounts: ["K1"], next: iso(3) }), /tiene hasta|Sale solo (hoy|mañana|el)/);
  // Con la amistad corriendo, la hora es la de verdad; si ya puede salir, la del próximo intento.
  assert.ok(says({ friend: "waiting_friendship", readyAt: iso(40), next: iso(3), leaves: iso(90) }).includes(`Sale solo ${plain(limaWhen(iso(40)))}`));
  assert.doesNotMatch(says({ friend: "waiting_friendship", next: iso(3) }), /Sale solo/);
  // El panel repasa su motivo cada 5 minutos: si ya hay una hora que alcanza, su «sale de la tienda antes» no se repite.
  const old = (h) => plain(box(order({ auto: [{ ...row({ gift: { friend: "waiting_friendship", readyAt: iso(h), leaves: iso(50) } }), reason: "Faltan horas de amistad. Ojo: el objeto sale de la tienda antes; se hará un último intento unos minutos antes." }] })));
  assert.match(old(40), /Faltan horas de amistad\. Sale solo/); assert.doesNotMatch(old(40), /Ojo:/);
  assert.ok(says({ friend: "waiting_friendship", goes: true, readyAt: iso(40), next: iso(3) }).includes(`Sale solo ${plain(limaWhen(iso(3)))}`));
});

/* ── La ventana de la entrega ── */

const S = await loadPage("components/admin/chat/Sheets.tsx");
const shot = (id) => ({ id, data: "data:image/jpeg;base64,AA", preview: "data:image/jpeg;base64,AA" });
const sheet = (o, more = {}) => {
  const shots = { shots: more.shots ?? [], error: "", add() {}, remove() {}, reset() {}, setError() {} };
  return renderToStaticMarkup(h(S.DeliverSheet, { busy: false, error: "", onClose() {}, onStatus() {}, onPart() {}, onAll() {}, warnings: [], what: [], wide: true, dragging: false, linkSent: false, byCode: false, clubWarning: null, order: o, pieces: A.partsOf(o), ...more, shots }));
};
const main = (s) => { const b = [...s.matchAll(/<button([^>]*)class="btn btn-(?:success|danger)"[^>]*>(.*?)<\/button>/g)].at(-1); return [plain(b[2]).trim(), !/disabled=""/.test(b[1])]; };

test("la ventana trae marcado lo que va a mano, el regalo no se puede marcar y acepta capturas", () => {
  const s = sheet(order());
  assert.equal(s.match(/type="checkbox"/g).length, 1); assert.equal(s.match(/type="checkbox"[^>]*checked=""/g).length, 1);
  assert.match(plain(s), /¿Qué ya le entregaste\? 800 V-Bucks Inicia sesión con: Epic Games Lote de ejemplo Sale solo: no hay que marcarlo\./);
  assert.match(plain(s), /sigue en curso y pasa solo a Entregado cuando salga lo que falta/); assert.match(s, /Subir capturas de la entrega/);
  assert.deepEqual(main(s), ["Marcar entregado sin captura", true]);
  assert.deepEqual(main(sheet(order(), { shots: [shot(1), shot(2)] })), ["Marcar entregado con 2 capturas", true]);
  assert.match(plain(s), /¿También le diste a mano lo que sale solo\? Entregar el pedido completo/);
  assert.doesNotMatch(sheet(order({ auto: [row({ status: "held" })] })), /Entregar el pedido completo/);
});

test("lo que no salió solo se puede marcar, pero no viene marcado; sin nada marcado no se envía", () => {
  const s = sheet(order({ auto: [row({ status: "held" })] }));
  assert.equal(s.match(/type="checkbox"/g).length, 2); assert.equal(s.match(/checked=""/g).length, 1); assert.match(plain(s), /No salió solo: márcalo si ya se lo diste tú/);
  const club = order({ items: [{ itemId: 1, slug: "club-turquia", name: "Club de Fortnite", quantity: 1 }, pack()] });
  assert.deepEqual(main(sheet(club, { clubByCode: true })), ["Marca qué entregaste", false]); assert.match(plain(sheet(club, { clubByCode: true })), /Se marca solo al enviarle su código/);
});

test("si el regalo ya no llega a tiempo, la ventana no promete que sale solo", () => {
  const s = plain(sheet(order(), { gone: new Set([2]) }));
  assert.match(s, /Lote de ejemplo Ya no llega a tiempo: ofrécele otro o devuélvele su dinero\./); assert.match(s, /lleva un regalo que ya no llega a tiempo y te toca resolverlo/); assert.doesNotMatch(s, /Sale solo:|pasa solo a Entregado/);
});

test("al reembolsar se recuerda lo que ya se le entregó", () => {
  const shots = { shots: [], error: "", add() {}, remove() {}, reset() {}, setError() {} };
  const refund = (o) => plain(renderToStaticMarkup(h(S.RefundSheet, { busy: false, error: "", onClose() {}, onStatus() {}, shots, wide: true, dragging: false, codes: [], linkSent: false, entered: false, order: o })));
  assert.match(refund(done()), /Ya le entregaste 800 V-Bucks \(S\/ 22\.90\)\. Si devuelves solo lo que falta, cambia el monto\./); assert.doesNotMatch(refund(order()), /Ya le entregaste/);
  assert.match(refund({ ...done(), total: 13.9, currency: "USD", paymentMethod: "binance" }), /Ya le entregaste 800 V-Bucks \(aprox\. \$ 6\.51\)/, "los precios de los productos van en soles");
});

test("las casillas de TikTok y el link del Nitro salen solo si es eso lo que se entrega", () => {
  const coins = { itemId: 3, slug: "tiktok-1000-monedas", name: "1.000 Monedas", price: 45.9, quantity: 1, details: { gameName: "ana_perez" } };
  const t = sheet(order({ items: [coins, pack()] })); assert.match(t, /Quité mi tarjeta de esa cuenta/); assert.equal(main(t)[1], false);
  assert.doesNotMatch(sheet(order({ items: [{ ...coins, done: true }, pavos(), pack()] })), /Quité mi tarjeta/);
});

/* ── Lo que se le manda al servidor ── */

const { createAdminSession, ADMIN_COOKIE } = await loadPage("lib/adminSession.ts"), { POST } = await loadPage("app/api/admin-orders/[id]/done/route.ts");
async function hit(body, id = "7", cookie = `${ADMIN_COOKIE}=${createAdminSession("prueba@example.com").value}`) {
  const real = globalThis.fetch, calls = [];
  globalThis.fetch = async (url, init) => { calls.push({ path: String(url).replace("http://back.test", ""), body: JSON.parse(init.body) }); return Response.json({ success: true, delivered: false, left: ["X"] }); };
  try {
    const res = await POST(new Request("https://www.example.com/api/x", { method: "POST", headers: { "sec-fetch-site": "same-origin", "content-type": "application/json", ...(cookie ? { cookie } : {}) }, body: JSON.stringify(body) }), { params: Promise.resolve({ id }) });
    return { status: res.status, calls };
  } finally { globalThis.fetch = real; }
}
test("el proxy: solo con sesión, solo productos de verdad y solo los datos que tocan", async () => {
  assert.deepEqual([(await hit({ items: [1] }, "7", "")).status, (await hit({ items: [1] }, "7", "")).calls.length], [401, 0]);
  const images = [{ data: "data:image/jpeg;base64,AA" }];
  assert.deepEqual((await hit({ items: [1, 2], images, link: "https://discord.gift/x", tiktok: { account: true, card: 1, otro: 2 }, status: "delivered" })).calls,
    [{ path: "/admin/orders/7/done", body: { items: [1, 2], images, link: "https://discord.gift/x", tiktok: { account: true, card: false, session: false } } }]);
  assert.deepEqual((await hit({ items: [1], undo: true, images })).calls[0].body, { items: [1], undo: true });
  for (const [body, id] of [[{}], [{ items: [] }], [{ items: "1" }], [{ items: [1, "x"] }], [{ items: [-1] }], [{ items: [1] }, "1/../2"]]) {
    const r = await hit(body, id); assert.deepEqual([r.status, r.calls.length], [400, 0], JSON.stringify(body));
  }
});

test("al guardar, el panel vuelve a leer el pedido; con todo entregado, pasa a Entregado al instante", async () => {
  const { handOver } = await loadPage("components/admin/handOver.ts"), real = globalThis.fetch, said = [];
  globalThis.window = { dispatchEvent: (e) => said.push([e.type, e.detail?.ui ?? e.detail]) };
  const answer = (json, status = 200) => { globalThis.fetch = async () => Response.json(json, { status }); };
  try {
    answer({ success: true, delivered: false, left: ["Lote"] }); assert.deepEqual(await handOver("7", [1]), { delivered: false, left: ["Lote"] });
    answer({ success: true, delivered: true, left: [] }); assert.equal((await handOver("7", [1])).delivered, true);
    assert.deepEqual(said, [["ks:orders-reload", "7"], ["ks:order-status", "entregado"], ["ks:orders-reload", "7"]]);
    answer({ success: false, code: "AUTO_IN_PROGRESS", error: "«X» se está entregando solo." }, 409); assert.equal((await handOver("7", [2])).error, "«X» se está entregando solo."); assert.equal(said.length, 4);
    globalThis.fetch = async () => { throw new TypeError("red"); }; assert.match((await handOver("7", [1])).error, /No se pudo conectar/);
  } finally { globalThis.fetch = real; delete globalThis.window; }
});

/* ── La página del cliente y el registro ── */

test("el cliente ve «Entregado» en lo que ya tiene y no se le vuelve a pedir su cuenta", async () => {
  const { accessState, stillOpen } = await loadPage("components/orders/access.ts"), { default: OrderItems } = await loadPage("components/orders/OrderItems.tsx");
  const items = [{ id: "pavos-800", name: "800 V-Bucks", price: 22.9, quantity: 1, image: "", done: true }, { id: PACK, name: "Lote de ejemplo", price: 26, quantity: 1, image: "" }];
  assert.equal(accessState(stillOpen(items, "processing"), []).left, 0); assert.equal(accessState(stillOpen(items, "delivered"), []).accounts.length, 1);
  assert.deepEqual(stillOpen([items[0]], "processing"), [items[0]]);
  const draw = (status, EN = false) => plain(renderToStaticMarkup(h(OrderItems, { EN, status, order: { items, createdAt: iso(0), paymentMethod: "yape", total: 48.9, currency: "PEN" } })));
  assert.match(draw("processing"), /800 V-Bucks Entregado/); assert.equal(draw("processing").match(/Entregado/g).length, 1);
  assert.match(draw("processing", true), /800 V-Bucks Delivered/); assert.doesNotMatch(draw("delivered"), /Entregado/);
});

test("con la página abierta, el acceso que ya se borró deja de contar como enviado", async () => {
  const { mergeMessages, onlyStored } = await loadPage("lib/orderChat.ts"), { accessState } = await loadPage("components/orders/access.ts");
  const access = (id, item) => ({ id, from: "customer", kind: "access", accessAvailable: true, item, at: iso(0) }), list = [access(3, "1,380 RP · LAN"), { id: 4, from: "team", kind: "text", text: "x", at: iso(0) }];
  const seen = onlyStored(mergeMessages(list, []), []), rp = (server, more) => ({ id: "lol-1380-rp", name: "1,380 RP", details: { server }, ...more });
  assert.deepEqual([seen[0].accessAvailable, seen[1] === list[1]], [false, true]);
  assert.equal(accessState([rp("LAS")], list).left, 0, "así se daba por enviada la otra cuenta"); assert.equal(accessState([rp("LAS")], seen).left, 1);
  assert.equal(onlyStored(list, [3]), list, "sin cambios no se vuelve a dibujar"); assert.equal(onlyStored(list, undefined), list, "servidor de antes");
});

test("un acceso a nombre de algo ya entregado sigue valiendo para su cuenta, y el de otra cuenta no tapa el que falta", async () => {
  const { accessState, stillOpen } = await loadPage("components/orders/access.ts");
  const rp = { id: "lol-1380-rp", name: "1,380 RP", details: { server: "LAN" } }, crew = { id: "club-turquia", name: "Club de Fortnite", done: true }, v = { id: "pavos-800", name: "800 V-Bucks" };
  const sent = (item) => [{ id: 3, from: "customer", kind: "access", accessAvailable: true, item, at: iso(0) }];
  const left = (items, item) => { const s = accessState(stillOpen(items, "processing"), sent(item), items); return [s.left, s.open.map((a) => a.game)]; };
  assert.deepEqual(left([crew, rp], "Club de Fortnite"), [1, ["lol"]], "el del Club no es el de League of Legends");
  assert.deepEqual(left([{ ...v, done: true }, { ...crew, done: false }, rp], "800 V-Bucks"), [1, ["lol"]], "su Fortnite ya lo mandó");
  assert.deepEqual(left([crew, v], "Club de Fortnite"), [0, []], "es la misma cuenta");
});

test("con el código del Club ya enviado, la tarjeta del regalo recuerda canjearlo", async () => {
  const { buildStep } = await loadPage("components/orders/NextStep.tsx");
  const gifts = [{ player: "Ana", platform: "epic", status: "not_added", accounts: ["K1"], items: [{ name: "Lote", state: "waiting" }] }];
  const text = (clubSent, EN = false) => buildStep({ EN, isNew: false, closed: false, status: "processing", note: null, kind: "gift", mode: null, access: { accounts: [], open: [], left: 0 }, accessSent: false, canSendAccess: false, refund: null, refundShot: false, newProof: false, clubCode: false, clubSent, gifts, giftNode: null, bot: "K1" }).text;
  assert.match(text(false), /^Es lo único que falta\./); assert.match(text(true), /^Tu código del Club está en el chat: ya puedes canjearlo\. Te avisamos/); assert.match(text(true, true), /^Your Crew code is in the chat/);
});

test("en el registro se entiende qué se marcó y qué se deshizo", async () => {
  const { auditText } = await loadPage("lib/auditText.ts");
  assert.deepEqual(auditText({ action: "items_done", detail: { items: ["800 V-Bucks"], images: 2, orderId: 8001 } }), { kind: "order", text: "Pedido #8001: se marcó como ya entregado 800 V-Bucks", note: "Con 2 capturas" });
  assert.equal(auditText({ action: "items_undone", detail: { items: ["800 V-Bucks"], orderId: 8001 } }).text, "Pedido #8001: se deshizo la entrega de 800 V-Bucks");
});
