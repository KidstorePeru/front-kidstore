// «Comprar de nuevo»: los mismos datos, el precio de hoy, y nada que ya no se venda o que se compre una sola vez.
// Los pedidos de la prueba se arman con el código que los guarda de verdad (saveOrder). Ejecutar: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { loadPage as load } from "./paginas.mjs";

const { planAgain, canBuyAgain, keepAgain, takeAgain, ownItems, DIRECT } = await load("components/purchase/again.ts");
const { buildOrder } = await load("components/checkout/saveOrder.ts");
const { PLATFORM_LABELS } = await load("components/checkout/itemDetails.ts");
const { storeProducts } = await load("lib/storeProducts.ts");
const { currentOf } = await load("lib/cartRefresh.ts");
const { lineKey, lineToFix, sameLine } = await load("lib/cartLine.ts");
const { productGroup } = await load("lib/paymentProof.ts");
const { GAME_DEFS } = await load("components/game/gameBuyConfigs.tsx");
const { ALL_PLATFORMS } = await load("components/game/FortnitePurchaseParts.tsx");

const NOW = Date.UTC(2027, 1, 1), ES = { EN: false, overrides: {}, now: NOW }, EN = { ...ES, EN: true };
const SHOWN = ["gameName", "uid", "server", "platform"]; // lo que el servidor devuelve (orders.controller.js: SHOWN_DETAILS)

/** Una compra de antes, como la devuelve el servidor en «Mis pedidos». */
function past(slug, orderData, { quantity = 1, price = 1, tabLabel = "", format = "" } = {}) {
  const item = { slug, name: `Viejo ${slug}`, img: "/x.webp", price, priceOld: price, region: "", format, tabLabel, quantity, orderData };
  const [it] = buildOrder({ method: "yape", contact: { name: "Ana", email: "a@b.co", phone: "1" }, items: [item], total: price, number: "1", key: "k" }, null, "ES").order.items;
  return { ...it, details: it.details && Object.fromEntries(Object.entries(it.details).filter(([k]) => SHOWN.includes(k))) };
}
const plan1 = (item, ctx = ES) => planAgain([item], ctx)[0];

test("Vuelve con los mismos datos y el precio de hoy", () => {
  const cases = [
    ["pavos-800", { platform: "xbox" }], ["pavos-800-ua", { platform: "epic" }], ["lattices-500", { user: "1234567890" }, { tabLabel: "Lattices" }],
    ["pokecoins-550", { gameName: "AshPeru", platform: "ptc" }], ["cristales-60", { gameName: "Lumine", server: "América", platform: "hoyo" }],
    ["lunita-300-uid", { uid: "900123456", server: "SEA" }], ["lunita-300-cuenta", { gameName: "Rover", platform: "kuro" }],
    ["ml-86-diamantes", { uid: "12345678", server: "2345" }], ["cuenta-1000-robux", { gameName: "juan_123", platform: "google" }],
  ];
  const slugs = new Set(storeProducts(0).map((p) => p.slug));
  for (const [slug, data, extra] of cases) {
    const real = slug.replace(/-ua$/, "").replace(/-(cuenta|uid)$/, "");
    if (!slugs.has(real)) continue; // esa cantidad ya no existe en el catálogo
    const l = plan1(past(slug, data, { quantity: 2, ...extra }));
    assert.equal(l.kind, "cart", slug);
    assert.deepEqual(l.line.orderData, data, slug);
    assert.equal(l.line.slug, slug);
    assert.equal(l.line.quantity, 2);
    const today = currentOf(l.line, false, NOW);
    assert.equal(l.line.price, today.price, slug);
    assert.equal(l.line.name, today.name, slug);
    assert.ok(!l.line.name.startsWith("Viejo"));
    if (slug.startsWith("lattices")) assert.equal(l.line.tabLabel, "Lattices", "sin esto su UID se guardaría como otro dato");
  }
  assert.ok(cases.filter(([s]) => slugs.has(s.replace(/-ua$/, "").replace(/-(cuenta|uid)$/, ""))).length >= 6, "la prueba tiene que probar algo");
});

test("Lo que se arma pasa entero al pedido nuevo", () => {
  for (const [slug, data, extra] of [["pavos-800-ua", { platform: "epic" }], ["lattices-500", { user: "1234567890" }, { tabLabel: "Lattices" }], ["cristales-60", { gameName: "Lumine", server: "América", platform: "twitter" }]]) {
    const before = past(slug, data, extra), { line } = plan1(before);
    const again = past(line.slug, line.orderData, { tabLabel: line.tabLabel });
    assert.deepEqual(again.details, before.details, slug);
  }
});

test("Lo que va directo al pago exige los mismos datos que pide su página", () => {
  const checked = new Set();
  for (const def of Object.values(GAME_DEFS)) for (const g of def.groups) for (const method of def.defaults?.method ? ["cuenta", "uid"] : [null]) {
    const item = g.items[0], sel = { ...def.defaults, ...(method ? { method } : {}) };
    const plan = def.plan({ group: g.id, item, sel, EN: false, viaChat: true, tabs: [] });
    const group = productGroup(def.cart?.(item, sel, false)?.slug ?? item.slug), ask = DIRECT[group];
    if (!ask) continue;
    checked.add(group);
    assert.ok(!plan.confirm && plan.field?.key !== "link", `${group}: tiene requisitos o un enlace, no puede ir directo`);
    const chip = (key) => plan.chips.find((c) => c.key === key);
    const data = [plan.field?.key, (plan.zone || plan.server || chip("server")) && "server"].filter(Boolean);
    assert.deepEqual([...ask.data].sort(), data.sort(), group);
    assert.deepEqual(ask.signIn?.split(" "), chip("platform")?.options.map((o) => o.id), group);
  }
  // Las cuatro que tienen su propia página.
  assert.deepEqual(DIRECT.pavos.signIn.split(" "), ALL_PLATFORMS.map((p) => p.id));
  assert.deepEqual(Object.keys(DIRECT).filter((g) => !checked.has(g)).sort(), ["mrlattices", "pavos", "pgocoins", "wrcores"]);
});

test("Una forma de iniciar sesión que ese juego ya no ofrece no va directo; una desconocida no se inventa", () => {
  for (const { id } of ALL_PLATFORMS) assert.equal(plan1(past("pavos-800", { platform: id })).line.orderData.platform, id);
  for (const id of Object.keys(PLATFORM_LABELS)) assert.equal(plan1(past("wild-cores-1000", { platform: id })).kind, ["riot", "google", "facebook", "xbox"].includes(id) ? "cart" : "page", id);
  assert.equal(plan1({ ...past("pavos-800", { platform: "epic" }), details: { platform: "Nintendo" } }).kind, "page");
  // Los de antes de que estos juegos lo preguntaran: van a su página, con lo demás ya puesto.
  const old = plan1(past("cristales-60", { gameName: "Lumine", server: "América" }));
  assert.deepEqual([old.kind, old.data.gameName, old.data.server], ["page", "Lumine", "América"]);
});

test("Robux por usuario que se entregó entrando a la cuenta: vuelve la cantidad que pidió, desde su página", () => {
  const products = storeProducts(0), moved = (n, price, name) => plan1({ ...past(`cuenta-${n}-robux`, { gameName: "Juan_123", platform: "roblox" }), name, price });
  for (const [n, name] of [[1000, "1.000 Robux"], [1000, "1,000 Robux"], [300, "300 Robux"], [500, "500 Robux"]]) {
    const user = products.find((p) => p.slug === `usuario-${n}-robux`), l = moved(n, user.price, name);
    assert.equal(l.kind, "page", name);
    assert.equal(l.href, `/games/roblox/usuario-${n}-robux`);
    assert.equal(l.price, user.price);
    assert.equal(l.data.gameName, "Juan_123");
  }
  const user80 = products.find((p) => p.slug === "usuario-80-robux"), account80 = products.find((p) => p.slug === "cuenta-80-robux");
  assert.equal(moved(80, user80.price, "80 Robux").href, "/games/roblox/usuario-80-robux", "se llaman igual: lo dice el precio");
  assert.equal(moved(80, account80.price, "80 Robux").line.slug, "cuenta-80-robux");
  const real = products.find((p) => p.slug === "cuenta-1000-robux");
  assert.equal(moved(1000, real.price, real.name).line.slug, "cuenta-1000-robux", "la que sí compró por cuenta sigue igual");
});

test("Dos líneas iguales del pedido se juntan: la ventana y el carrito dicen lo mismo", () => {
  const a = past("lattices-500", { user: "1888000999" }, { tabLabel: "Lattices", quantity: 2 }), other = past("lattices-500", { user: "1888000111" }, { tabLabel: "Lattices" });
  const lines = planAgain([a, other, a], ES);
  assert.deepEqual(lines.map((l) => [l.line.orderData.user, l.line.quantity]), [["1888000999", 4], ["1888000111", 1]]);
});

test("Club vía Xbox: vuelven los meses que compró, con su precio de hoy", () => {
  const at = (months, EN) => {
    const name = currentOf({ slug: "club-xbox", orderData: { months }, tabLabel: "", format: "", name: "", price: 1, priceOld: 1 }, EN, NOW);
    const l = plan1({ ...past("club-xbox", { platform: "xbox" }), name: name.name });
    assert.equal(l.price, name.price);
    return l.data.months;
  };
  for (const EN of [false, true]) assert.deepEqual([1, 3, 6].map((m) => at(m, EN)), [1, 3, 6]);
});

test("Un pedido hecho sin iniciar sesión con este correo no trae los datos de esa cuenta", () => {
  const items = [past("ff-110-diamantes", { uid: "666666666" }), past("ml-86-diamantes", { uid: "12345678", server: "2345" })];
  for (const l of planAgain(ownItems({ items, guest: true }), ES)) {
    assert.equal(l.kind, "page");
    assert.ok(!JSON.stringify(l).includes("666666666") && !JSON.stringify(l).includes("12345678"));
  }
  assert.ok(planAgain(ownItems({ items }), ES).every((l) => l.kind === "cart"));
});

test("Un pedido sin datos guardados, o con el dato a medias, se completa en su página", () => {
  for (const item of [past("pavos-800"), past("cristales-300", { gameName: "Lumine" }), past("cristales-300", { server: "América" }), past("lunita-300-uid", { uid: "900123456" }),
    past("pokecoins-550", { gameName: "Ash" }), past("ff-110-diamantes", { gameName: "Ana" }), { ...past("ml-86-diamantes", { uid: "12345678" }) }, { ...past("lattices-500"), details: { platform: "Epic Games" } }]) {
    const l = plan1(item);
    if (l.kind === "gone") continue; // esa cantidad ya no existe
    assert.equal(l.kind, "page", item.id);
    assert.ok(l.href.startsWith("/games/"));
    assert.ok(l.price > 0);
  }
});

test("Lo que pide mirar algo antes no va directo al pago", () => {
  const products = storeProducts(0), first = (re) => products.find((p) => re.test(p.slug))?.slug;
  for (const slug of ["pase-batalla", "club-turquia", first(/^pack-/), first(/^usuario-\d+-robux$/), first(/^grupo-\d+-robux$/), first(/^gamepass-\d+$/), "ff-pase-booyah", "ff-tarjeta-semanal",
    "ml-pase-semanal", first(/^entrada-/), "discord-nitro-boost-mensual", first(/^discord-mejoras-/)]) {
    if (!slug || !products.some((p) => p.slug === slug)) continue;
    const l = plan1(past(slug, { gameName: "Ana_1", uid: "123456789" }), { ...ES, now: 1 });
    assert.notEqual(l.kind, "cart", slug);
  }
});

test("No se ofrece lo retirado, lo oculto en el panel, lo de una sola vez ni un regalo que ya rotó", () => {
  assert.equal(plan1(past("pase-og", { gameName: "Ana" })).kind, "gone");
  assert.equal(plan1(past("no-existe", { uid: "1" })).kind, "gone");
  assert.equal(plan1(past("rl-bulk-5000", { gameName: "Ana" })).kind, "gone");
  assert.equal(plan1(past("discord-nitro-boost-3-meses", { gameName: "Ana" })).kind, "gone", "la prueba de Nitro es una vez por persona");
  for (const key of ["fortnite", "fortnite:tab:pavos"]) {
    const hidden = Object.fromEntries([key, `game:${key}`].map((k) => [k, false]));
    assert.equal(plan1(past("pavos-800", { platform: "epic" }), { ...ES, overrides: hidden }).kind, "gone", key);
  }
  const gift = plan1(past(`v2:/${"a".repeat(64)}`, { user: "ana" }, { tabLabel: "Tienda", format: "800 V-Bucks" }));
  assert.equal(gift.kind, "shop");
  assert.ok(!canBuyAgain([gift]), "un regalo solo no lleva botón: ese objeto ya no está");
  assert.ok(!canBuyAgain([]));
});

test("En inglés sale con su nombre en inglés y los mismos datos", () => {
  const data = { gameName: "Lumine", server: "América", platform: "hoyo" }, es = plan1(past("cristales-60", data)), en = plan1(past("cristales-60", data), EN);
  assert.equal(en.line.price, es.line.price);
  assert.deepEqual(en.line.orderData, es.line.orderData, "el servidor se guarda siempre en español");
  assert.equal(lineKey(en.line), lineKey(es.line));
});

test("Un carrito de antes sin decir con qué entra: se corrige la línea de esa cuenta, no la de otra", () => {
  const line = (gameName, platform) => ({ slug: "cristales-300", tabLabel: "Cristales", orderData: { gameName, server: "América", ...(platform && { platform }) } });
  const cart = [line("Lumine"), line("Paimon"), line("Aether", "google")];
  assert.equal(sameLine(cart, line("Paimon", "google")), cart[1]);
  assert.equal(sameLine(cart, line("Aether", "google")), cart[2]);
  assert.equal(sameLine(cart, line("Aether", "hoyo")), undefined, "ya dijo otra: es otra línea");
  assert.equal(sameLine(cart, line("Nadie", "google")), undefined);
  // «Comprar ahora»: Aether cambia de Google a HoYoverse y se corrige la suya, no la primera del carrito.
  assert.equal(lineToFix(cart, line("Aether", "hoyo")), cart[2]);
  assert.equal(lineToFix(cart, line("Paimon", "google")), cart[1]);
  assert.equal(lineToFix(cart, line("Nadie", "google")), cart[0], "un nombre que no está: corrige la que hay, como siempre");
  assert.equal(lineToFix(cart, { ...line("Aether", "hoyo"), slug: "cristales-60" }), undefined);
});

test("Los datos llegan solo a su página, una vez y por poco tiempo", (t) => {
  t.mock.timers.enable({ apis: ["Date"], now: NOW });
  keepAgain("/games/fortnite/pavos-800", { platform: "xbox" });
  assert.equal(takeAgain("pavos-2800"), null, "otra página no los toma");
  assert.deepEqual(takeAgain("pavos-800"), { platform: "xbox" });
  assert.equal(takeAgain("pavos-800"), null, "una sola vez");
  keepAgain("/games/fortnite/pavos-800", { platform: "xbox" });
  t.mock.timers.tick(61_000);
  assert.equal(takeAgain("pavos-800"), null);
  assert.equal(takeAgain(undefined), null);
});
