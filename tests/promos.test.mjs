// Pruebas de las ofertas por fechas (src/data/promos.ts): que cada precio apunte a un producto
// que existe, que sea un descuento real y que solo valga dentro de su ventana (hora de Lima).
// Ejecutar: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { register } from "node:module";

// Importaciones relativas sin extensión (./promos) → .ts, como hace Next.
register(
  "data:text/javascript," +
    encodeURIComponent(`export async function resolve(s, c, next) {
      if (s.startsWith(".") && !/\\.[a-z]+$/i.test(s)) { try { return await next(s + ".ts", c); } catch {} }
      return next(s, c);
    }`),
);

const { PROMOS, activePromo, applyPromo, nextPromoChange } = await import("../src/data/promos.ts");
const { ALL_FORTNITE_PRODUCTS } = await import("../src/data/fortnite.ts");
const { ALL_WILDRIFT_PRODUCTS } = await import("../src/data/wildrift.ts");

const CATALOG = { fortnite: ALL_FORTNITE_PRODUCTS, "wild-rift": ALL_WILDRIFT_PRODUCTS };
const lima = (y, mo, d, h = 0, mi = 0) => Date.UTC(y, mo - 1, d, h + 5, mi);

test("cada precio de oferta es de un producto que existe y es menor que el normal", () => {
  for (const promo of PROMOS) {
    for (const [game, prices] of Object.entries(promo.prices)) {
      for (const [slug, price] of Object.entries(prices)) {
        const p = CATALOG[game].find((x) => x.slug === slug);
        assert.ok(p, `${promo.id}: no existe ${game}/${slug}`);
        assert.ok(price < p.price, `${promo.id}: ${slug} a ${price} no es menor que ${p.price}`);
      }
    }
  }
});

test("Black Friday: del viernes 27 a las 00:00 al lunes 30 a las 23:59 (hora de Lima)", () => {
  assert.equal(activePromo(lima(2026, 11, 26, 23, 59)), null);
  assert.equal(activePromo(lima(2026, 11, 27, 0, 0))?.id, "black-friday-2026");
  assert.equal(activePromo(lima(2026, 11, 30, 23, 59))?.id, "black-friday-2026");
  assert.equal(activePromo(lima(2026, 12, 1, 0, 0)), null);
  assert.equal(nextPromoChange(lima(2026, 11, 26)), lima(2026, 11, 27));
  assert.equal(nextPromoChange(lima(2026, 11, 28)), lima(2026, 12, 1));
});

test("durante la oferta el tachado es el precio normal y la etiqueta es la de la oferta", () => {
  const promo = activePromo(lima(2026, 11, 28));
  const p = ALL_FORTNITE_PRODUCTS.find((x) => x.slug === "pavos-800");
  const bf = applyPromo("fortnite", p, promo);
  assert.equal(bf.price, 18.90);
  assert.equal(bf.priceOld, p.price);
  assert.equal(bf.badge, "Black Friday");
  assert.equal(bf.promoEnd, lima(2026, 12, 1));
});

test("fuera de fechas, o sin precio de oferta, el producto queda igual", () => {
  const p = ALL_FORTNITE_PRODUCTS.find((x) => x.slug === "pavos-800");
  assert.equal(applyPromo("fortnite", p, null), p);
  const club = ALL_FORTNITE_PRODUCTS.find((x) => x.slug === "club-xbox");
  assert.equal(applyPromo("fortnite", club, activePromo(lima(2026, 11, 28))), club);
  const big = ALL_WILDRIFT_PRODUCTS.find((x) => x.slug === "wild-cores-20000");
  assert.equal(applyPromo("wild-rift", big, activePromo(lima(2026, 11, 28))), big);
});

// ── Diseño de la oferta (script de arranque, antes de pintar) ───────────────
const { promoBootScript } = await import("../src/data/promoBoot.ts");
const { promoAppliesTo } = await import("../src/data/promos.ts");
const vm = await import("node:vm");

function runBoot(now, path) {
  const attrs = {}, links = [];
  class FixedDate extends Date { static now() { return now; } }
  vm.runInNewContext(promoBootScript({ "black-friday": "abc" }), {
    Date: FixedDate, URLSearchParams,
    location: { pathname: path, search: "" },
    document: {
      documentElement: { setAttribute: (k, v) => { attrs[k] = v; } },
      head: { appendChild: (el) => links.push(el.href) },
      createElement: () => ({}),
    },
  });
  return { promo: attrs["data-promo"] ?? null, links };
}

test("diseño de Black Friday: solo en Fortnite y Wild Rift, y solo en sus fechas", () => {
  const bf = lima(2026, 11, 28);
  for (const path of ["/games/fortnite", "/games/fortnite/pavos-800", "/games/wild-rift", "/games/wild-rift/wild-cores-425"]) {
    assert.deepEqual(runBoot(bf, path), { promo: "black-friday", links: ["/promos/black-friday.css?v=abc"] }, path);
  }
  for (const path of ["/", "/games", "/games/roblox", "/games/fortnite-x", "/checkout", "/admin/dashboard"]) {
    assert.deepEqual(runBoot(bf, path), { promo: null, links: [] }, path);
  }
  for (const t of [lima(2026, 11, 26, 23, 59), lima(2026, 12, 1)]) {
    assert.deepEqual(runBoot(t, "/games/fortnite"), { promo: null, links: [] });
  }
});

test("el script de arranque y promoAppliesTo deciden lo mismo", () => {
  const promo = activePromo(lima(2026, 11, 28));
  for (const path of ["/games/fortnite", "/games/fortnite/x", "/games/wild-rift", "/games/roblox", "/", "/games/fortnitex"]) {
    assert.equal(runBoot(lima(2026, 11, 28), path).promo !== null, promoAppliesTo(promo, path), path);
  }
});

// ── Productos con fecha de retiro (availableUntil) ───────────────────────────
const { isOnSale } = await import("../src/data/fortnite.ts");

test("el Pack de la Conejita Momia se retira solo el sábado 5 de diciembre a las 7:00 pm (Lima)", () => {
  const momia = ALL_FORTNITE_PRODUCTS.find((x) => x.slug === "pack-misiones-conejita-momia");
  assert.equal(isOnSale(momia, lima(2026, 12, 5, 18, 59)), true);
  assert.equal(isOnSale(momia, lima(2026, 12, 5, 19, 0)), false);
  const pavos = ALL_FORTNITE_PRODUCTS.find((x) => x.slug === "pavos-800");
  assert.equal(isOnSale(pavos, lima(2030, 1, 1)), true);
});
