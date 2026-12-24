// Entradas de Pokémon GO: el Área Silvestre 2026 ya pasó. No se vende, pero los pedidos viejos la siguen reconociendo y el
// dueño puede volver a mostrarla desde el panel. Y el texto de PayPal, sin porcentajes que no se cumplan. Ejecutar: npm test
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

test("la entrada de un evento que ya pasó no se vende en ningún sitio", () => {
  assert.ok(!shown({}).includes(ticket.slug));
  assert.ok(shown({}).includes("pokecoins-550") && shown({}).includes("pase-go-deluxe"), "el resto de Pokémon GO sigue");
  const visible = storeProducts(0).filter((p) => productShown(p, (k) => isVisible(k)));
  for (const q of ["area silvestre", "entrada pokemon", "wild area"]) assert.ok(!searchStore(q, games, visible).products.some((p) => p.slug === ticket.slug), q);
  assert.doesNotMatch(JSON.stringify(GAME_LINES), /entradas|tickets/i);
});

test("un carrito viejo con la entrada avisa y no se puede pagar", () => {
  assert.equal(hiddenInStore(ticket, {}), true);
  assert.equal(hiddenInStore({ slug: "pokecoins-550", tabLabel: "Pokémonedas" }, {}), false);
});

test("los pedidos viejos y el panel la siguen reconociendo, y al mostrarla desde el panel vuelve", () => {
  assert.equal(gameNameOf(ticket), "Pokémon GO");
  assert.equal(CATALOG.find((g) => g.slug === "pokemon-go").products.find((p) => p.slug === ticket.slug)?.name, "Área Silvestre de Pokémon GO 2026");
  assert.ok(shown({ [TAB]: true }).includes(ticket.slug));
  assert.equal(hiddenInStore(ticket, { [TAB]: true }), false);
});

test("PayPal: el texto dice las comisiones de verdad, sin un total en % que cambia con el monto", () => {
  for (const t of [es, en]) assert.deepEqual(t.checkout.descPaypal.match(/[\d.]+ ?%/g), ["5.4%"]);
});
