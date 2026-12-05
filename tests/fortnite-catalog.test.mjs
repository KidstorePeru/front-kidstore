// Pruebas del catálogo de Fortnite (src/data/fortnite.ts): imágenes y retiro automático.
// Ejecutar: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";

const { ALL_FORTNITE_PRODUCTS, isOnSale } = await import("../src/data/fortnite.ts");
const lima = (y, mo, d, h = 0, mi = 0) => Date.UTC(y, mo - 1, d, h + 5, mi);

test("cada producto tiene su imagen en public/ y un slug único", () => {
  const slugs = new Set();
  for (const p of ALL_FORTNITE_PRODUCTS) {
    assert.ok(existsSync(new URL(`../public${p.img}`, import.meta.url)), `${p.slug}: falta ${p.img}`);
    assert.ok(!slugs.has(p.slug), `slug repetido: ${p.slug}`);
    slugs.add(p.slug);
  }
});

test("el Pack de la Conejita Momia se retira solo el sábado 5 de diciembre a las 7:00 pm (Lima)", () => {
  const momia = ALL_FORTNITE_PRODUCTS.find((x) => x.slug === "pack-misiones-conejita-momia");
  assert.equal(isOnSale(momia, lima(2026, 12, 5, 18, 59)), true);
  assert.equal(isOnSale(momia, lima(2026, 12, 5, 19, 0)), false);
  const pavos = ALL_FORTNITE_PRODUCTS.find((x) => x.slug === "pavos-800");
  assert.equal(isOnSale(pavos, lima(2030, 1, 1)), true);
});
