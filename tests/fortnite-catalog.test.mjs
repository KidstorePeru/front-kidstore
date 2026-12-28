// Pruebas del catálogo de Fortnite (src/data/fortnite.ts): imágenes y retiro automático.
// Ejecutar: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { loadPage } from "./paginas.mjs";

const { ALL_FORTNITE_PRODUCTS, FORTNITE_CHANGES, fortniteClock, isOnSale, productAt, urlSlug } = await import("../src/data/fortnite.ts");
const { productHref, slugInPath } = await loadPage("lib/storeProducts.ts");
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

test("Pase de LEGO a S/ 24.90 y sin tachado: no sabemos cuánto cobra Epic por regalarlo", () => {
  const lego = bySlug("pase-lego");
  assert.deepEqual([lego.price, lego.priceOld], [24.9, 24.9]);
});

test("lo retirado redirige a su página y el producto nuevo no", async () => {
  const { default: config } = await import("../next.config.ts");
  const to = Object.fromEntries((await config.redirects()).filter((r) => !r.has).map((r) => [r.source, r.destination]));
  assert.equal(to["/games/fortnite/mainframe-break-pack"], "/games/fortnite/paquetes");
  assert.equal(to["/games/fortnite/pase-musical"], "/games/fortnite/pases");
  assert.equal(to["/games/fortnite/pase-og"], "/games/fortnite/pases");
  for (const p of ALL_FORTNITE_PRODUCTS) assert.equal(to[`/games/fortnite/${urlSlug(p.slug)}`], undefined, p.slug);
});

test("Dorado táctico y Leyendas glaciales: a la mitad en las dos regiones hasta el 6 de enero a las 7:00 pm de Lima", () => {
  const offers = ALL_FORTNITE_PRODUCTS.filter((p) => p.offer);
  assert.deepEqual(offers.map((p) => p.slug).sort(), ["pack-dorado-tactico", "pack-leyendas-glaciales"]);
  for (const p of offers) {
    const before = productAt(p, p.offer.start - 1), on = productAt(p, lima(2027, 1, 6, 18, 59)), after = productAt(p, lima(2027, 1, 6, 19, 0));
    assert.equal(before, p); assert.equal(after, p);
    assert.deepEqual([p.price, p.priceUA, p.priceOld], [47.9, 44.9, 56.68]);
    assert.deepEqual([on.price, on.priceOld, on.priceUA, on.priceOldUA, on.badge], [23.95, 47.9, 22.45, 44.9, "Oferta"]);
    assert.equal(on.price * 2, p.price); assert.equal(on.priceUA * 2, p.priceUA); // justo la mitad
  }
});

test("el reloj de la página basta para saber el precio de cada momento", () => {
  for (const at of [lima(2026, 11, 1), lima(2026, 12, 22, 16, 59), lima(2026, 12, 22, 17), lima(2026, 12, 31), lima(2027, 1, 6, 18, 59), lima(2027, 1, 6, 19), lima(2027, 3, 1)]) {
    const clock = fortniteClock(at);
    for (const p of ALL_FORTNITE_PRODUCTS) {
      assert.deepEqual(productAt(p, clock), productAt(p, at), `${p.slug} ${new Date(at).toISOString()}`);
      assert.equal(isOnSale(p, clock), isOnSale(p, at), p.slug);
    }
  }
  assert.ok(FORTNITE_CHANGES.includes(lima(2027, 1, 6, 19)));
});

test("la fecha del aviso se escribe igual en todas partes", async () => {
  const { limaDateTime } = await import("../src/lib/limaDate.ts");
  assert.equal(limaDateTime(lima(2027, 1, 6, 19), false), "6 de enero, 7:00 p. m.");
  assert.equal(limaDateTime(lima(2027, 1, 6, 19), true), "January 6, 7:00 PM");
  assert.equal(limaDateTime(lima(2026, 12, 31, 0, 5), false), "31 de diciembre, 12:05 a. m.");
  assert.equal(limaDateTime(lima(2026, 12, 31, 12), true), "December 31, 12:00 PM");
});

test("el Club Global dice «club-global» en su dirección, y la antigua («turquia») lleva a la nueva", async () => {
  assert.equal(urlSlug("club-turquia"), "club-global");
  for (const p of ALL_FORTNITE_PRODUCTS) if (p.slug !== "club-turquia") assert.equal(urlSlug(p.slug), p.slug);
  assert.equal(bySlug("club-global"), undefined, "el código interno no cambia: lo usan los pedidos y el servidor");
  for (const [p, href] of ALL_FORTNITE_PRODUCTS.map((x) => [x, productHref({ game: "fortnite", slug: x.slug })])) assert.equal(slugInPath(ALL_FORTNITE_PRODUCTS, href), p.slug, href); // al abrirla queda elegido
  assert.equal(slugInPath(ALL_FORTNITE_PRODUCTS, "/games/fortnite/pases"), null);
  const { default: config } = await import("../next.config.ts");
  const found = (await config.redirects()).filter((r) => r.source.endsWith("/club-turquia"));
  assert.deepEqual(found, [{ source: "/games/fortnite/club-turquia", destination: "/games/fortnite/club-global", permanent: true }]);
});
