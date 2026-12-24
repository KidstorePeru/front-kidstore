// Free Fire, Blood Strike, Mobile Legends y Stumble Guys: están en todas las listas y Mobile Legends pide su Zone ID.
// Ejecutar: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { register } from "node:module";

// «@/…» → src/ e importaciones sin extensión → .ts, como hace Next.
const SRC = new URL("../src/", import.meta.url).href;
register(
  "data:text/javascript," +
    encodeURIComponent(`export async function resolve(s, c, next) {
      if (s.startsWith("@/")) s = ${JSON.stringify(SRC)} + s.slice(2);
      if ((s.startsWith(".") || s.startsWith("file:")) && !/\\.[a-z]+$/i.test(s)) { for (const e of [".ts", "/index.ts"]) try { return await next(s + e, c); } catch {} }
      return next(s, c);
    }`),
);
const P = await import("../src/lib/paymentProof.ts");
const { GROUP_PAGES } = await import("../src/lib/seo.ts");
const { CATALOG } = await import("../src/config/catalog.ts");
const { games } = await import("../src/data/games.ts");
const { currentOf } = await import("../src/lib/cartRefresh.ts");
const { autoConfirmNote } = await import("../src/lib/autoOrders.ts");
const F = await import("../src/components/admin/orderFields.ts");

const GAMES = { "free-fire": "freefire", "blood-strike": "bloodstrike", "mobile-legends": "mlbb", "stumble-guys": "stumbleguys" };

test("los 4 juegos: catálogo, páginas, carrito, comprobante e imágenes", () => {
  for (const [slug, key] of Object.entries(GAMES)) {
    const cat = CATALOG.find((g) => g.slug === slug), shop = games.find((g) => g.slug === slug);
    assert.ok(cat && shop, slug);
    assert.deepEqual(Object.keys(GROUP_PAGES[slug]).sort(), cat.tabs.map((t) => t.id).sort(), slug);
    assert.equal(shop.products.length, cat.products.length);
    assert.ok(existsSync(new URL(`../public${shop.image}`, import.meta.url)), shop.image);
    for (const p of cat.products) {
      assert.equal(P.gameOf(p.slug), key, p.slug);
      assert.equal(P.deliveryKind([p.slug]), "uid", p.slug); // nunca se le pide el acceso a su cuenta
      assert.ok(P.itemNeedsProof(p.slug));
      assert.ok(cat.tabs.some((t) => t.id === p.tab), p.slug);
      assert.equal(CATALOG.flatMap((g) => g.products).filter((x) => x.slug === p.slug).length, 1, `${p.slug} repetido`);
      const now = currentOf({ slug: p.slug, name: "x", price: 1, priceOld: 1, tabLabel: "x", quantity: 1 }, false);
      assert.ok(now && now.price > 2 && now.name === p.name, p.slug);
    }
    for (const p of shop.products) assert.ok(existsSync(new URL(`../public${p.image}`, import.meta.url)), p.image);
  }
});

test("Free Fire: pase y tarjetas con sus precios, su tipo en el panel y su pestaña", () => {
  const ff = CATALOG.find((g) => g.slug === "free-fire");
  assert.deepEqual(ff.products.filter((p) => p.tab === "pases").map((p) => p.slug), ["ff-pase-booyah", "ff-tarjeta-semanal", "ff-tarjeta-mensual"]);
  const price = (slug) => currentOf({ slug, name: "x", price: 1, priceOld: 1, tabLabel: "x", quantity: 1 }, false).price;
  assert.deepEqual(["ff-pase-booyah", "ff-tarjeta-semanal", "ff-tarjeta-mensual"].map(price), [11, 8, 35.9]);
  assert.match(F.productKind("ff-pase-booyah"), /^Free Fire · Pase Booyah/);
  assert.match(F.productKind("ff-tarjeta-mensual"), /^Free Fire · Tarjeta de Diamantes/);
});

test("Zone ID: se limpia, no se llama «Servidor» y su falta se ve antes de confirmar", () => {
  assert.equal(P.cleanZone(" (2345) "), "2345");
  for (const no of ["", "1", "América", "1234567", "12a4"]) assert.equal(P.cleanZone(no), null, no);
  assert.equal(F.detailLabel("server", "ml-257-diamantes"), "Zone ID");
  assert.equal(F.detailLabel("server", "lunita-60-uid"), "Servidor");
  assert.deepEqual(["ml-pase-semanal", "ff-pase-booyah", "tokens-80", "lattices-100"].map((s) => F.detailLabel("uid", s)), ["ID de usuario", "ID de jugador", "ID de jugador", "UID"]);
  const items = [{ itemId: 1, name: "257 Diamantes", quantity: 1 }];
  const t = { item: 1, game: "mlbb", uid: "123456789", server: "2345", raw: "123456789" };
  assert.match(autoConfirmNote({ autoReady: 1, autoTargets: [t], items }), /ID 123456789 \(2345\)/);
  const missing = autoConfirmNote({ autoReady: 1, autoTargets: [{ ...t, server: null, noServer: true }], items });
  assert.match(missing, /^⚠ No se comprará sola/);
  assert.match(missing, /falta su Zone ID/);
});
