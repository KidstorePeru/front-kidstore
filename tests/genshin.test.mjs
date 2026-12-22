// Crononúcleos de Genshin: mismas cantidades y precios que los Cristales (src/data/genshinimpact.ts).
// Ejecutar: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { ALL_GENSHIN_PRODUCTS, CRISTALES, CRONONUCLEOS } from "../src/data/genshinimpact.ts";

test("Crononúcleos: iguales a los Cristales en cantidades, precios y bono", () => {
  assert.deepEqual(CRONONUCLEOS.map((p) => p.slug), [60, 300, 980, 1980, 3280, 6480].map((n) => `crononucleos-${n}`));
  CRONONUCLEOS.forEach((p, i) => {
    const c = CRISTALES[i];
    assert.deepEqual([p.price, p.priceOld, p.badge, p.amount, p.bonus], [c.price, c.priceOld, c.badge, c.amount, c.bonus]);
    assert.ok(existsSync(`public${p.img}`), p.img);
    assert.ok(![p.name, p.nameEN, p.description, p.tabLabel].join(" ").match(/cristal|crystal/i), p.slug);
  });
  assert.deepEqual([CRONONUCLEOS[3].name, CRONONUCLEOS[3].nameEN], ["1.980 Crononúcleos", "1,980 Chronal Nexus"]);
  assert.equal(new Set(ALL_GENSHIN_PRODUCTS.map((p) => p.slug)).size, ALL_GENSHIN_PRODUCTS.length);
  assert.equal(new Set(ALL_GENSHIN_PRODUCTS.map((p) => p.id)).size, ALL_GENSHIN_PRODUCTS.length);
});
