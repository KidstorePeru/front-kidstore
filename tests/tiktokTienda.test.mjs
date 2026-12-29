// Monedas de TikTok en la tienda: apagadas no salen en ninguna parte pública y encendidas sí; lo que se dice antes de
// comprar; y las reglas del carrito, que son las que revisa el servidor. Ejecutar: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { Writable } from "node:stream";
import { createElement as h } from "react";
import { renderToPipeableStream } from "react-dom/server";
import { AppRouterContext } from "next/dist/shared/lib/app-router-context.shared-runtime.js";
import { PathnameContext, SearchParamsContext } from "next/dist/shared/lib/hooks-client-context.shared-runtime.js";
import { loadPage, withHooks } from "./paginas.mjs";

const { MONEDAS, ALL_TIKTOK_PRODUCTS } = await loadPage("data/tiktok.ts");
const { TIKTOK_MAX_COINS, TIKTOK_TERMS, tiktokCoins } = await loadPage("lib/tiktok.ts");
const { games } = await loadPage("data/index.ts");
const { gameKey, isVisible } = await loadPage("config/visibility.ts");
const { storeProducts, productShown } = await loadPage("lib/storeProducts.ts");
const { searchStore } = await loadPage("lib/search.ts");
const { maxQuantity, lineKey } = await loadPage("lib/cartLine.ts");
const { cleanCart, refreshCartFull } = await loadPage("lib/cartRefresh.ts");
const { hasTiktok, tiktokIssue, TIKTOK_TEXT } = await loadPage("components/checkout/tiktokCart.ts");
const { missingData, regionLabel } = await loadPage("components/checkout/itemDetails.ts");
const { methodsFor, paysInUsd } = await loadPage("components/checkout/payment.ts");
const { buildOrder, saveProblem } = await loadPage("components/checkout/saveOrder.ts");
const { whatsappOrderText } = await loadPage("components/checkout/whatsappOrder.ts");
const { planAgain } = await loadPage("components/purchase/again.ts");
const { GAME_DEFS } = await loadPage("components/game/gameBuyConfigs.tsx");
const { cartNeedsProof, PROOF_FLOW_KEYS } = await loadPage("lib/paymentProof.ts");
const { tabDescription } = await loadPage("lib/gamePages.ts");
const { faqList } = await loadPage("app/faq/questions.ts");
const { amountText } = await loadPage("lib/money.ts");

const ON = { [gameKey("tiktok")]: true }, OFF = {};
let config = OFF;
globalThis.fetch = async (url) => {
  const path = new URL(url).pathname;
  const body = path.endsWith("/site-config") ? { success: true, config } : path.endsWith("/reviews") ? { success: true, total: 3, items: [], stats: { count: 0, average: 0 } } : { success: false };
  return new Response(JSON.stringify(body), { headers: { "content-type": "application/json" } });
};
const Router = ({ path, children }) => h(AppRouterContext.Provider, { value: { push() {}, replace() {}, prefetch() {}, refresh() {}, back() {}, forward() {} } }, h(PathnameContext.Provider, { value: path }, h(SearchParamsContext.Provider, { value: new URLSearchParams() }, children)));
const providers = await Promise.all([["PreferencesContext", "PreferencesProvider"], ["VisibilityContext", "VisibilityProvider"], ["AuthContext", "AuthProvider"],
  ["WishlistContext", "WishlistProvider"], ["CartContext", "CartProvider"]].map(async ([file, name]) => (await loadPage(`context/${file}.tsx`))[name]));
const html = (path, page) => new Promise((resolve, reject) => {
  let out = "";
  const sink = new Writable({ write(chunk, _, next) { out += chunk; next(); }, final(next) { resolve(out); next(); } });
  const { pipe } = renderToPipeableStream(h(Router, { path }, providers.reduceRight((child, P) => h(P, null, child), page)), { onAllReady() { pipe(sink); }, onError: reject });
});
const page = async (path, file = path, props) => html(path, await (await loadPage(`app${file}/page.tsx`)).default(props));
/** La misma página para quien eligió ver la web en dólares. */
const inUsd = async (path) => {
  const el = await (await loadPage(`app${path}/page.tsx`)).default();
  return withHooks((real) => ({ useContext: (c) => { const v = real.useContext(c); return v?.formatPrice ? { ...v, currency: "USD", formatPrice: (n, soles) => (soles ? v.formatPrice(n) : `$ ${(n / 3.7).toFixed(2)}`) } : v; } }), (Swap) => html(path, h(Swap, null, el)));
};
/** Páginas cuya visibilidad pone su layout (preguntas y legales). */
const inLayout = async (path) => html(path, await (await loadPage(`app${path}/layout.tsx`)).default({ children: h((await loadPage(`app${path}/page.tsx`)).default) }));
const mainOf = (text) => text.slice(text.indexOf("<main"), text.indexOf("</main>"));
/** «Contáctanos por TikTok» puede salir siempre: eso no es el juego. */
const SOLD = /games\/tiktok|tiktok-\d|Monedas de (<strong>)?TikTok|TikTok \(Monedas|\/tiktok\//;

test("catálogo: diez cantidades, sin descuento inventado, dentro del tope y con sus imágenes", () => {
  assert.deepEqual(MONEDAS.map((p) => [p.slug, p.name, p.nameEN, p.price]), [
    ["tiktok-350-monedas", "350 Monedas", "350 Coins", 16.9], ["tiktok-500-monedas", "500 Monedas", "500 Coins", 23.9],
    ["tiktok-1000-monedas", "1.000 Monedas", "1,000 Coins", 45.9], ["tiktok-2000-monedas", "2.000 Monedas", "2,000 Coins", 90.9],
    ["tiktok-3000-monedas", "3.000 Monedas", "3,000 Coins", 135.9], ["tiktok-4000-monedas", "4.000 Monedas", "4,000 Coins", 180.9],
    ["tiktok-5000-monedas", "5.000 Monedas", "5,000 Coins", 225.9], ["tiktok-10000-monedas", "10.000 Monedas", "10,000 Coins", 449.9],
    ["tiktok-20000-monedas", "20.000 Monedas", "20,000 Coins", 897.9], ["tiktok-30000-monedas", "30.000 Monedas", "30,000 Coins", 1345.9],
  ]);
  assert.equal(ALL_TIKTOK_PRODUCTS.length, MONEDAS.length);
  for (const p of MONEDAS) {
    assert.equal(p.priceOld, p.price, p.slug);
    assert.equal(tiktokCoins(p.slug), p.units, p.slug);
    assert.ok(p.units <= TIKTOK_MAX_COINS, p.slug);
    assert.ok(p.units * maxQuantity(p) <= TIKTOK_MAX_COINS && p.units * (maxQuantity(p) + 1) > TIKTOK_MAX_COINS, p.slug);
    assert.ok(existsSync(new URL(`../public${p.img}`, import.meta.url)), p.img);
  }
  assert.equal(Math.max(...MONEDAS.map((p) => p.units)), TIKTOK_MAX_COINS, "el tope es el paquete más grande");
  // Un paquete nunca sale más caro que juntar otros más pequeños (con lo más barato que se puede armar hasta esa cantidad).
  const least = new Map([[0, 0]]);
  for (let n = 50; n <= TIKTOK_MAX_COINS; n += 50) for (const p of MONEDAS) {
    const before = least.get(n - p.units);
    if (before !== undefined && before + p.price < (least.get(n) ?? Infinity) - 1e-9) least.set(n, before + p.price);
  }
  for (const p of MONEDAS) assert.ok(p.price <= least.get(p.units) + 1e-6, `${p.slug}: juntando otros sale S/ ${least.get(p.units).toFixed(2)}`);
  for (const [i, p] of MONEDAS.entries()) if (i) assert.ok(p.price / p.units < MONEDAS[i - 1].price / MONEDAS[i - 1].units, p.slug);
  for (const f of ["games/tiktok.jpg", "og/tiktok.jpg"]) assert.ok(existsSync(new URL(`../public/${f}`, import.meta.url)), f);
});

test("apagado en el código no sale en ninguna parte pública; encendido en el panel, sí", async () => {
  const sitemap = (await loadPage("app/sitemap.ts")).default, { SITE_URL } = await loadPage("config/site.ts");
  const slug = "tiktok-500-monedas", product = await loadPage("app/games/tiktok/[slug]/page.tsx");
  assert.equal(isVisible(gameKey("tiktok")), false, "nace apagado");
  for (const [state, shown] of [[OFF, false], [ON, true], [{ [gameKey("tiktok")]: false }, false]]) {
    config = state;
    const check = (text, where) => (shown ? assert.match : assert.doesNotMatch)(text, SOLD, `${where}: ${shown ? "encendido" : "apagado"}`);
    check(await page("/", ""), "inicio");
    check(await page("/games"), "/games");
    for (const path of ["/faq", "/terms", "/refunds", "/privacy"]) check(await inLayout(path), path);
    assert.equal((await sitemap()).some((e) => e.url === `${SITE_URL}/games/tiktok`), shown, "sitemap");
    const see = (key) => isVisible(key, state);
    const found = searchStore("monedas tiktok", games.filter((g) => see(gameKey(g.slug))), storeProducts().filter((p) => productShown(p, see)));
    assert.equal(found.games.some((g) => g.slug === "tiktok") || found.products.some((p) => p.game === "tiktok"), shown, "buscador");
    // Ningún otro juego lo enlaza: con él apagado sería un enlace roto.
    for (const g of ["/games/roblox", "/games/free-fire"]) assert.doesNotMatch(mainOf(await page(g)), SOLD, g);

    // Su página se comporta como la de cualquier juego oculto: sin índice ni datos para Google, y app/games/layout.tsx saca a quien llegue.
    const own = await page("/games/tiktok"), meta = await (await loadPage("app/games/tiktok/page.tsx")).generateMetadata();
    assert.equal(!!meta.robots, !shown, "Google no lo guarda apagado");
    assert.equal(!!(await product.generateMetadata({ params: Promise.resolve({ slug }) })).robots, !shown);
    assert.equal(/application\/ld\+json/.test(own), shown);
  }
  config = OFF;
});

test("la página dice todo antes de comprar, solo en soles y sin prometer de más", async () => {
  config = ON;
  const main = mainOf(await page("/games/tiktok")).replace(/&#x27;/g, "'");
  config = OFF;
  for (const text of [/Cuentas de Perú/, /Sin contraseña/, /abre una sesión en tu cuenta/, /sus reglas no permiten este tipo de recarga/, /te devolvemos tu dinero/, /horario de atención/,
    /Te recomendamos recargar tú mismo desde TikTok, para no arriesgar tu cuenta/, /Tengo 18 años o más y la cuenta es mía y de Perú/, /Máximo 30\.000 Monedas por pedido/, /Se paga solo en soles/, /Tu usuario de TikTok/]) assert.match(main, text);
  assert.doesNotMatch(main, /PayPal|Binance|por ID|solo tu usuario|no entramos a tu cuenta|en minutos|al instante|oficial|autorizad|garantiz|más barat|siempre/i);

  const def = GAME_DEFS.tiktok, plan = (EN) => def.plan({ group: "monedas", item: null, sel: {}, EN, viaChat: true, tabs: [] });
  for (const EN of [false, true]) {
    const p = plan(EN);
    assert.ok(p.confirm && !p.access && !p.chips.length);
    assert.doesNotMatch(JSON.stringify(p.how), /PayPal|Binance|WhatsApp|undefined/);
  }
  const { valid } = plan(false).field;
  for (const ok of ["ana.peru_1", "@Ana.Peru_1", " @ana ", "https://www.tiktok.com/@ana.peru?lang=es"]) assert.ok(valid(ok), ok);
  for (const no of ["", "Ana Pérez", "@", "ana.", "ana@gmail.com", "https://vm.tiktok.com/ZM123/", "a".repeat(25)]) assert.ok(!valid(no), no);
});

test("con la web en dólares, todos los precios de su página siguen en soles, como en el carrito y el pago", async () => {
  config = ON;
  const main = async (path) => (await inUsd(path)).replace(/<script[\s\S]*?<\/script>/g, "").replace(/<[^>]*>/g, " ");
  const own = await main("/games/tiktok"), other = await main("/games/stumble-guys");
  const { default: Client } = await loadPage("components/game/GameBuyClient.tsx");
  const chosen = await withHooks((real) => ({ useContext: (c) => { const v = real.useContext(c); return v?.formatPrice ? { ...v, currency: "USD", formatPrice: (n, soles) => (soles ? v.formatPrice(n) : "$ 9.99") } : v; } }),
    (Swap) => html("/games/tiktok/tiktok-500-monedas", h(Swap, null, h(Client, { game: "tiktok", group: "monedas", slug: "tiktok-500-monedas", faqs: [] }))));
  config = OFF;
  for (const p of MONEDAS) assert.ok(own.includes(`S/ ${amountText(p.price)}`), p.slug);
  assert.doesNotMatch(own, /\$ ?\d/);
  assert.match(other, /\$ \d/, "los demás juegos, en la moneda que eligió");
  assert.doesNotMatch(chosen, /\$ ?\d/);
  assert.equal(chosen.split("S/ 23.90").length - 1, 3, "tarjeta, Total y barra del celular");
});

test("con la web en dólares, también en soles en lo que encuentra el buscador y en su lista de deseos", async () => {
  config = ON;
  const p = storeProducts().find((x) => x.slug === "tiktok-1000-monedas"), other = storeProducts().find((x) => x.game === "stumble-guys");
  const wish = (x) => ({ slug: x.slug, name: x.name, game: "TikTok", gameSlug: x.game, img: x.img, price: x.price, priceOld: x.priceOld, tabLabel: "Monedas", region: "Perú", format: "Digital" });
  const { DealCard } = await loadPage("components/home/OffersSection.tsx"), { default: WishCard } = await loadPage("components/wishlist/WishCard.tsx");
  const draw = (el, more = {}) => withHooks((real) => ({ useContext: (c) => { const v = real.useContext(c); return v?.formatPrice ? { ...v, ...more, currency: "USD", formatPrice: (n, soles) => (soles ? v.formatPrice(n) : `$ ${(n / 3.7).toFixed(2)}`) } : v?.overrides ? { ...v, overrides: ON } : v; } }), (Swap) => html("/wishlist", h(Swap, null, el)));
  for (const el of [h(DealCard, { p }), h(WishCard, { item: wish(p), onRemove() {} })]) { const s = await draw(el); assert.match(s, /S\/ 45\.90/); assert.doesNotMatch(s, /\$ \d/); }
  for (const el of [h(DealCard, { p: other }), h(WishCard, { item: wish(other), onRemove() {} })]) assert.match(await draw(el), /\$ \d/, "los demás juegos, en la moneda que eligió");
  const EN = await draw(h(WishCard, { item: wish(p), onRemove() {} }), { lang: "EN" });
  config = OFF;
  assert.match(EN, /TikTok · Coins/); assert.match(EN, /Digital · Peru</);
});

test("su captura es obligatoria: ningún interruptor la quita, y a los demás juegos no les cambia nada", () => {
  const off = Object.fromEntries(Object.values(PROOF_FLOW_KEYS).map((k) => [k, false]));
  assert.equal(cartNeedsProof(["tiktok-500-monedas"], off), true);
  assert.equal(cartNeedsProof(["tiktok-500-monedas"], {}), true);
  assert.equal(cartNeedsProof(["pavos-800", "sg-250-gemas"], off), false);
});

test("Google, preguntas y términos: se aprueba desde su app, solo en soles y sin códigos por el chat", async () => {
  const d = tabDescription("tiktok", "monedas", ON);
  assert.match(d, /Sin contraseña: apruebas desde tu app de TikTok\./);
  assert.ok(d.length >= 70 && d.length <= 155, `${d.length}: ${d}`);
  const faq = (state, EN) => faqList(EN, (key) => isVisible(key, state)).map((f) => f.a).join("\n");
  assert.match(faq(ON, false), /Las Monedas de TikTok se pagan solo en soles: Yape, Plin o transferencia\./);
  assert.match(faq(ON, false), /mándalo por el mismo chat\. Con las Monedas de TikTok, los códigos no van en el chat: los escribes en la casilla que te sale en la página de tu pedido\. Nunca escribas tu contraseña/);
  assert.match(faq(ON, true), /TikTok Coins are paid in soles only[\s\S]*For TikTok Coins, codes don’t go in the chat/);
  for (const EN of [false, true]) assert.doesNotMatch(faq(OFF, EN), /TikTok Coins|Monedas de TikTok/);
  config = ON;
  const terms = (await inLayout("/terms")).replace(/<[^>]*>/g, "");
  config = OFF;
  assert.match(terms, /Las Monedas de TikTok se pagan solo en soles: Yape, Plin o transferencia \(sección 11\)\./);
  assert.match(terms, /te recomendamos recargar tú mismo, desde TikTok, para no arriesgar tu cuenta/);
});

const line = (slug, extra = {}) => {
  const p = MONEDAS.find((x) => x.slug === slug);
  return { slug, name: p.name, img: p.img, price: p.price, priceOld: p.priceOld, region: p.region, format: p.format, tabLabel: p.tabLabel, quantity: 1, orderData: { gameName: "ana.peru", terms: TIKTOK_TERMS }, ...extra };
};
const pavos = { slug: "pavos-800", name: "800 V-Bucks", img: "", price: 22.9, priceOld: 22.9, region: "Global", format: "Digital", tabLabel: "Pavos", quantity: 1, orderData: { platform: "epic" } };

test("el carrito: solo, un usuario, hasta 30.000 y con el aviso aceptado", () => {
  const a = line("tiktok-1000-monedas"), b = line("tiktok-500-monedas"), other = line("tiktok-350-monedas", { orderData: { gameName: "juan", terms: TIKTOK_TERMS } });
  assert.equal(tiktokIssue([pavos, pavos]), null, "a los demás juegos no les cambia nada");
  assert.equal(tiktokIssue([]), null);
  assert.equal(tiktokIssue([a, { ...b, quantity: 58 }]), null, "justo 30.000");
  assert.equal(tiktokIssue([a, { ...b, quantity: 59 }]), "max");
  assert.equal(tiktokIssue([line("tiktok-30000-monedas")]), null);
  assert.equal(tiktokIssue([line("tiktok-30000-monedas"), line("tiktok-350-monedas")]), "max");
  assert.equal(tiktokIssue([a, other]), "user");
  assert.equal(tiktokIssue([a, line("tiktok-350-monedas", { orderData: { gameName: "@Ana.Peru", terms: TIKTOK_TERMS } })]), null, "el mismo usuario escrito de otra forma");
  assert.equal(tiktokIssue([pavos, a]), "alone");
  for (const t of Object.values(TIKTOK_TEXT)) for (const [es, en] of Object.values(t)) { assert.match(es, /^[A-ZÁ-Ú]/); assert.notEqual(es, en); assert.doesNotMatch(es + en, /undefined|NaN/); }

  assert.equal(missingData(a, false), "");
  assert.equal(missingData({ ...a, orderData: { terms: TIKTOK_TERMS } }, false), "tu usuario de TikTok");
  assert.equal(missingData({ ...a, orderData: { gameName: "Ana Pérez", terms: TIKTOK_TERMS } }, false), "tu usuario de TikTok");
  for (const terms of [undefined, "", "2026-01-01"]) assert.equal(missingData({ ...a, orderData: { gameName: "ana", terms } }, false), "que aceptes sus condiciones");
  assert.equal(regionLabel(a, true), "Peru");

  // Al recargar la web, lo aceptado sigue y el precio es el de hoy.
  const [saved] = refreshCartFull(cleanCart(JSON.parse(JSON.stringify([{ ...a, price: 1 }]))), false).items;
  assert.deepEqual([saved.orderData, saved.price], [a.orderData, 45.9]);
  assert.equal(lineKey(saved), lineKey(a));
});

test("solo en soles, aunque el cliente vea la web en dólares", () => {
  assert.ok(hasTiktok([line("tiktok-350-monedas")]) && !hasTiktok([pavos]));
  for (const currency of ["PEN", "USD"]) assert.ok(methodsFor(currency, true).every((m) => !paysInUsd(m)));
  assert.deepEqual(methodsFor("USD"), ["paypal", "binance"]);
  assert.deepEqual(methodsFor("PEN"), methodsFor("PEN", true));
});

test("el pedido lleva el usuario y lo aceptado, y se entiende cada rechazo del servidor", () => {
  const paying = { method: "yape", contact: { name: "Ana", email: "a@b.co", phone: "999888777" }, items: [line("tiktok-1000-monedas")], total: 45.9, number: "1", key: "k", at: 0 };
  const { order } = buildOrder(paying, null, "ES");
  assert.deepEqual(order.items[0].details, { gameName: "ana.peru", terms: TIKTOK_TERMS });
  assert.equal(order.currency, "PEN");
  assert.equal(buildOrder({ ...paying, items: [pavos] }, null, "ES").order.items[0].details.terms, undefined);
  assert.match(whatsappOrderText(paying, false), /Usuario de TikTok: ana\.peru/);

  const generic = saveProblem({ status: 400, error: "x" }, false).text, seen = new Set();
  for (const code of ["TIKTOK_OFF", "TIKTOK_ALONE", "TIKTOK_PEN", "TIKTOK_USER", "TIKTOK_MAX", "TIKTOK_TERMS"]) for (const EN of [false, true]) {
    const { text, badProof, needsProof } = saveProblem({ status: code === "TIKTOK_OFF" ? 409 : 400, code, error: "x" }, EN);
    assert.match(text, /TikTok/, code);
    assert.match(text, EN ? /Already paid\?/ : /¿Ya pagaste\?/, "casi todos ya pagaron cuando lo leen");
    assert.ok(text !== generic && !seen.has(text) && !badProof && !needsProof, code);
    seen.add(text);
  }
});

test("«Comprar de nuevo» no lo pone en el carrito: hay que volver a aceptar en su página", () => {
  const past = { id: "tiktok-500-monedas", name: "500 Monedas", price: 23.9, quantity: 1, details: { gameName: "ana.peru", terms: TIKTOK_TERMS } };
  const [on] = planAgain([past], { EN: false, overrides: ON });
  assert.equal(on.kind, "page");
  assert.equal(on.href, "/games/tiktok/tiktok-500-monedas");
  assert.equal(on.data.terms, undefined);
  assert.equal(planAgain([past], { EN: false, overrides: OFF })[0].kind, "gone");
});
