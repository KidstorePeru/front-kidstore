// Entradas de Pokémon GO: el dueño vende la del evento de cada mes (dic 2026), así que por defecto se muestran y solo las
// apaga el panel. Y el texto de PayPal, sin porcentajes que no se cumplan. Ejecutar: npm test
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
const { isVisible, tabKey } = await import("../src/config/visibility.ts");
const { CATALOG } = await import("../src/config/catalog.ts");
const { searchStore } = await import("../src/lib/search.ts");
const { productShown, storeProducts } = await import("../src/lib/storeProducts.ts");
const { hiddenInStore, gameNameOf } = await import("../src/lib/cartVisibility.ts");
const { GAME_LINES } = await import("../src/app/faq/questions.ts");
const { es } = await import("../src/i18n/es.ts");
const { en } = await import("../src/i18n/en.ts");

const ticket = { slug: "entrada-area-silvestre-2026", tabLabel: "Entradas" };
const TAB = tabKey("pokemon-go", "entradas");
const shown = (overrides) => storeProducts(0).filter((p) => productShown(p, (k) => isVisible(k, overrides))).map((p) => p.slug);

test("las entradas de evento se venden (cada mes hay una): tienda, buscador, preguntas frecuentes y carrito", () => {
  assert.ok(shown({}).includes(ticket.slug));
  const visible = storeProducts(0).filter((p) => productShown(p, (k) => isVisible(k)));
  for (const q of ["area silvestre", "entrada pokemon", "wild area"]) assert.ok(searchStore(q, games, visible).products.some((p) => p.slug === ticket.slug), q);
  assert.match(JSON.stringify(GAME_LINES), /entradas/i);
  assert.equal(hiddenInStore(ticket, {}), false);
});

test("el dueño puede apagarlas desde el panel: salen de la tienda y un carrito viejo no se puede pagar", () => {
  assert.ok(!shown({ [TAB]: false }).includes(ticket.slug));
  assert.ok(shown({ [TAB]: false }).includes("pase-go-deluxe"), "el resto de Pokémon GO sigue");
  assert.equal(hiddenInStore(ticket, { [TAB]: false }), true);
  assert.equal(gameNameOf(ticket), "Pokémon GO");
  assert.equal(CATALOG.find((g) => g.slug === "pokemon-go").products.find((p) => p.slug === ticket.slug)?.name, "Área Silvestre de Pokémon GO 2026");
});

test("PayPal: el texto dice las comisiones de verdad, sin un total en % que cambia con el monto", () => {
  for (const t of [es, en]) assert.deepEqual(t.checkout.descPaypal.match(/[\d.]+ ?%/g), ["5.4%"]);
});
