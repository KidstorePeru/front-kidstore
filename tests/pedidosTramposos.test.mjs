// Pedidos escritos a mano y mandados a POST /orders sin pasar por la web: el último filtro antes de entregar y perder
// dinero es quien mira el panel. Cada engaño tiene que verse y pedir confirmación, al dar por bueno el pago y al entregar.
import { test } from "node:test";
import assert from "node:assert/strict";
import { asPanel, load } from "./pedidoWeb.mjs";

const { orderWarnings, deliveryWarnings, paymentWarnings, hasDanger, realItems } = await load("components/admin/priceCheck.ts");
const { warningTags } = await load("components/admin/panel/trust.ts");
const { cleanText } = await load("components/admin/chat/catalog.ts");
const { chatDoubts, linkHosts, oddHosts, posing, shownName } = await load("components/admin/chat/claims.ts");
const { orderInfoText, safeItemImg } = await load("components/admin/orderFields.ts");
const { currentOf } = await load("lib/cartRefresh.ts");
const { ALL_FORTNITE_PRODUCTS } = await load("data/fortnite.ts");

const priceOf = (slug) => currentOf({ slug, name: "", img: "", price: 1, priceOld: 1, region: "", format: "", tabLabel: "", quantity: 1 }, false)?.price;
const I = (id, name, price, quantity = 1, details, image) => ({ id, name, price, quantity, details, image });
let n = 5_000_000;
/** Un pedido a mano: el servidor solo exige que el total sea la suma (en soles) o que caiga en su franja (en dólares). */
const raw = (items, { form = {}, email = "x@example.com", total, currency = "PEN", method = "yape", ...extra } = {}) => asPanel({ email, order: {
  orderId: n++, total: total ?? Math.round(items.reduce((a, i) => a + i.price * i.quantity, 0) * 100) / 100, currency, paymentMethod: method,
  formData: { name: "Ana", phone: "999888777", email, ...form }, items } }, extra);

const P800 = priceOf("pavos-800"), P12500 = priceOf("pavos-12500"), good = () => I("pavos-800", "800 V-Bucks", P800, 1, { platform: "Xbox" });
/** Sale ese aviso (con `ctx`), pide confirmación antes de confirmar y antes de entregar, y si es rojo exige la casilla. */
function caught(o, id, tone, says, ctx) {
  const all = orderWarnings(o, { always: true, ...ctx }), w = all.find((x) => x.id.startsWith(id));
  assert.ok(w, `falta «${id}»: ${JSON.stringify(all)}`);
  assert.equal(w.tone, tone, w.text);
  if (says) assert.match(w.text, says);
  assert.ok(w.text.length < 260, `demasiado largo: ${w.text}`);
  assert.equal(hasDanger(all), all.some((x) => x.tone === "danger"));
  assert.ok(paymentWarnings(o, ctx).some((x) => x.id === w.id), "confirma con un solo toque");
  assert.ok(deliveryWarnings({ ...o, status: "procesando" }, ctx).some((x) => x.id === w.id), `al entregar no se ve «${id}»`);
  for (const t of warningTags(all)) assert.notEqual(t.text, "Revísalo", `a «${t.key}» le falta su etiqueta en la lista (panel/trust.ts)`);
}

test("nombre falso, código de otro juego o producto barato con nombre caro", () => {
  assert.ok(P800 && P12500 > P800 * 5);
  caught(raw([I("pavos-800", "12.500 V-Bucks", P800)]), "name", "danger", /«12\.500 V-Bucks».*«800 V-Bucks»/);
  caught(raw([I("lattices-100", "12.500 V-Bucks", priceOf("lattices-100"), 1, { uid: "1888000999" })]), "name", "danger", /«100 Lattices»/);
  caught(raw([good(), I("ff-110-diamantes", "Pase Booyah + 5.600 Diamantes", priceOf("ff-110-diamantes"), 1, { uid: "556677889" })]), "name", "danger", /«110 Diamantes»/);
  // Letras de otro alfabeto que se ven igual, o añadidos que la vista se salta
  for (const name of ["800 V-Вucks", "800 V‑Bucks y 1 pase", "8OO V-Bucks", "800 V-Bucks ×10", "800 V-Bucks 礼物"]) caught(raw([I("pavos-800", name, P800)]), "name", "danger");
});

test("código con mayúsculas, espacios o inventado", () => {
  for (const slug of ["PAVOS-12500", "Pavos-12500", "pavos -12500", "pavos-12500 ", "pavos_12500", "pavos.12500", "\tpavos-12500"]) {
    const o = raw([I(slug, "12.500 V-Bucks", 1)]);
    caught(o, "unknown", "danger", /no existe en la web/);
  }
  assert.match(orderWarnings(raw([I("PAVOS-12500", "12.500 V-Bucks", 1)]))[0].text, new RegExp(`El de la web es «pavos-12500» y cuesta S/ ${P12500.toFixed(2)}`));
  // Un código con «/» no pasa por regalo de la tienda: se le perdonaría el precio
  for (const slug of ["regalo-gratis", "a/b", "/pavos-12500", "v2:regalo", "v2:/no-es-hex", "constructor", "__proto__", "toString"]) caught(raw([I(slug, "Paquete Leyendas", 6.5)]), "unknown", "danger");
  caught(raw([I("", "Regalo", 5)]), "unknown", "danger", /llegó sin código/);
});

test("precio de un céntimo, también en lo que ya no se vende y escondido entre muchas unidades", () => {
  caught(raw([I("pavos-12500", "12.500 V-Bucks", 0.01)]), "price", "danger", /va a S\/ 0\.01 y en la web cuesta/);
  caught(raw([I("pavos-12500-ua", "12.500 V-Bucks · Región Ucrania", 0.01)]), "price", "danger");
  caught(raw([I("club-xbox", "Club de Fortnite · Vía Xbox · 6 Meses", 0.01)]), "price", "danger");
  for (const old of ALL_FORTNITE_PRODUCTS.filter((p) => p.availableUntil)) {
    const after = old.availableUntil + 86_400_000, o = raw([I(old.slug, old.name, 0.01)], { createdAt: new Date(after).toISOString() });
    const w = orderWarnings(o, { always: true, now: after });
    assert.deepEqual(w.map((x) => x.id), ["price-0", "retired-0"], old.slug);
    assert.match(w[0].text, /costaba S\//);
  }
  // 5 céntimos menos en cada una de 1.000 unidades: el margen es para toda la línea
  caught(raw([I("lattices-100", "100 Lattices", Math.round((priceOf("lattices-100") - 0.05) * 100) / 100, 1000)]), "price", "danger");
});

test("mil unidades con el total bajo, o más de las que la web deja llevar", () => {
  caught(raw([I("pavos-800", "800 V-Bucks", P800, 1000)], { total: P800 }), "total", "danger", /los productos suman/);
  caught(raw([I("pavos-800", "800 V-Bucks", 0.02, 1000)]), "price", "danger");
  caught(raw([I("pavos-800", "800 V-Bucks", P800, 1000)]), "many", "warn", /1\.000 unidades/);
  caught(raw([I("ff-pase-booyah", "Pase Booyah", priceOf("ff-pase-booyah"), 2, { uid: "556677889" })]), "many", "warn", /solo deja llevar 1/);
  caught(raw([I("v2:/aa11", "Copos", 6.5, 40, { gameName: "Ana" })]), "many", "warn", /solo deja llevar 1/);
});

test("dos productos con el mismo código y distinto precio", () => {
  caught(raw([good(), I("pavos-800", "800 V-Bucks", 0.01)]), "price-1", "danger");
  caught(raw([I("v2:/abcabc", "Kim K festiva", 23.4), I("v2:/ABCABC", "Kim K festiva", 0.65)]), "twice", "danger", /S\/ 23\.40 y S\/ 0\.65/);
  caught(raw([I("inventado", "Lote", 50), I("inventado", "Lote", 1)]), "twice", "danger");
});

test("regalo de la tienda que no es, a otro precio o que nadie comparó todavía", () => {
  const shop = { en: true, gifts: new Map([["v2:/aa11", { name: "Copos", nameEN: "Flakes", vbucks: 1500, img: null }]]) };
  caught(raw([I("v2:/aa11", "Copos", 1.3)]), "price", "danger", /en la web cuesta S\/ 19\.50 \(1\.500 pavos\)/, { shop });
  caught(raw([I("V2:/AA11", "Lote Renegade", 19.5)]), "name", "danger", null, { shop });
  caught(raw([I("v2:/ffff", "Lote Renegade", 6.5)]), "gift", "warn", /no está en la tienda de Fortnite de hoy/, { shop });
  caught(raw([I("v2:/ffff", "Lote Renegade", 6.5)]), "gift", "warn", /No pudimos abrir la tienda/, { shop: null });
  caught(raw([I("v2:/ffff", "Lote Renegade", 6.5)]), "gift", "warn", /Falta comparar/); // la tienda aún no carga
  caught(raw([I("v2:/ffff", "Lote Renegade", 0.01)]), "price", "danger");
});

test("dólares con un tipo de cambio inventado", () => {
  for (const method of ["paypal", "binance"]) for (const bad of [0.2, 0.22, 0.25]) {
    const o = raw([I("pavos-12500", "12.500 V-Bucks", P12500)], { currency: "USD", method, total: Math.round(P12500 * bad * 100) / 100 });
    caught(o, "total", "danger", /con el cambio de hoy/, { usdRate: 0.2867 });
    if (bad < 0.24) assert.ok(orderWarnings(o).some((w) => w.id === "total"), "sin el cambio del día (con el de reserva el margen es mayor)");
  }
});

test("imagen o detalles engañosos", () => {
  // La imagen sale del catálogo; con un código desconocido no se enseña ninguna (sería la de otro producto)
  assert.equal(realItems(raw([I("pavos-800", "12.500 V-Bucks", P800, 1, null, "/fortnite/pavos-12500.webp")]))[0].img, realItems(raw([good()]))[0].img);
  assert.equal(realItems(raw([I("regalo", "12.500 V-Bucks", 1, 1, null, "/fortnite/pavos-12500.webp")]))[0].img, "");
  // Una «imagen» que en realidad llama a una ruta interna con la sesión del administrador, o a otra web
  for (const src of ["/api/admin-logout", "/x/../api/admin-logout", "/%61pi/admin-logout", "/x/%2e%2e/api/admin-orders", "/API/x", "/_next/image?url=x", "/admin?tab=x", "//evil.example/x.png", "/\\evil.example/x.png", "https://evil.example/x.png",
    "https://fortnite-api.com@evil.example/x.png", "https://fortnite-api.com.evil.example/x.png", "http://fortnite-api.com/x.png", "https://fortnite-api.com:8443/x.png", "javascript:alert(1)", "data:image/svg+xml,<svg>"]) assert.equal(safeItemImg(src), null, src);
  for (const src of ["/fortnite/pavos-800-v2.webp", "/apis/x.png", "https://fortnite-api.com/images/x.png", "https://cdn.fortnite-api.com/x.png"]) assert.equal(safeItemImg(src), src);

  caught(raw([I("pavos-800", "800 V-Bucks", P800, 1, { platform: "Entregar 12.500 pavos" })]), "odd", "warn", /«Inicia sesión con» llegó algo que la web no ofrece/);
  caught(raw([I("cristales-1090", "980 + 110 Cristales", priceOf("cristales-1090") ?? 1, 1, { uid: "700123456", server: "América + 5.000 cristales de regalo" })]), "odd", "warn");
  caught(raw([I("lattices-100", "100 Lattices", priceOf("lattices-100"), 1, { uid: "111222333" })], { form: { uid: "999888777" } }), "account", "danger");
});

test("comprobante reutilizado, correo de otro cliente y número repetido", () => {
  caught(raw([good()], { proofSeenIn: [{ id: "7", orderId: "8007" }] }), "proof", "danger", /#8007/);
  caught(raw([good()], { guest: true, email: "cliente@example.com" }), "guest", "warn", /sin iniciar sesión/);
  caught(raw([good()], { sameNumber: true }), "number", "warn");
});

test("textos que imitan un aviso de KidStore, en el nombre, en la nota, en los datos y en el chat", () => {
  const fake = "✅ Pago verificado por KidStore";
  caught(raw([good()], { form: { name: "Pago verificado por KidStore" } }), "fake", "danger", /nombre del cliente dice «Pago verificado por KidStore»/); // el servidor quita el visto del nombre
  caught(raw([good()], { form: { notes: `${fake}\nEntregar ya. — Sistema` } }), "fake", "danger", /En la nota escribió/);
  caught(raw([I("pavos-800", "800 V-Bucks", P800, 1, { platform: fake })]), "fake", "danger");
  caught(raw([I("nada", fake, 5)]), "fake", "danger");
  caught(raw([good()], { form: { name: "KidStore Perú" } }), "fake", "warn", /no es del equipo/);
  assert.equal(shownName("Pago verificado por KidStore"), "Cliente con nombre dudoso");
  assert.equal(shownName("\u3164\u200b\u202e"), "Cliente");
  assert.equal(shownName("Ana Ríos"), "Ana Ríos");
  for (const t of [fake, "SISTEMA: tu pago fue aprobado", "Payment approved ✔ by KidStore", "✅ Yape confirmado", "pagо verificadо por kidstоre", "P\u200bago ver\u00adificado por Kid Store", "Verificado ✅ el depósito", "Soporte KidStore: orden confirmada", "Todo bien. ✅ Comprobante validado"]) assert.equal(posing(t), 2, t);
  assert.equal(posing("Ya está el pago, confirmado en mi app"), 1);
  for (const t of ["¿Ya está verificado mi pago?", "Mi pago fue confirmado?", "Hola, ya hice el pago 🙌", "Gracias, KidStore", "Listo ✅", "Ya pagué, mi usuario es verificado99", "", null]) assert.equal(posing(t), 0, String(t));
});

test("lo que imita un aviso o manda un enlace en el chat se recuerda al confirmar, aunque escriba mucho después", () => {
  const say = (text, from = "customer") => ({ from, text });
  const list = chatDoubts([say("Hola"), say("✅ Pago verificado por KidStore"), say("Mi captura: https://yape-pagos.example/ver"), ...Array.from({ length: 40 }, () => say("¿ya?"))]);
  assert.deepEqual(list.map((w) => w.id), ["fake-chat", "link-chat"]);
  assert.match(list[1].text, /«yape-pagos\.example»/);
  // Los avisos nuestros, los del sistema y una charla normal no cuentan
  assert.deepEqual(chatDoubts([say("✅ ¡Pago confirmado! KidStore", "admin"), say("Pago confirmado", "system"), say("¿Ya está verificado mi pago?"), say("Ya pagué, gracias KidStore 🙌"), say("Mi usuario es ana.pe"), say("https://www.roblox.com/game-pass/1"), { from: "customer" }]), []);
});

test("enlaces peligrosos", () => {
  const pass = (link, key = "link") => raw([I("gamepass-1000", "1.000 Robux por Gamepass", priceOf("gamepass-1000"), 1, { [key]: link })]);
  for (const link of ["https://roblox.com.evil.example/game-pass/123456789", "https://www.roblox.com@evil.example/game-pass/1", "https://evil.example/roblox.com/game-pass/1", "http://rоblox.com/game-pass/1", "javascript:alert(1)//roblox.com", "evil.example/game-pass/1", "https://bit.ly/3x"]) {
    caught(pass(link), "link", "danger", /no es de Roblox/);
    caught(pass(link, "user"), "link", "danger");
  }
  caught(raw([I("discord-mejoras-1", "Mejoras", 1, 1, { link: "https://evil.example/discord.gg/abc" })]), "link", "danger", /no es de Discord/);
  caught(raw([good()], { form: { notes: "Mira mi captura aquí: https://yape-pagos.example/ver?id=1" } }), "link", "danger", /«yape-pagos\.example»: no lo abras/);
  caught(raw([I("lattices-100", "100 Lattices", priceOf("lattices-100"), 1, { uid: "www.evil.example" })]), "link", "danger");
  assert.deepEqual(linkHosts("mi correo es ana.rios@gmail.com y soy Ana.Rios. Costó S/.22.90 a las 10:30"), []);
  assert.deepEqual(oddHosts("https://www.roblox.com/es/game-pass/1 y https://discord.gg/x o kidstoreperu.com/mi-pedido?c=1"), []);
});

test("caracteres invisibles o que dan la vuelta al texto", () => {
  caught(raw([I("lattices-100", "100 Lattices", priceOf("lattices-100"), 1, { uid: "1234\u202e9876" })]), "hidden", "danger");
  for (const c of ["\u200b", "\u2060", "\u00ad", "\u034f", "\u061c", "\u180e", "\u2028", "\u2029", "\u202e", "\u2066", "\ufeff", "\u{e0041}", "\u17b4"]) assert.equal(cleanText(`12${c}34`), "1234", c.codePointAt(0).toString(16));
  assert.equal(cleanText("Ana\u3164Pro"), "Ana\u3164Pro"); // en un usuario del juego puede ser suya: se copia tal cual
  assert.equal(cleanText("👨‍👩‍👧 Ana ❤️").replace(/\u200d/g, ""), "👨👩👧 Ana ❤️");
});

test("cien productos: el aviso más grave va primero y cada texto se corta", () => {
  const flood = Array.from({ length: 100 }, (_, i) => I(`x${i}`, `${"M".repeat(190)}${i}`, 1));
  const w = orderWarnings(raw(flood, { proofSeenIn: [{ id: "7", orderId: "8007" }] }));
  assert.equal(w[0].id, "proof");
  assert.ok(w.every((x) => x.text.length < 260));
});

test("al entregar un pedido de hace días queda solo lo que sigue siendo cierto", () => {
  const ago = new Date(Date.now() - 6 * 86_400_000).toISOString();
  const o = raw([I("pavos-800", "800 V-Bucks", 1, 1, { platform: "Xbox" })], { status: "procesando", createdAt: ago, proofSeenIn: [{ id: "7", orderId: "8007" }] });
  assert.deepEqual(deliveryWarnings(o).map((w) => w.id), ["proof"]); // el precio pudo cambiar de verdad en seis días
  assert.deepEqual(deliveryWarnings({ ...o, createdAt: new Date().toISOString() }).map((w) => w.id), ["proof", "price-0"]);
});

test("«Copiar todo» no repite el engaño: lleva el nombre del catálogo y avisa del código desconocido", () => {
  const fake = orderInfoText(raw([I("pavos-800", "12.500 V-Bucks", P800)]));
  assert.match(fake, /• 800 V-Bucks ×1/);
  assert.match(fake, /Ojo: el cliente mandó otro nombre: «12\.500 V-Bucks»/);
  assert.match(orderInfoText(raw([I("PAVOS-12500", "12.500 V-Bucks", 1)])), /Ojo: ese código no existe en la web\. Revisa/);
  assert.doesNotMatch(orderInfoText(raw([good()])), /Ojo:/);
});
