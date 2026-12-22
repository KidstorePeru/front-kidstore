// Región de los pavos y paquetes de Fortnite (Global / Ucrania) en el panel, y el carrito cuando el catálogo cambia.
// Ejecutar: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { register } from "node:module";

// «@/…» → src/ e importaciones sin extensión → .ts, como hace Next.
const SRC = new URL("../src/", import.meta.url).href;
register(
  "data:text/javascript," +
    encodeURIComponent(`export async function resolve(s, c, next) {
      if (s.startsWith("@/")) s = ${JSON.stringify(SRC)} + s.slice(2);
      if ((s.startsWith(".") || s.startsWith("file:")) && !/\\.[a-z]+$/i.test(s)) { try { return await next(s + ".ts", c); } catch {} }
      return next(s, c);
    }`),
);
const { fnRegion, regionsText } = await import("../src/lib/paymentProof.ts");
const { orderInfoText, productKind } = await import("../src/components/admin/orderFields.ts");
const { refreshCart, refreshWishes } = await import("../src/lib/cartRefresh.ts");
const { PAVOS, PAQUETES } = await import("../src/data/fortnite.ts");

test("cada pavo y paquete dice su región; lo demás, no", () => {
  for (const p of [...PAVOS, ...PAQUETES]) {
    assert.equal(fnRegion(p.slug), "global", p.slug);
    assert.equal(fnRegion(`${p.slug}-ua`), "ua", p.slug);
  }
  for (const s of ["pase-batalla", "club-turquia", "club-xbox", "v2:/abc123", "tokens-80", "pase-go-deluxe", "regalo-estelacornio", "otra-cosa", "", undefined]) assert.equal(fnRegion(s), null, String(s));
  assert.equal(productKind("pavos-800"), "Fortnite · Pavos (V-Bucks) · Región Global");
  assert.equal(productKind("pack-vibras-tranquilas-ua"), "Fortnite · Paquete · Región Ucrania");
  assert.equal(productKind("pavos-800-ua", { region: false }), "Fortnite · Pavos (V-Bucks)");
  assert.equal(productKind("mainframe-break-pack"), "Fortnite · Paquete · Región Global"); // pedidos anteriores
});

test("el aviso de pedido nuevo resume las regiones", () => {
  const t = (...slugs) => regionsText(slugs.map((slug) => ({ slug })));
  assert.deepEqual([t("pavos-800"), t("pavos-800-ua"), t("pavos-800-ua", "pack-dorado-tactico", "tokens-80"), t("club-turquia", "tokens-80"), regionsText([{}]), regionsText([])],
    ["Global", "Ucrania", "Global + Ucrania", "", "", ""]);
});

test("la lista de deseos muestra el precio de hoy y no lo retirado", () => {
  const w = (slug, price, extra) => ({ slug, name: `n-${slug}`, img: "", price, priceOld: 99, region: "Global", format: "Digital", tabLabel: "Pases", game: "Fortnite", gameSlug: "fortnite", ...extra });
  const xbox = w("club-xbox", 54.9);
  const out = refreshWishes([w("club-turquia", 22.9), w("mainframe-break-pack", 22.9), w("pase-musical", 34.9), xbox, w("pack-vibras-tranquilas", 1)]);
  assert.deepEqual(out.map((x) => [x.slug, x.name, x.price]), [["club-turquia", "n-club-turquia", 19.9], ["club-xbox", "n-club-xbox", 54.9], ["pack-vibras-tranquilas", "n-pack-vibras-tranquilas", 22.9]]);
  assert.equal(out[1], xbox); // sus meses no se guardan: queda como estaba
});

test("todo lo que se puede guardar hoy sigue en la lista de deseos", async () => {
  const mods = await Promise.all(["fortnite", "discord", "genshinimpact", "honkaistarrail", "honorofkings", "marvelrivals", "pokemongo", "roblox", "rocketleague", "tft", "wildrift", "wutheringwaves", "zenlesszonezero"]
    .map((f) => import(`../src/data/${f}.ts`)));
  const all = mods.flatMap((m) => Object.values(m).filter(Array.isArray).flat()).filter((p) => p?.slug && p.name && !(p.availableUntil < Date.now()));
  assert.ok(all.length > 120, `${all.length}`);
  for (const p of all) assert.equal(refreshWishes([{ ...p, price: 1, priceOld: 1, game: "x", gameSlug: "x" }]).length, 1, p.slug);
});

test("el resumen que se copia dice la región de cada producto", () => {
  const text = orderInfoText({
    id: "77", customerName: "Ana", total: 43.8, currency: "PEN", paymentMethod: "yape", createdAt: "2026-12-22T20:00:00Z", formData: {},
    items: [{ slug: "pavos-800", name: "800 V-Bucks", price: 22.9, quantity: 1 }, { slug: "pavos-800-ua", name: "800 V-Bucks · Región Ucrania", price: 20.9, quantity: 1 }],
  });
  assert.match(text, /• 800 V-Bucks ×1 — S\/ 22\.90 \(Fortnite · Pavos \(V-Bucks\) · Región Global\)/);
  assert.match(text, /• 800 V-Bucks · Región Ucrania ×1 .*· Región Ucrania\)/);
});

test("un carrito guardado: sale lo retirado, el Club baja de precio y Vibras tranquilas se queda en las dos regiones", () => {
  const it = (slug, name, price) => ({ slug, name, price, priceOld: 99, img: "", region: "Global", format: "Digital", quantity: 1, tabLabel: "Paquetes" });
  const out = refreshCart([
    it("mainframe-break-pack", "Paquete Ruptura de la computadora central", 22.9), it("mainframe-break-pack-ua", "Ruptura · Región Ucrania", 20.9),
    it("pase-musical", "Pase Musical", 34.9), it("club-turquia", "Club de Fortnite · Global", 22.9),
    it("pack-vibras-tranquilas", "x", 1), it("pack-vibras-tranquilas-ua", "x", 1),
  ], false);
  assert.deepEqual(out.map((x) => [x.slug, x.name, x.price]), [
    ["club-turquia", "Club de Fortnite · Global", 19.9],
    ["pack-vibras-tranquilas", "Pack de Vibras tranquilas", 22.9],
    ["pack-vibras-tranquilas-ua", "Pack de Vibras tranquilas · Región Ucrania", 20.9],
  ]);
});
