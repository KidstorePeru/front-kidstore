// Ningún pedido hecho en la web puede salir con avisos en el panel: un aviso que miente se deja de leer. Recorre todo lo
// que se vende, con los datos que pide cada juego, en los dos idiomas y con todos los métodos de pago.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { buy, CONTACT, load } from "./pedidoWeb.mjs";

const { orderWarnings, deliveryWarnings, paymentWarnings } = await load("components/admin/priceCheck.ts");
const { realItem } = await load("components/admin/chat/catalog.ts");
const { loadShop } = await load("components/admin/chat/shop.ts");
const { currentOf } = await load("lib/cartRefresh.ts");
const { gameOf, productGroup } = await load("lib/paymentProof.ts");
const { TIKTOK_TERMS } = await load("lib/tiktok.ts");
const { USD_FALLBACK } = await load("lib/rates.ts");
const { PLATFORM_LABELS } = await load("components/checkout/itemDetails.ts");
const { CATALOG } = await load("config/catalog.ts");
const { ALL_FORTNITE_PRODUCTS, PEN_PER_100_VBUCKS } = await load("data/fortnite.ts");
const { ALL_WW_PRODUCTS } = await load("data/wutheringwaves.ts");
const { BULK_PRICES } = await load("data/rocketleague.ts");

const NOW = Date.now(), pick = (list, n) => list[n % list.length];
const configs = readFileSync(new URL("../src/components/game/gameBuyConfigs.tsx", import.meta.url), "utf8");
const SERVERS = [...configs.matchAll(/servers: (\[\[.+?\]\])/g)].flatMap((m) => JSON.parse(m[1]).map((s) => s[0])).concat([...configs.matchAll(/fixedServer: (\[.+?\])/g)].map((m) => JSON.parse(m[1])[0]));
assert.ok(SERVERS.includes("América") && SERVERS.length > 6);

/** Los datos de la cuenta que pide la página de ese producto. */
function dataFor(slug, n) {
  const game = gameOf(slug), group = productGroup(slug);
  const platform = pick(["epic", "xbox", "facebook", "google", "playstation", "steam", "apple", "lego"], n);
  if (slug === "club-turquia") return {};
  if (group === "pases") return { gameName: pick(["OsitoIce07", "Señor Ñandú 99", "KidStoreFan", "x_verificado_x", "ana.pe"], n) };
  if (group === "pavos" || group === "paquetes") return { platform };
  if (!group) return {};
  switch (game) {
    case "marvelrivals": return { user: "1888000999" };
    case "pokemongo": return { gameName: "AshKetchum12", platform: pick(["ptc", "facebook", "google"], n) };
    case "wildrift": return { platform: pick(["riot", "google", "facebook", "xbox"], n) };
    case "genshin": case "hsr": case "zzz": return { uid: "700123456", server: pick(SERVERS, n) };
    case "wuwa": return slug.endsWith("-uid") ? { uid: "901234567", server: pick(SERVERS, n) } : { platform: pick(["kuro", "email", "gmail", "facebook"], n) };
    case "mlbb": return { uid: "1234567890", server: pick(["2345", "12345"], n) };
    case "roblox": return group === "rbxpass" ? { link: pick(["https://www.roblox.com/game-pass/123456789/Mi-Pase", "roblox.com/es/game-pass/123456789", "https://create.roblox.com/dashboard/creations/experiences/987654321/passes/123456789"], n) }
      : group === "rbxusuario" || group === "rbxgrupo" ? { gameName: "@Juan_123" } : {};
    case "discord": return group === "dcmejoras" ? { link: pick(["https://discord.gg/abcDEF", "discord.gg/mi-servidor", "https://discord.com/invite/abcDEF", "Mi servidor: https://discordapp.com/invite/xyz"], n) } : {};
    case "rocketleague": return { platform };
    case "tiktok": return { gameName: pick(["ana.peru_1", "juan_live", "k1d"], n), terms: TIKTOK_TERMS };
    default: return { uid: pick(["123456789", "556677889012"], n) };
  }
}
/** Una línea del carrito como la deja la web (null = ya no se vende). */
function cart(slug, { EN = false, at = NOW, quantity = 1, n = 0, months } = {}) {
  const tabLabel = gameOf(slug) === "marvelrivals" ? "Lattices" : "Tab", orderData = { ...dataFor(slug, n), ...(months ? { months, platform: "xbox" } : {}) };
  const it = { slug, name: "", img: `/x/${slug}.webp`, price: 1, priceOld: 1, region: "Global", format: "Digital", tabLabel, quantity, orderData }, cur = currentOf(it, EN, at);
  return cur && { ...it, ...cur };
}

const isWW = (slug) => ALL_WW_PRODUCTS.some((p) => p.slug === slug);
const SLUGS = [
  ...CATALOG.flatMap((g) => g.products.map((p) => p.slug)).filter((s) => s !== "club-xbox" && !isWW(s)),
  ...ALL_WW_PRODUCTS.flatMap((p) => [`${p.slug}-cuenta`, `${p.slug}-uid`]),
  ...ALL_FORTNITE_PRODUCTS.filter((p) => p.priceUA != null).map((p) => `${p.slug}-ua`),
  ...BULK_PRICES.map((b) => `rl-bulk-${b.credits}`),
];
const MONTHS = (ALL_FORTNITE_PRODUCTS.find((p) => p.slug === "club-xbox")?.monthOptions ?? []).map((m) => m.months);

/** Ni al confirmar, ni al entregar, ni ya pagado, ni si se rechazó y volvió a mandar la captura. */
function clean(o, about, ctx = {}) {
  for (const status of ["verificar", "procesando", "rechazado"]) {
    const x = { ...o, status };
    assert.deepEqual(orderWarnings(x, { always: true, ...ctx }).map((w) => w.text), [], `${about} · ${status}`);
    assert.deepEqual(deliveryWarnings(x, ctx).map((w) => w.text), [], `${about} · entregar · ${status}`);
  }
  if (ctx.usdRate || o.currency === "PEN") assert.deepEqual(paymentWarnings(o, ctx), [], `${about} · confirmar`);
}

test("todo el catálogo, en español y en inglés, con los datos de cada juego", async () => {
  let n = 0;
  for (const slug of SLUGS) for (const EN of [false, true]) {
    const it = cart(slug, { EN, n: ++n, quantity: /^(ff-(pase|tarjeta)|brawl-(pass|cup)|tiktok)/.test(slug) ? 1 : 1 + (n % 3) });
    if (!it) continue;
    const o = await buy([it], { lang: EN ? "EN" : "ES" });
    clean(o, `${slug} ${EN ? "EN" : "ES"}`);
    assert.equal(realItem(o.items[0]).kind, "catalog", slug);
  }
  assert.ok(n > 400, `${n} pedidos`);
  assert.ok(MONTHS.length >= 3);
  for (const months of MONTHS) for (const EN of [false, true]) clean(await buy([cart("club-xbox", { EN, months })], { lang: EN ? "EN" : "ES" }), `club-xbox ${months} meses`);
});

test("en dólares: el tipo de cambio real, su comisión y el redondeo, de una línea barata a una muy cara", async () => {
  const carts = [["lattices-100"], ["pavos-800"], ["pavos-12500", "pavos-12500"], ["ff-110-diamantes", "usuario-1000-robux", "pavos-2400-ua"]];
  for (const slugs of carts) for (const method of ["paypal", "binance"]) for (const rate of [0.255, 0.2689, 0.28672, 0.31]) {
    const o = await buy(slugs.map((s, n) => ({ ...cart(s, { n }), quantity: 1 + n })), { method, rate });
    assert.equal(o.currency, "USD");
    clean(o, `${slugs} ${method} ${rate}`, { usdRate: rate });
    // Entre que paga y se revisa el cambio se mueve un poco; y si el servicio fallaba, la web cobró con el de reserva.
    clean(o, `${slugs} ${method} el cambio se movió`, { usdRate: rate * 1.02 });
    clean(await buy(slugs.map((s, n) => cart(s, { n })), { method, rate: USD_FALLBACK }), `${slugs} ${method} con el cambio de reserva`, { usdRate: 0.31 });
  }
});

test("ofertas con fecha y productos que se retiran: antes, durante, después y pagando justo cuando termina", async () => {
  const dated = ALL_FORTNITE_PRODUCTS.filter((p) => p.offer || p.availableUntil), H = 3_600_000;
  assert.ok(dated.length > 0);
  for (const p of dated) for (const slug of [p.slug, ...(p.priceUA != null ? [`${p.slug}-ua`] : [])]) {
    const marks = [p.offer?.start, p.offer?.end, p.availableUntil].filter(Boolean);
    for (const t of marks.flatMap((m) => [m - 30 * 24 * H, m - H, m - 1, m + 1, m + H])) for (const EN of [false, true]) {
      const it = cart(slug, { EN, at: t });
      if (!it) continue;
      const on = { lang: EN ? "EN" : "ES" };
      clean(await buy([it], { ...on, createdAt: new Date(t).toISOString() }), `${slug} ${new Date(t).toISOString()}`, { now: t });
    }
    // Abrió la ventana de pago 10 minutos antes de que cambiara el precio y mandó la captura 15 minutos después.
    for (const m of marks) {
      const it = cart(slug, { at: m - 10 * 60_000 }); if (!it) continue;
      const o = await buy([it], { createdAt: new Date(m + 15 * 60_000).toISOString() });
      assert.deepEqual(orderWarnings(o, { always: true, now: m + H }).filter((w) => !/^retired/.test(w.id)).map((w) => w.text), [], `${slug} pagando al terminar`);
    }
  }
});

// Nombres incómodos de la tienda diaria: signos, tildes, comillas, cifras y dos objetos que se llaman igual.
const GIFTS = [["Kim K festiva", "Festive Kim K", 1800], ["¡Al ataque!", "Get 'Em!", 500], ["Lote de Peely «Navideño»", "Merry Peely \"XMAS\" Bundle", 2800], ["Pico del 2.000", "Pickaxe 2,000", 800],
  ["Señor Yeti (LEGO®)", "Mister Yeti (LEGO®)", 1200], ["雪だるま", "Snowman", 200], ["Copos", "Flakes", 300], ["Copos", "Flakes", 1500], ["Pago aprobado", "Approved Payment", 200]]
  .map(([es, en, vbucks], n) => ({ id: `v2:/${n}${"abcdef0123456789".repeat(4)}`.slice(0, 68), es, en, vbucks }));
const entries = (lang) => GIFTS.map((g, n) => ({ offerId: g.id, finalPrice: g.vbucks, regularPrice: g.vbucks, layoutId: `S.${n}`, layout: { id: "S", name: "Destacados", rank: 1, index: n }, brItems: [{ id: `x${n}`, name: g[lang], type: { value: "outfit" }, images: { featured: "https://fortnite-api.com/images/x.png" } }] }));
async function shopToday() {
  const real = globalThis.fetch;
  globalThis.fetch = async (url) => new Response(JSON.stringify({ data: { date: new Date(NOW).toISOString(), entries: entries(/language=en/.test(String(url)) ? "en" : "es") } }), { status: 200 });
  try { return await loadShop(); } finally { globalThis.fetch = real; }
}

test("los regalos de la tienda del día, comprados en español o en inglés", async () => {
  const shop = await shopToday();
  assert.equal(shop.gifts.size, GIFTS.length);
  const line = (g, lang) => ({ slug: g.id, name: g[lang], img: "https://fortnite-api.com/images/x.png", price: Math.round(g.vbucks * PEN_PER_100_VBUCKS) / 100, priceOld: 1, region: "Global", format: `${g.vbucks} V-Bucks`, tabLabel: "Tienda", quantity: 1, orderData: { user: "OsitoIce07" } });
  for (const g of GIFTS) for (const lang of ["es", "en"]) clean(await buy([line(g, lang)], { lang: lang.toUpperCase() }), g[lang], { shop });
  clean(await buy(GIFTS.map((g) => line(g, "es"))), "toda la tienda en un pedido", { shop });
  clean(await buy([line(GIFTS[0], "es"), cart("pase-batalla", { n: 0 }), cart("pavos-800", { n: 1 })]), "regalo, pase y pavos juntos", { shop });
});

test("carritos mezclados al azar, con cuentas distintas y nombres de todo tipo", async () => {
  let seed = 7; const rnd = (n) => (seed = (seed * 48271) % 2147483647) % n;
  const mixed = SLUGS.filter((s) => gameOf(s) !== "tiktok"); // esas monedas van solas y en soles
  const names = ["María Ñahui Quispe", "JOSÉ", "Li", "O'Brien-Smith", "Ana 🎮", "Pagano Aprobado", "Yape Rojas", "Soporte Ruiz", "Order Smith", "Иван Петров", "محمد علي", "王小明"];
  for (let k = 0; k < 250; k++) {
    const EN = rnd(2) === 1, lines = new Map();
    for (let i = 0, many = 1 + rnd(5); i < many; i++) {
      const slug = pick(mixed, rnd(mixed.length)), it = cart(slug, { EN, n: rnd(50), quantity: /^(ff-(pase|tarjeta)|brawl-(pass|cup))/.test(slug) ? 1 : 1 + rnd(4) });
      if (it) lines.set(`${slug}#${JSON.stringify(it.orderData)}`, it);
    }
    if (!lines.size) continue;
    const method = pick(["yape", "plin", "transferencia", "paypal", "binance"], rnd(5));
    clean(await buy([...lines.values()], { method, lang: EN ? "EN" : "ES", contact: { ...CONTACT, name: pick(names, k) } }), `carrito ${k}: ${[...lines.keys()].join(", ")}`, { usdRate: 0.2867 });
  }
});

test("las plataformas que ofrece la web son las que el panel reconoce", () => {
  const ids = [...configs.matchAll(/platforms?: \[(.+?)\]/g), ...["FortnitePurchaseParts", "PokemonGoBuyClient", "WildRiftBuyClient"].flatMap((f) => [...readFileSync(new URL(`../src/components/game/${f}.tsx`, import.meta.url), "utf8").matchAll(/PLATFORMS = \[([\s\S]+?)\];/g)])]
    .flatMap((m) => [...m[1].matchAll(/id:\s*"(\w+)"/g)].map((x) => x[1]));
  assert.ok(ids.length > 10);
  for (const id of ids) assert.ok(PLATFORM_LABELS[id], id);
});

test("lo que el carrito deja llevar una sola vez es lo mismo que el panel avisa", () => {
  const rule = (f) => /ONE_PER_ACCOUNT = (\/.+\/)/.exec(readFileSync(new URL(`../src/${f}`, import.meta.url), "utf8"))?.[1];
  assert.ok(rule("lib/cartLine.ts"));
  assert.equal(rule("components/admin/priceCheck.ts"), rule("lib/cartLine.ts"));
});
