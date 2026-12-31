// Brawl Stars (dic 2026): Gemas y pases entrando a la cuenta con su Supercell ID: el correo y un código, sin contraseña.
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { loadPage } from "./paginas.mjs";

const { GEMAS_BRAWL, PASES_BRAWL, ALL_BRAWL_STARS_PRODUCTS } = await loadPage("data/brawlstars.ts");
const { GAME_DEFS } = await loadPage("components/game/gameBuyConfigs.tsx");
const P = await loadPage("lib/paymentProof.ts");
const { storeProducts, productHref } = await loadPage("lib/storeProducts.ts");
const { CATALOG } = await loadPage("config/catalog.ts");
const { GROUP_PAGES } = await loadPage("lib/seo.ts");
const { games } = await loadPage("data/games.ts");
const { gameMatches } = await loadPage("lib/search.ts");
const { maxQuantity } = await loadPage("lib/cartLine.ts");
const { buildStep } = await loadPage("components/orders/NextStep.tsx");
const { quickReplies } = await loadPage("components/admin/quickReplies.ts");
const { accountsOf, sharersOf, accessState } = await loadPage("components/orders/access.ts");

test("Las Gemas, los pases y los precios que dio la tienda, sin descuentos inventados", () => {
  assert.deepEqual(GEMAS_BRAWL.map((p) => [p.name, p.nameEN, p.price]), [
    ["30 Gemas", "30 Gems", 5.9], ["80 Gemas", "80 Gems", 14.99], ["170 Gemas", "170 Gems", 22.9], ["360 Gemas", "360 Gems", 42.9],
    ["950 Gemas", "950 Gems", 105.9], ["2.000 Gemas", "2,000 Gems", 214.9],
  ]);
  assert.deepEqual(PASES_BRAWL.map((p) => [p.slug, p.name, p.price]), [["brawl-pass", "Brawl Pass", 22], ["brawl-pass-plus", "Brawl Pass Plus", 29.99], ["brawl-cup-pro-pass", "Brawl Cup - Pro Pass", 59.9]]);
  assert.equal(new Set(ALL_BRAWL_STARS_PRODUCTS.map((p) => p.id)).size, ALL_BRAWL_STARS_PRODUCTS.length);
  for (const p of ALL_BRAWL_STARS_PRODUCTS) {
    assert.equal(p.priceOld, p.price, p.slug);
    if (p.units) assert.equal(p.slug, `brawl-${p.units}-gemas`);
    assert.ok(existsSync(new URL(`../public${p.img}`, import.meta.url)), p.img);
    assert.equal(P.productGroup(p.slug), p.tab === "pases" ? "brpases" : "brgemas");
    assert.equal(productHref(storeProducts(0).find((x) => x.slug === p.slug)), `/games/brawl-stars/${p.slug}`);
  }
  const shop = games.find((g) => g.slug === "brawl-stars"), cat = CATALOG.find((g) => g.slug === "brawl-stars");
  assert.ok(existsSync(new URL(`../public${shop.image}`, import.meta.url)));
  assert.equal(shop.products.length, 9);
  assert.deepEqual(Object.keys(GROUP_PAGES["brawl-stars"]), cat.tabs.map((t) => t.id));
  for (const q of ["brawl stars", "brawlstars", "brawl pass", "supercell", "gemas"]) assert.ok(gameMatches(shop, q), q);
});

test("Se entra con el correo y un código: su página no pregunta nada y nunca pide una contraseña", () => {
  assert.equal(P.deliveryKind(["brawl-30-gemas", "brawl-pass"]), "brawl");
  assert.equal(P.accessGameName("brawl"), "Brawl Stars");
  assert.deepEqual(["brawl", "lol", "multi", "access", "gift", null].map(P.codeLogin), [true, false, false, false, false, false]);
  const def = GAME_DEFS.brawl;
  for (const g of def.groups) for (const EN of [false, true]) for (const viaChat of [false, true]) {
    const plan = def.plan({ group: g.id, item: g.items[0], sel: {}, EN, viaChat, tabs: ["gemas", "pases"] });
    assert.deepEqual([plan.chips, plan.field, plan.access], [[], undefined, "Brawl Stars"]);
    const text = JSON.stringify([plan.how.steps, plan.how.faqs]);
    assert.match(text, EN ? /Supercell ID email/ : /correo de tu Supercell ID/);
    assert.doesNotMatch(text, EN ? /two-step|phone/ : /dos pasos|celular/);
    assert.equal(/WhatsApp/.test(text), !viaChat);
    for (const m of text.matchAll(/contraseña|password/g)) assert.match(text.slice(Math.max(0, m.index - 25), m.index), /no usa |ninguna |has no |need any /, "solo para decir que no hace falta");
  }
});

test("Los pases son uno por cuenta; las Gemas, las que quiera", () => {
  for (const p of PASES_BRAWL) assert.equal(maxQuantity(p), 1, p.slug);
  for (const p of GEMAS_BRAWL) assert.equal(maxQuantity(p), Infinity, p.slug);
});

test("Atajos del panel: piden el correo y el código, no la contraseña", () => {
  const all = (slugs, status) => quickReplies({ customerName: "Ana", total: 1, currency: "PEN", formData: {}, items: slugs.map((slug) => ({ slug, name: slug, quantity: 1, price: 1 })) }, status).flatMap((g) => g.replies);
  const only = all(["brawl-30-gemas"], "procesando"), text = (list, id) => list.find((r) => r.id === id)?.text ?? "";
  assert.match(text(only, "acc-button"), /correo de tu Supercell ID/);
  assert.match(text(only, "acc-code"), /código de Supercell/);
  for (const id of ["acc-ready", "acc-code-again", "acc-wrong", "acc-nologin"]) assert.ok(text(only, id), id);
  for (const r of only.filter((x) => x.id.startsWith("acc-"))) assert.doesNotMatch(r.text.replace("No necesitamos ninguna contraseña", ""), /contraseña|celular/, r.id);
  assert.equal(new Set(only.map((r) => r.id)).size, only.length);
  assert.equal(all(["brawl-30-gemas"], "entregado").some((r) => r.id === "done-pass"), false);
  // Junto a otro juego se pide la contraseña del otro, y se dice que en Brawl Stars no hace falta.
  const mix = all(["brawl-30-gemas", "tft-coins-575"], "procesando");
  assert.match(text(mix, "acc-button"), /De Brawl Stars solo necesitamos el correo.*Tu contraseña viaja cifrada/s);
  assert.match(text(mix, "acc-ready"), /código de Supercell/);
  assert.doesNotMatch(text(all(["lol-575-rp", "tft-coins-575"], "procesando"), "acc-button"), /Brawl Stars/);
});

test("Atajos con un regalo de Fortnite o algo por ID: solo se nombra la cuenta de Brawl Stars", () => {
  const all = (slugs, status) => quickReplies({ customerName: "Ana", total: 1, currency: "PEN", formData: {}, items: slugs.map((slug) => ({ slug, name: slug, quantity: 1, price: 1 })) }, status).flatMap((g) => g.replies);
  for (const other of ["v2:/17fe9b7908485ae800e611cbff3108d419b46d243de656a1678d62ebf1431087", "pase-batalla", "ff-341-diamantes", "usuario-1000-robux"]) {
    const list = all(["brawl-30-gemas", other], "procesando").filter((r) => r.id.startsWith("acc-"));
    assert.deepEqual(list.map((r) => r.id), ["acc-button", "acc-ready", "acc-code", "acc-code-again", "acc-wrong", "acc-nologin"], other);
    for (const r of list) assert.doesNotMatch(r.text.replace("No necesitamos ninguna contraseña", ""), /Fortnite|Free Fire|Roblox|contraseña/, `${other} ${r.id}`);
    assert.equal(all(["brawl-30-gemas", other], "entregado").some((r) => r.id === "done-pass"), false, other);
  }
  // Los demás juegos con un regalo: lo mismo, sin pedir la cuenta de Fortnite
  const genshin = all(["cristales-300", "pase-batalla"], "procesando").find((r) => r.id === "acc-button").text;
  assert.match(genshin, /tu cuenta de Genshin Impact/);
  assert.doesNotMatch(genshin, /Fortnite|cada una por separado/);
});

test("Su pedido: se pide el correo, y al recibirlo se le dice que esté atento al código", () => {
  const gemas = { id: "brawl-30-gemas", name: "30 Gemas" }, rp = { id: "lol-575-rp", name: "575 RP", details: { server: "LAN" } };
  const step = (kind, items, got = [], { EN = false, closed = false } = {}) => {
    const access = accessState(items, got.map((item, n) => ({ id: n + 1, kind: "access", accessAvailable: true, item })));
    const s = buildStep({ EN, isNew: false, closed, status: "processing", note: null, kind, mode: null, access, accessSent: !access.left && !!got.length, canSendAccess: true, refund: null, refundShot: false, newProof: false, clubCode: false, clubSent: false });
    return [s.turn, s.tag, s.title, s.text];
  };
  assert.deepEqual(step("brawl", [gemas]), [true, undefined, "Envíanos el acceso a tu cuenta de Brawl Stars", "Solo necesitamos el correo de tu Supercell ID, sin contraseña. Va cifrado y se borra al terminar."]);
  for (const [kind, items, got] of [["brawl", [gemas], ["30 Gemas"]], ["multi", [gemas, rp], ["30 Gemas", "575 RP · LAN"]]]) {
    const [turn, tag, , text] = step(kind, items, got);
    assert.deepEqual([turn, tag], [false, "Atento a tu correo"]);
    assert.match(text, /Supercell te enviará un código/);
    assert.equal(step(kind, items, got, { closed: true })[1], undefined); // fuera de horario todavía no entramos
    assert.match(step(kind, items, got, { EN: true })[3], /Supercell will send you a code/);
  }
  assert.match(step("multi", [gemas, rp], ["575 RP · LAN"])[3], /Solo necesitamos el correo de tu Supercell ID/);
  assert.match(step("multi", [gemas, rp], ["30 Gemas"])[3], /tu cuenta de Riot Games/);
  assert.equal(step("lol", [rp], ["575 RP · LAN"])[1], undefined);
});

test("Con otro juego son dos cuentas, y nunca se ofrece usar la misma", () => {
  const list = accountsOf([{ id: "brawl-30-gemas", name: "30 Gemas" }, { id: "brawl-pass", name: "Brawl Pass" }, { id: "lol-575-rp", name: "575 RP", details: { server: "LAN" } }]);
  assert.deepEqual(list.map((a) => [a.key, a.names]), [["brawl", ["30 Gemas", "Brawl Pass"]], ["lolLAN", ["575 RP · LAN"]]]);
  for (const a of list) assert.deepEqual(sharersOf(a, list), []);
  const dialog = readFileSync(new URL("../src/components/orders/AccessDialog.tsx", import.meta.url), "utf8");
  assert.match(dialog, /password: byCode \? "" : password/); // lo que escribió para otra cuenta no se manda con esta
});
