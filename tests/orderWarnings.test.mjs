// Avisos del panel antes de confirmar un pago: el nombre, el precio, la imagen y el código los manda el navegador del
// comprador, así que se comparan con el catálogo y con la tienda del día. Ejecutar: npm test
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
const { orderWarnings, paymentWarnings, checkOrderPrices, expectedUsd, worthChecking } = await import("../src/components/admin/priceCheck.ts");
const { sameName, realItem, giftPrice } = await import("../src/components/admin/chat/catalog.ts");
const F = await import("../src/components/admin/orderFields.ts");
const { currentOf } = await import("../src/lib/cartRefresh.ts");
const { CATALOG } = await import("../src/config/catalog.ts");
const { ALL_FORTNITE_PRODUCTS } = await import("../src/data/fortnite.ts");
const { ALL_WW_PRODUCTS } = await import("../src/data/wutheringwaves.ts");
const { SOLO_USUARIO, VIA_CUENTA } = await import("../src/data/roblox.ts");

const NOW = Date.now();
const line = (slug, name, price, quantity = 1, details = null) => ({ slug, name, price, quantity, details });
const order = (items, extra = {}) => ({
  id: "1", customerName: "Ana", items, total: Math.round(items.reduce((a, i) => a + i.price * i.quantity, 0) * 100) / 100, currency: "PEN",
  paymentMethod: "yape", createdAt: new Date(NOW).toISOString(), status: "verificar", formData: {}, ...extra,
});
const ids = (o, ctx) => orderWarnings(o, ctx).map((w) => `${w.tone}:${w.id}`);

test("todo lo que se vende hoy pasa sin avisos, en español y en inglés", () => {
  const slugs = CATALOG.flatMap((g) => g.products.map((p) => p.slug)).filter((s) => s !== "club-xbox" && !ALL_WW_PRODUCTS.some((p) => p.slug === s));
  slugs.push(...ALL_WW_PRODUCTS.flatMap((p) => [`${p.slug}-cuenta`, `${p.slug}-uid`]), ...ALL_FORTNITE_PRODUCTS.filter((p) => p.priceUA).map((p) => `${p.slug}-ua`), "rl-bulk-300");
  let checked = 0;
  for (const slug of slugs) for (const EN of [false, true]) {
    const cur = currentOf({ slug, name: "", price: 1, priceOld: 1, img: "", region: "", format: "", quantity: 1, tabLabel: "" }, EN, NOW);
    if (!cur) continue; // retirado
    checked++;
    assert.deepEqual(ids(order([line(slug, cur.name, cur.price)])), [], `${slug} ${EN ? "EN" : "ES"}`);
  }
  assert.ok(checked > 250, `${checked}`);
  for (const [name, price] of [["Club de Fortnite · Vía Xbox · 1 Mes", 19.9], ["Club de Fortnite · Vía Xbox · 6 Meses", 59.99], ["Fortnite Crew · Via Xbox · 3 Months", 39.99]]) {
    assert.deepEqual(ids(order([line("club-xbox", name, price)])), [], name);
  }
});

test("un código barato con el nombre de uno caro: se ve el del catálogo y sale en rojo", () => {
  const o = order([line("pavos-800", "12.500 V-Bucks", 22.9)]);
  const [w, ...rest] = orderWarnings(o);
  assert.equal(rest.length, 0);
  assert.deepEqual([w.tone, w.item, w.text], ["danger", 0, "El cliente mandó otro nombre: «12.500 V-Bucks». El código es de «800 V-Bucks»."]);
  assert.equal(realItem(o.items[0]).name, "800 V-Bucks");
  assert.match(F.orderInfoText(o), /• 800 V-Bucks ×1.*\n\s+Ojo: el cliente mandó otro nombre: «12\.500 V-Bucks»/);
  // Otros intentos: sumar de más, otra región, otro juego, más meses o el método que no es
  for (const [slug, name, price] of [
    ["pavos-800", "800 V-Bucks + 12.500 de regalo", 22.9], ["pavos-800", "800 V-Bucks · Región Ucrania", 22.9], ["pavos-800", "8.000 V-Bucks", 22.9],
    ["club-turquia", "Club de Fortnite · Global · 12 Meses", 19.9], ["tokens-240", "8.000 Tokens", 11.99], ["club-xbox", "Club de Fortnite · 12 Meses", 19.9],
    ["lunita-300-uid", "300 Lunita (Vía Cuenta)", 18.9], ["pavos-800", "\u200b", 22.9],
  ]) assert.ok(ids(order([line(slug, name, price)])).includes("danger:name-0"), name);
});

test("la misma cosa escrita de otra manera no es un engaño", () => {
  for (const [a, b] of [
    ["2,400 V-Bucks", "2.400 V-Bucks"], ["2400 vbucks", "2.400 V-Bucks"], ["800 PAVOS", "800 V-Bucks"], ["Club de Fortnite Global", "Club de Fortnite · Global"],
    ["Club de Fortnite", "Club de Fortnite · Global"], ["800-1000 Robux", "800–1.000 Robux"], ["10000 Robux", "10.000 Robux"], ["600 PokéCoins", "600 Pokémonedas"],
    ["600 pokemonedas", "600 Pokémonedas"], ["800 V-Bucks", "800 V-Bucks · Región Ucrania"], ["300 Lunita", "300 Lunita (Vía Cuenta)"],
  ]) assert.ok(sameName(a, b), `${a} = ${b}`);
  for (const [a, b] of [["800 V-Bucks", "12.500 V-Bucks"], ["1.250 V-Bucks", "12.500 V-Bucks"], ["Pase de Batalla", "Pase de LEGO"], ["", "800 V-Bucks"], ["300 Lunita (Vía UID)", "300 Lunita (Vía Cuenta)"]]) {
    assert.ok(!sameName(a, b), `${a} ≠ ${b}`);
  }
  // Nombres de antes de cambiarlos en la web
  assert.equal(realItem(line("pase-iniciacion", "Iniciación", 1)).received, null);
});

test("código inventado: rojo; precio distinto: rojo con el que debería ser; precio 0: siempre rojo", () => {
  assert.deepEqual(ids(order([line("pavos-12500-v2", "12.500 V-Bucks", 22.9)])), ["danger:unknown-0"]);
  assert.match(orderWarnings(order([line("pavos-12500-v2", "12.500 V-Bucks", 22.9)]))[0].text, /código que no existe en la web: «pavos-12500-v2»/);
  assert.deepEqual(ids(order([line("", "Regalo", 5)])), ["danger:unknown-0"]);
  const cheap = orderWarnings(order([line("pavos-12500", "12.500 V-Bucks", 22.9)]));
  assert.deepEqual([cheap[0].tone, cheap[0].text], ["danger", "«12.500 V-Bucks» va a S/ 22.90 y en la web cuesta S/ 209.90."]);
  // El Club vía Xbox trae los meses solo en el nombre: 6 meses al precio de uno
  assert.match(orderWarnings(order([line("club-xbox", "Club de Fortnite · Vía Xbox · 6 Meses", 19.9)]))[0].text, /en la web cuesta S\/ 59\.99/);
  const free = order([line("pavos-800", "800 V-Bucks", 22.9), line("tokens-240", "240 Tokens", 0)]);
  assert.deepEqual(ids(free), ["danger:zero-1"]);
  // Producto con fecha de retiro: se vendía el 1 de diciembre; el 20 ya no
  const mummy = (day) => ids(order([line("pack-misiones-conejita-momia", "Pack de Misiones de Conejita Momia", 20.9)], { createdAt: new Date(Date.UTC(2026, 11, day)).toISOString() }), { now: Date.UTC(2026, 11, day) });
  assert.deepEqual([mummy(1), mummy(20)], [[], ["warn:retired-0"]]);
});

test("regalos de la tienda de Fortnite: contra la tienda del día y S/ 1.30 cada 100 pavos", () => {
  const ID = "v2:/17fe9b7908485ae8", gift = (name, price) => order([line(ID, name, price, 1, { gameName: "OsitoIce07" })]);
  const shop = { en: true, gifts: new Map([[ID, { name: "Kim K festiva", nameEN: "Festive Kim K", vbucks: 1800, img: null }]]) };
  assert.equal(giftPrice(1800), 23.4);
  assert.deepEqual(ids(gift("Kim K festiva", 23.4), { shop }), []);
  assert.deepEqual(ids(gift("Festive Kim K", 23.4), { shop }), []);
  assert.match(orderWarnings(gift("Kim K festiva", 1.3), { shop })[0].text, /va a S\/ 1\.30 y en la web cuesta S\/ 23\.40 \(1\.800 pavos\)/);
  assert.deepEqual(ids(gift("Lote Leyendas (2.800 pavos)", 23.4), { shop }), ["danger:name-0"]);
  assert.deepEqual(ids(gift("Festive Kim K", 23.4), { shop: { ...shop, en: false } }), []); // aún sin los nombres en inglés: no se acusa
  assert.deepEqual(ids(gift("Kim K festiva", 0), { shop }), ["danger:zero-0", "danger:total"].filter((x) => ids(gift("Kim K festiva", 0), { shop }).includes(x)));
  const gone = order([line("v2:/aaaa", "Lote Renegade", 36.4)]);
  assert.deepEqual([ids(gone, { shop }), ids(gone, { shop: null }), ids(gone)], [["warn:gift-0"], ["warn:gift-0"], []]);
  // Fuera de la tienda de hoy, el precio lo delata: el nombre dice otra cantidad o no equivale a pavos de la tienda
  assert.match(orderWarnings(order([line("v2:/aaaa", "Lote Leyendas (2.800 pavos)", 1)]), { shop })[0].text, /va a S\/ 1\.00, que son 77 pavos: no es lo que dice su nombre/);
  assert.deepEqual(ids(order([line("v2:/aaaa", "Lote Leyendas (2.800 pavos)", 36.4)]), { shop }), ["warn:gift-0"]);
  assert.deepEqual([1, 5, 10].map((p) => ids(order([line("v2:/aaaa", "Lote Renegade", p)]), { shop })[0]), ["danger:price-0", "danger:price-0", "danger:price-0"]);
  assert.deepEqual([2.6, 6.5, 10.4, 15.6, 16.25, 23.4, 36.4].flatMap((p) => ids(order([line("v2:/aaaa", "Lote Renegade", p)]))), []);
  // Un segundo regalo «gratis» escondido junto a uno pagado
  assert.deepEqual(ids(order([line(ID, "Kim K festiva", 23.4), line("v2:/bbbb", "Otro lote", 0, 3)])), ["danger:zero-1", "warn:many-1"]);
});

test("dólares: con el tipo de cambio de la web se nota un 9 % menos", () => {
  const items = [line("pavos-12500", "12.500 V-Bucks", 209.9)], rate = 0.2867;
  const pay = (paymentMethod, total) => order(items, { currency: "USD", paymentMethod, total });
  const fair = { binance: expectedUsd(pay("binance", 0), rate), paypal: expectedUsd(pay("paypal", 0), rate) };
  assert.equal(fair.binance.toFixed(2), (209.9 * rate * 1.03).toFixed(2));
  assert.ok(fair.paypal > fair.binance);
  for (const m of ["binance", "paypal"]) {
    assert.deepEqual(ids(pay(m, fair[m]), { usdRate: rate }), [], m);
    assert.deepEqual(ids(pay(m, fair[m] * 0.98), { usdRate: rate }), [], m); // el cambio se movió un poco
    assert.deepEqual(ids(pay(m, fair[m] * 0.91), { usdRate: rate }), ["danger:total"], m);
  }
  assert.match(orderWarnings(pay("binance", 50), { usdRate: rate })[0].text, /^El total es \$ 50\.00 y con el cambio de hoy serían ≈ \$ 61\.98\.$/);
  assert.equal(expectedUsd(order(items)), null);
  assert.deepEqual(ids(order(items, { total: 100 })), ["danger:total"]);
});

test("la moneda y el método tienen que cuadrar, y un método inventado se nota", () => {
  const items = [line("pavos-800", "800 V-Bucks", 22.9)], usd = { currency: "USD", total: 7 };
  assert.deepEqual(ids(order(items, { ...usd, paymentMethod: "plin" })), ["warn:currency"]);
  assert.deepEqual(ids(order(items, { paymentMethod: "paypal" })), ["warn:currency"]);
  assert.deepEqual(ids(order(items, { paymentMethod: "Yape ✅ VERIFICADO" })), ["warn:method"]);
  assert.deepEqual(ids(order(items, { paymentMethod: "Yape" })), []);
  assert.equal(F.paymentLabel("Yape ✅ VERIFICADO"), "Método no reconocido («Yape VERIFICADO»)");
});

test("dos ID distintos, letras invisibles y la misma captura en otro pedido", () => {
  const two = order([line("lattices-100", "100 Lattices", 4.9, 1, { uid: "999888777" })], { formData: { uid: "111222333", name: "Ana" } });
  assert.deepEqual(ids(two), ["danger:account-uid"]);
  assert.match(orderWarnings(two)[0].text, /999888777 \(en el producto\) y 111222333 \(en los datos generales\)/);
  assert.deepEqual(F.deliveryFields(two), [{ key: "uid", label: "UID", value: "999888777" }]); // se muestra el que usa la entrega
  // Igual con otra escritura, o pedido con dos cuentas: no es un choque
  assert.deepEqual(F.accountClashes({ formData: { gameName: "@Ana_123" }, items: [{ name: "x", quantity: 1, details: { gameName: "ana_123" } }] }), []);
  const both = order([line("lattices-100", "100 Lattices", 4.9, 1, { uid: "1" }), line("lattices-100", "100 Lattices", 4.9, 1, { uid: "2" })], { formData: { uid: "1" } });
  assert.deepEqual(ids(both), []);
  // Un dato que solo viene en el producto también se ve
  assert.deepEqual(F.deliveryFields({ formData: { name: "Ana" }, items: [{ slug: "pase-batalla", name: "Pase", quantity: 1, details: { gameName: "AnaFN" } }] }), [{ key: "gameName", label: "Epic ID", value: "AnaFN" }]);

  const trick = order([line("lattices-100", "100 Lattices", 4.9)], { formData: { uid: "12345\u202e9876", phone: "\u202a+51 999 888 777\u202c" } });
  assert.deepEqual(ids(trick), ["danger:hidden"]);
  assert.equal(F.deliveryFields(trick)[0].value, "123459876");
  assert.deepEqual(ids(order([line("pavos-800", "800 V-Bucks", 22.9)], { formData: { phone: "\u202a+51 999\u202c" } })), []); // así se pega un teléfono desde los contactos

  const again = orderWarnings(order([line("pavos-800", "800 V-Bucks", 22.9)], { proofSeenIn: [{ id: 7, orderId: 8007 }], sameNumber: true, guest: true }));
  assert.deepEqual(again.map((w) => w.id), ["proof", "number", "guest"]);
  assert.deepEqual(again[0].orders, [{ id: "7", orderId: "8007" }]);
  assert.match(again[0].text, /ya se usó en otro pedido: #8007/);

  const seen = (n) => orderWarnings(order([line("pavos-800", "800 V-Bucks", 22.9)], { proofSeenIn: Array.from({ length: n }, (_, i) => ({ id: i, orderId: 8000 + i })) }))[0];
  assert.match(seen(3).text, /en otros 3 pedidos: #8000, #8001, #8002\.$/);
  assert.match(seen(20).text, /en otros 20 pedidos: #8000, #8001, #8002 y 17 más\.$/);
  assert.equal(seen(20).orders.length, 3);
});

test("los pedidos viejos no se llenan de avisos, pero al confirmar siempre se revisa", () => {
  const items = [line("pavos-800", "1.000 V-Bucks", 28.9)], ago = (h) => new Date(NOW - h * 3600_000).toISOString();
  const at = (status, h) => ids(order(items, { status, createdAt: ago(h) })).length;
  assert.deepEqual([at("verificar", 900), at("procesando", 2), at("rechazado", 24)].map((n) => n > 0), [true, true, true]);
  assert.deepEqual([at("procesando", 72), at("entregado", 1), at("reembolsado", 1), at("cancelado", 1), at("rechazado", 24 * 30)], [0, 0, 0, 0, 0]);
  assert.ok(worthChecking({ status: "procesando", createdAt: ago(100), updatedAt: ago(1) }, NOW)); // recién pagado
  const old = order(items, { status: "rechazado", createdAt: ago(24 * 30) });
  const good = line("pavos-800", "800 V-Bucks", 22.9), before = (o, ctx) => paymentWarnings(o, ctx).map((w) => w.text).join("\n");
  assert.match(before(old), /^El cliente mandó otro nombre/);
  assert.equal(before(order([good])), "");
  assert.match(before(order([good], { sameNumber: true })), /otro pedido con este mismo número/);
  const usd = order([good], { currency: "USD", paymentMethod: "binance", total: 6.6 });
  assert.match(before(usd), /^Todavía no tenemos el tipo de cambio de hoy/); // sin él, un total en dólares se compara a mano
  assert.doesNotMatch(before(usd, { usdRate: 0.2867 }), /tipo de cambio/);
});

test("Robux pasados a Vía Cuenta conservan su nombre y su precio después de pagar; antes, no cuela", () => {
  for (const u of SOLO_USUARIO) {
    const item = line(`cuenta-${u.robux}-robux`, u.name, u.price), sold = VIA_CUENTA.find((c) => c.robux === u.robux);
    assert.deepEqual(ids(order([item], { status: "procesando" })), [], u.name);
    const before = ids(order([item]));
    if (!sold) assert.deepEqual(before, ["danger:unknown-0"], u.name);
    else if (sold.price !== u.price) assert.ok(before.includes("danger:price-0"), u.name);
  }
  assert.equal(checkOrderPrices([line("cuenta-1000-robux", "1.000 Robux", 34.9)], 34.9, "PEN", new Date(NOW).toISOString(), "yape", true).flagged, 0);
});
