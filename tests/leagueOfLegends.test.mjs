// League of Legends (dic 2026): RP entrando a la cuenta del cliente, solo LAN y LAS.
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { loadPage } from "./paginas.mjs";

const { RP } = await loadPage("data/leagueoflegends.ts");
const { GAME_DEFS } = await loadPage("components/game/gameBuyConfigs.tsx");
const { deliveryKind, productGroup, gameOf, accessGameName } = await loadPage("lib/paymentProof.ts");
const { storeProducts, productHref } = await loadPage("lib/storeProducts.ts");
const { buildOrder } = await loadPage("components/checkout/saveOrder.ts");
const { itemDetails, regionLabel } = await loadPage("components/checkout/itemDetails.ts");

test("Los paquetes y precios que dio la tienda: el total es la base más el regalo", () => {
  assert.deepEqual(RP.map((p) => [p.name, p.units, p.bonus ?? 0, p.price]), [
    ["575 RP", 575, 0, 18.9], ["1.380 RP", 1275, 105, 39.9], ["2.800 RP", 2525, 275, 74.9], ["4.500 RP", 4025, 475, 114.9],
    ["6.500 RP", 5750, 750, 164.9], ["13.500 RP", 11525, 1975, 319.9], ["33.500 RP", 28225, 5275, 779.9], ["60.200 RP", 49550, 10650, 1379],
  ]);
  for (const p of RP) {
    const total = Number(p.name.replace(/\D/g, ""));
    assert.equal(p.units + (p.bonus ?? 0), total);
    assert.equal(p.slug, `lol-${total}-rp`);
    assert.equal(p.nameEN.replace(/\D/g, ""), String(total));
    assert.equal(p.priceOld, p.price, "sin descuentos inventados");
    assert.ok(existsSync(new URL(`../public${p.img}`, import.meta.url)), p.img);
    assert.equal(productGroup(p.slug), "lolrp");
    assert.equal(productHref(storeProducts(0).find((x) => x.slug === p.slug)), `/games/league-of-legends/${p.slug}`);
  }
  assert.ok(existsSync(new URL("../public/games/league-of-legends.jpg", import.meta.url)));
});

test("Se entra a su cuenta de Riot, y su página pide el servidor (LAN o LAS) y con qué inicia sesión", () => {
  assert.equal(gameOf("lol-575-rp"), "lol");
  assert.equal(deliveryKind(["lol-575-rp", "lol-1380-rp"]), "lol");
  assert.equal(accessGameName("lol"), "Riot Games");
  const def = GAME_DEFS.lol, plan = def.plan({ group: "rp", item: def.groups[0].items[1], sel: { server: "las" }, EN: false, viaChat: true, tabs: ["rp"] });
  assert.deepEqual(plan.chips.map((c) => [c.key, c.options.map((o) => o.id)]), [["server", ["lan", "las"]], ["platform", ["riot", "google", "facebook", "xbox", "playstation"]]]);
  assert.equal(plan.field, undefined, "nunca se escribe el usuario ni la contraseña en la página");
  assert.equal(def.groups[0].items[0].gets, undefined);
  assert.deepEqual(def.groups[0].items[1].gets, ["1.275 + 105 de regalo", "1,275 + 105 bonus"]);
});

test("El pedido guarda el servidor y con qué inicia sesión", () => {
  const p = RP[1], item = { slug: p.slug, name: p.name, img: p.img, price: p.price, priceOld: p.priceOld, region: p.region, format: p.format, tabLabel: p.tabLabel, quantity: 1, orderData: { server: "LAS", platform: "riot" } };
  const [it] = buildOrder({ method: "yape", contact: { name: "Ana", email: "a@b.co", phone: "1" }, items: [item], total: p.price, number: "1", key: "k" }, null, "ES").order.items;
  assert.equal(it.details.server, "LAS");
  assert.equal(it.details.platform, "Riot");
  assert.deepEqual(itemDetails(item, true).map((d) => d.value).sort(), ["LAS", "Riot"]);
  assert.equal(regionLabel(item, false), "LAN / LAS");
});

test("Los precios de miles se leen con coma (S/ 1,379.00) y lo que se copia para pagar va sin ella", async () => {
  const { amountText } = await loadPage("lib/money.ts"), { money } = await loadPage("components/checkout/payment.ts");
  assert.deepEqual([0, 18.9, 999.99, 1379, 12758, 1234567.891].map(amountText), ["0.00", "18.90", "999.99", "1,379.00", "12,758.00", "1,234,567.89"]);
  assert.equal(money(1379, false), "S/ 1,379.00");
  const sheet = await (await import("node:fs/promises")).readFile(new URL("../src/components/checkout/PaymentSheet.tsx", import.meta.url), "utf8");
  assert.match(sheet, /<CopyButton text=\{p\.total\.toFixed\(2\)\}/); // Yape y los bancos no aceptan la coma al pegar
});
