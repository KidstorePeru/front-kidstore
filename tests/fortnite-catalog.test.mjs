// Pruebas del catálogo de Fortnite (src/data/fortnite.ts): imágenes y retiro automático.
// Ejecutar: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";

const { ALL_FORTNITE_PRODUCTS, isOnSale } = await import("../src/data/fortnite.ts");
const bySlug = (slug) => ALL_FORTNITE_PRODUCTS.find((x) => x.slug === slug);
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

test("dic 2026: Vibras tranquilas reemplaza a Ruptura con el mismo precio, sin Pase Musical y Club Global a S/ 19.90", () => {
  const vibras = bySlug("pack-vibras-tranquilas");
  assert.deepEqual([vibras.price, vibras.priceUA, vibras.priceOld, vibras.tab], [22.9, 20.9, 26.32, "paquetes"]);
  for (const slug of ["mainframe-break-pack", "pase-musical", "pase-og"]) assert.equal(bySlug(slug), undefined, slug);
  assert.equal(bySlug("club-turquia").price, 19.9);
});

test("lo retirado redirige a su página y el producto nuevo no", async () => {
  const { default: config } = await import("../next.config.ts");
  const to = Object.fromEntries((await config.redirects()).filter((r) => !r.has).map((r) => [r.source, r.destination]));
  assert.equal(to["/games/fortnite/mainframe-break-pack"], "/games/fortnite/paquetes");
  assert.equal(to["/games/fortnite/pase-musical"], "/games/fortnite/pases");
  assert.equal(to["/games/fortnite/pase-og"], "/games/fortnite/pases");
  for (const p of ALL_FORTNITE_PRODUCTS) assert.equal(to[`/games/fortnite/${p.slug}`], undefined, p.slug);
});
