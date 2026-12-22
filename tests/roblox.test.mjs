// Robux con solo el usuario: todas las cantidades del proveedor y su precio (src/data/roblox.ts).
// Ejecutar: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { ALL_ROBLOX_PRODUCTS, ROBLOX_CATALOG, SOLO_USUARIO, VIA_CUENTA, usuarioPrice } from "../src/data/roblox.ts";

test("se venden las 59 cantidades: de 10 en 10 hasta 100 y de 100 en 100 hasta 5.000", () => {
  assert.equal(SOLO_USUARIO.length, 59);
  assert.deepEqual(SOLO_USUARIO.slice(0, 12).map((p) => p.robux), [10, 20, 30, 40, 50, 60, 70, 80, 90, 100, 200, 300]);
  assert.equal(SOLO_USUARIO.at(-1).robux, 5000);
  assert.equal(new Set(ROBLOX_CATALOG.map((p) => p.slug)).size, ROBLOX_CATALOG.length);
  for (const p of SOLO_USUARIO) assert.equal(p.slug, `usuario-${p.robux}-robux`);
  assert.deepEqual([SOLO_USUARIO.find((p) => p.robux === 1500).name, SOLO_USUARIO.find((p) => p.robux === 1500).nameEN], ["1.500 Robux", "1,500 Robux"]);
});

test("precios: menos que por Vía Cuenta, con ganancia, y más Robux nunca cuestan menos", () => {
  for (const c of VIA_CUENTA.filter((p) => p.robux <= 5000)) {
    const u = SOLO_USUARIO.find((p) => p.robux === c.robux);
    assert.ok(u.featured && u.price < c.price, u.slug);
    assert.equal(u.priceOld, c.price); // lo tachado es lo que cuestan por Vía Cuenta
  }
  for (let i = 1; i < SOLO_USUARIO.length; i++) assert.ok(SOLO_USUARIO[i].price > SOLO_USUARIO[i - 1].price, SOLO_USUARIO[i].slug);
  // Lo que cuesta al proveedor (22 dic 2026: $0.0075 por Robux) con el dólar a S/ 3.50: queda cerca del 25 % o más.
  for (const p of SOLO_USUARIO) assert.ok(1 - (p.robux * 0.0075 * 3.5) / p.price > 0.24, `${p.slug} S/ ${p.price}`);
  assert.deepEqual([10, 100, 500, 600, 1000, 1500, 3000, 5000].map(usuarioPrice), [0.9, 4.9, 17.9, 21.3, 34.9, 52.2, 104, 172.9]);
  for (const p of SOLO_USUARIO.filter((x) => !x.featured)) assert.equal(p.priceOld, p.price); // sin descuentos inventados
});

test("las tarjetas del inicio resumen solo las cantidades principales", () => {
  assert.deepEqual(ALL_ROBLOX_PRODUCTS.filter((p) => p.productType === "usuario").map((p) => p.robux), [80, 500, 1000, 2000, 5000]);
  assert.ok(!ALL_ROBLOX_PRODUCTS.some((p) => p.productType === "gamepass"));
});
