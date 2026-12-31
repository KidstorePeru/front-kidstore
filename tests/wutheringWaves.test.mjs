// Wuthering Waves por UID (31 dic 2026): lo compra el equipo a un proveedor en dólares. Costos y precio oficial de ese día.
import { test } from "node:test";
import assert from "node:assert/strict";
import { loadPage } from "./paginas.mjs";

const { LUNITA, PASES, ALL_WW_PRODUCTS } = await loadPage("data/wutheringwaves.ts");
const { currentOf } = await loadPage("lib/cartRefresh.ts");

/** Costo en dólares y precio en el App Store de Perú (el de 3.280 no sale en su lista pública). */
const COST = { "lunita-60": 0.78, "lunita-300": 4.28, "lunita-980": 12.41, "lunita-1980": 25.69, "lunita-3280": 42.83, "lunita-6480": 89.16, "pase-mensual": 4 };
const OFFICIAL = { "lunita-300": 22.9, "lunita-980": 69.9, "lunita-1980": 129.9, "lunita-6480": 449.9, "pase-mensual": 22.9 };

test("Por UID: los precios de la tienda, y con acceso a la cuenta no cambian", () => {
  assert.deepEqual(LUNITA.map((p) => [p.slug, p.priceUID, p.priceCuenta]), [
    ["lunita-60", 4.99, 4.99], ["lunita-300", 20.9, 18.9], ["lunita-980", 55.9, 45.9],
    ["lunita-1980", 111.9, 89.9], ["lunita-3280", 184.9, 144.9], ["lunita-6480", 364.9, 279.9],
  ]);
  assert.deepEqual(PASES.map((p) => [p.slug, p.priceUID, p.priceCuenta]), [["pase-mensual", 20.9, 18.99]]);
});

test("Por UID se gana al menos 13 % con el dólar a 3.55 y nunca se cobra más que el juego", () => {
  for (const p of ALL_WW_PRODUCTS) {
    assert.ok((p.priceUID - COST[p.slug] * 3.55) / p.priceUID >= 0.13, p.slug);
    if (OFFICIAL[p.slug]) assert.ok(p.priceUID < OFFICIAL[p.slug], p.slug);
    assert.ok(p.priceUID >= p.priceCuenta, p.slug);
  }
});

test("60 Lunitas va sin precio tachado: en el App Store de Perú cuesta S/ 4.90", () => {
  const p = LUNITA.find((x) => x.slug === "lunita-60");
  assert.deepEqual([p.priceOldUID, p.priceOldCuenta], [p.priceUID, p.priceCuenta]);
});

test("Por UID, cuanto más grande el paquete menos cuesta cada Lunita", () => {
  const each = LUNITA.map((p) => p.priceUID / Number(p.slug.split("-")[1]));
  for (let i = 1; i < each.length; i++) assert.ok(each[i] < each[i - 1], LUNITA[i].slug);
});

test("Un carrito guardado con el precio de antes pasa al de hoy, según el método", () => {
  const line = (slug) => ({ slug, name: "x", img: "", price: 1, priceOld: 1, region: "", format: "", quantity: 1, tabLabel: "" });
  for (const p of ALL_WW_PRODUCTS) {
    assert.equal(currentOf(line(`${p.slug}-uid`), false, Date.now()).price, p.priceUID);
    assert.equal(currentOf(line(`${p.slug}-cuenta`), false, Date.now()).price, p.priceCuenta);
  }
});
