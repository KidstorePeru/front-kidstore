// Buscador de la tienda (src/lib/search.ts) y precio «desde» de las tarjetas (src/lib/storeProducts.ts).
// Ejecutar: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { registerHooks } from "node:module";

const find = (base) => [".ts", ".tsx", "/index.ts"].map((ext) => `${base}${ext}`).find((p) => existsSync(new URL(p)));
registerHooks({
  resolve(spec, ctx, next) {
    const base = spec.startsWith("@/") ? new URL(`../src/${spec.slice(2)}`, import.meta.url).href
      : /^\.\.?\//.test(spec) && ctx.parentURL?.includes("/src/") ? new URL(spec, ctx.parentURL).href : null;
    return next((base && find(base)) ?? spec, ctx);
  },
});
const { games } = await import("../src/data/games.ts");
const { searchStore } = await import("../src/lib/search.ts");
const { bestDeals, discountOf, gamePrices, storeProducts } = await import("../src/lib/storeProducts.ts");

const search = (q, products = storeProducts(0)) => searchStore(q, games, products);
const slugs = (r) => r.games.map((g) => g.slug);

test("buscador: faltas de ortografía comunes", () => {
  for (const [typed, game, fixed] of [["fornite", "fortnite", "fortnite"], ["pabos", "fortnite", "pavos"], ["roblos", "roblox", "roblox"], ["genshin inpact", "genshin-impact", "genshin impact"],
    ["marvel ribals", "marvel-rivals", "marvel rivals"], ["dimantes", "free-fire", "diamantes"]]) {
    const r = search(typed);
    assert.ok(slugs(r).includes(game), `${typed} → ${slugs(r)}`);
    assert.equal(r.fixed, fixed);
  }
  for (const typed of ["frifire", "robucks"]) assert.equal(slugs(search(typed)).length, 1, typed);
});

test("buscador: lo que no se vende no se parece a nada", () => {
  for (const q of ["steam", "valorant", "minecraft", "zelda", "netflix", "clash royale", "spotify", "playstation", "xx", "<script>alert(1)</script>", "(((", "\\", "a".repeat(80)]) {
    const r = search(q);
    assert.deepEqual([r.games.length, r.products.length, r.fixed], [0, 0, undefined], q);
  }
});

test("buscador: bien escrito no se corrige y «robux» empieza por las cantidades principales", () => {
  assert.equal(search("fortnite").fixed, undefined);
  assert.deepEqual(search("robux").products.slice(0, 5).map((p) => p.slug), [80, 500, 1000, 2000, 5000].map((n) => `usuario-${n}-robux`));
  assert.equal(search("600 robux").products[0].slug, "usuario-600-robux");
});

test("tarjeta de juego: el precio «desde» no cuenta lo oculto en el panel", () => {
  const ff = games.find((g) => g.slug === "free-fire");
  const all = [...ff.products].sort((a, b) => a.price - b.price);
  assert.equal(gamePrices(ff, () => true).from, all[0].price);
  assert.equal(gamePrices(ff, (k) => k !== `free-fire:product:${all[0].slug}`).from, all.find((p) => p.slug !== all[0].slug).price);
  assert.equal(gamePrices(ff, () => false).from, all[0].price); // todo oculto: el juego tampoco se ve
});

test("ofertas de la portada: las que tienen fecha se van solas", () => {
  const during = Date.parse("2027-01-06T23:59:00Z"), after = Date.parse("2027-01-07T00:00:00Z");
  const dated = (clock) => bestDeals(storeProducts(clock)).filter((p) => p.offerEnd);
  assert.deepEqual(dated(during).map((p) => [p.slug, discountOf(p)]), [["pack-dorado-tactico", 50], ["pack-leyendas-glaciales", 50]]);
  assert.equal(dated(after).length, 0);
});
