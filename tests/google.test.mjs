// Google: títulos, descripciones, sitemap, datos estructurados y enlaces de todas las páginas de juego. Todo sale de
// src/data y de lo que el panel muestra; aquí se comprueba que ninguna página falte, se repita ni diga algo que no es.
// Ejecutar: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { Writable } from "node:stream";
import { createElement as h } from "react";
import { renderToPipeableStream } from "react-dom/server";
import { AppRouterContext } from "next/dist/shared/lib/app-router-context.shared-runtime.js";
import { PathnameContext, SearchParamsContext } from "next/dist/shared/lib/hooks-client-context.shared-runtime.js";
import { loadPage } from "./paginas.mjs";

const { GAME_TITLES, pageTitle } = await loadPage("lib/gameTitles.ts");
const { GROUP_PAGES, HOME_TITLE, HOME_DESCRIPTION } = await loadPage("lib/seo.ts");
const { onSale, tabDescription } = await loadPage("lib/gamePages.ts");
const { TAB_SCHEMA, gameSchema } = await loadPage("lib/gameSchema.ts");
const { similarTopUps, SUB_TABS } = await loadPage("lib/gameLinks.ts");
const { storeProducts, productHref } = await loadPage("lib/storeProducts.ts");
const { gameKey, isVisible, tabKey, productKey } = await loadPage("config/visibility.ts");
const { games } = await loadPage("data/index.ts");
/** Sin los apagados en el código (TikTok): esos los prueba tests/tiktokTienda.test.mjs, ocultos y encendidos. */
const SHOWN = games.filter((g) => isVisible(gameKey(g.slug)));
const { SITE_URL } = await loadPage("config/site.ts");
const APP = new URL("../src/app/", import.meta.url);

test("recién arrancada y sin respuesta del panel: falla, para que siga la última página buena; al construir, vale lo del código", async () => {
  const { siteConfig } = await loadPage("lib/siteConfig.ts"); // antes de cualquier respuesta buena: por eso va primero
  const before = { ...process.env };
  globalThis.fetch = async () => { throw new Error("sin red"); };
  process.env.NODE_ENV = "production";
  await assert.rejects(siteConfig());
  process.env.NEXT_PHASE = "phase-production-build";
  assert.deepEqual(await siteConfig(), {});
  for (const k of ["NODE_ENV", "NEXT_PHASE"]) if (before[k] === undefined) delete process.env[k]; else process.env[k] = before[k];
  globalThis.fetch = panel;
});

/** Lo que el panel tiene oculto hoy (28 dic 2026). */
const TODAY = {
  "rocket-league:bulk-credits": false, "discord:product:discord-nitro-boost-1-ano": false, "discord:product:discord-nitro-boost-mensual": false,
  "game:rocket-league": false, "roblox:tab:grupo": false, "game:marvel-rivals": true, "fortnite:product:club-xbox": false,
};
/** El panel responde esto en las páginas que lo consultan. */
let config = {};
globalThis.fetch = panel;
async function panel(url) {
  const path = new URL(url).pathname;
  const body = path.endsWith("/site-config") ? { success: true, config } : path.endsWith("/reviews") ? { success: true, total: 3, items: [], stats: { count: 0, average: 0 } } : { success: false };
  return new Response(JSON.stringify(body), { headers: { "content-type": "application/json" } });
}

const TABS = Object.entries(GROUP_PAGES).filter(([g]) => g !== "fortnite").flatMap(([g, tabs]) => Object.entries(tabs).map(([t, path]) => ({ game: g, tab: t, path })));
const TABS_ON_SALE = TABS.filter(({ game, tab }) => onSale(game, tab).length); // sin las ocultas en el código
/** Donde entramos a la cuenta con contraseña: ahí no se dice «con tu ID» ni «sin contraseña». */
const ACCESS = ["roblox/cuenta", "roblox/plus", "league-of-legends/rp", "wild-rift/cores", "wild-rift/bundles", "team-fight-tactics/coins", "genshin-impact/cristales",
  "genshin-impact/crononucleos", "genshin-impact/bendicion", "honkai-star-rail/esquirla", "honkai-star-rail/pases", "zenless-zone-zero/fotogramas", "zenless-zone-zero/pases",
  "pokemon-go/coins", "pokemon-go/pases", "pokemon-go/entradas", "rocket-league/creditos"];
const BANNED = /mejor precio|más barat|garantiz|oficial|autorizad|100 ?%/i;

test("títulos: 60 caracteres como máximo, uno distinto por pestaña y sin la marca dos veces", () => {
  const all = TABS.map(({ game, tab }) => GAME_TITLES[game]?.[tab] ?? assert.fail(`falta el título de ${game}/${tab}`));
  assert.equal(Object.values(GAME_TITLES).flatMap(Object.keys).length, all.length);
  assert.equal(new Set(all).size, all.length);
  for (const t of [...all, HOME_TITLE]) {
    assert.ok(t.length <= 60, `${t.length}: ${t}`);
    assert.ok((t.match(/KidStore/g) ?? []).length <= 1, t);
    assert.doesNotMatch(t, BANNED);
  }
  for (const id of ACCESS) { const [g, t] = id.split("/"); assert.doesNotMatch(GAME_TITLES[g][t], /por U?ID|sin contraseña/i, id); }
  assert.equal(pageTitle({ slug: "free-fire", name: "Free Fire" }, "diamantes", { name: "110 Diamantes" }), "110 Diamantes — Free Fire — KidStore");
});

test("descripciones: 155 caracteres como máximo, con todo a la venta, con lo de hoy y con un solo producto", () => {
  assert.ok(HOME_DESCRIPTION.length <= 155, String(HOME_DESCRIPTION.length));
  const seen = new Set();
  for (const { game, tab } of TABS) {
    const items = storeProducts().filter((p) => p.game === game && p.tab === tab);
    const only = items.map((p) => Object.fromEntries(items.filter((o) => o !== p).map((o) => [productKey(game, o.slug), false])));
    for (const o of [{}, TODAY, ...only]) {
      const d = tabDescription(game, tab, o);
      assert.ok(d.length <= 155 && d.length >= 70, `${game}/${tab} ${d.length}: ${d}`);
      assert.doesNotMatch(d, BANNED);
      assert.doesNotMatch(d, /undefined|NaN|Infinity|  | ,|^[a-zñ]/, d);
      if (ACCESS.includes(`${game}/${tab}`)) assert.doesNotMatch(d, /con tu U?ID|sin contraseña/i, d);
    }
    const now = tabDescription(game, tab, TODAY);
    assert.ok(!seen.has(now), now);
    seen.add(now);
    // Cada precio que dice es el de un producto a la venta en esa pestaña.
    const prices = onSale(game, tab).map((p) => p.price);
    for (const [, n] of tabDescription(game, tab).matchAll(/S\/ ([\d,.]+)/g)) assert.ok(!prices.length || prices.includes(Number(n.replace(/,/g, "").replace(/\.$/, ""))), `${game}/${tab}: ${n}`);
  }
});

test("sitemap: están todos los juegos y pestañas que se venden, y nada más", async () => {
  const sitemap = (await loadPage("app/sitemap.ts")).default;
  const urls = async (o) => { config = o; return (await sitemap()).map((e) => { assert.deepEqual(Object.keys(e), ["url"]); return e.url.replace(SITE_URL, ""); }); };
  const all = await urls({});
  assert.equal(new Set(all).size, all.length);
  for (const g of games) assert.equal(all.includes(`/games/${g.slug}`), SHOWN.includes(g), g.slug);
  for (const { game, tab, path } of TABS_ON_SALE) assert.ok(all.includes(path), `${game}/${tab}`);
  for (const path of ["/", "/games", "/faq", "/games/rocket-league", "/games/roblox/grupo", "/games/fortnite/pavos"]) assert.ok(all.includes(path), path);
  for (const p of storeProducts()) assert.ok(!all.includes(productHref(p)), productHref(p));
  assert.ok(!all.some((u) => /category|login|register|mi-pedido|checkout|profile|password|admin/.test(u)));
  // Lo que el panel oculta sale, y vuelve solo al encenderlo.
  const today = await urls(TODAY);
  assert.deepEqual(all.filter((u) => !today.includes(u)), ["/games/roblox/grupo", "/games/rocket-league"]);
  assert.ok(!(await urls({ [tabKey("free-fire", "pases")]: false })).includes("/games/free-fire/pases"));
  config = {};
});

const Router = ({ path, children }) => h(AppRouterContext.Provider, { value: { push() {}, replace() {}, prefetch() {}, refresh() {}, back() {}, forward() {} } }, h(PathnameContext.Provider, { value: path }, h(SearchParamsContext.Provider, { value: new URLSearchParams() }, children)));
const providers = await Promise.all([["PreferencesContext", "PreferencesProvider"], ["VisibilityContext", "VisibilityProvider"], ["AuthContext", "AuthProvider"],
  ["WishlistContext", "WishlistProvider"], ["CartContext", "CartProvider"]].map(async ([file, name]) => (await loadPage(`context/${file}.tsx`))[name]));
const html = (path, page) => new Promise((resolve, reject) => {
  let out = "";
  const sink = new Writable({ write(chunk, _, next) { out += chunk; next(); }, final(next) { resolve(out); next(); } });
  const { pipe } = renderToPipeableStream(h(Router, { path }, providers.reduceRight((child, P) => h(P, null, child), page)), { onAllReady() { pipe(sink); }, onError: reject });
});
const jsonLd = (page) => [...page.matchAll(/<script type="application\/ld\+json">(.*?)<\/script>/g)].map((m) => JSON.parse(m[1]));

test("cada página responde, con su título, su ruta, sus precios y enlaces a otros juegos", async () => {
  config = {};
  for (const { game, tab, path } of TABS) {
    const page = await loadPage(`app${path}/page.tsx`);
    const meta = await page.generateMetadata();
    assert.equal(meta.title, GAME_TITLES[game][tab]);
    assert.equal(meta.alternates.canonical, path);
    assert.ok(existsSync(new URL(`../public${meta.openGraph.images[0].url}`, import.meta.url)), meta.openGraph.images[0].url);
    const sale = onSale(game, tab);
    assert.equal(!!meta.robots, !sale.length, `${path}: noindex solo si no se vende nada`);
    if (!sale.length) continue;
    const text = await html(path, await page.default());
    const main = text.slice(text.indexOf("<main"), text.indexOf("</main>"));
    assert.equal(main.match(/<h1/g)?.length, 1, path);
    assert.match(main, /en soles/i, path);
    assert.match(main, /espera a la apertura/, path);
    // La ruta de los datos es la que se ve.
    const [crumbs, item] = jsonLd(text);
    const nav = /<nav aria-label="Ruta".*?<\/nav>/.exec(main)[0].replace(/<svg.*?<\/svg>/g, "");
    assert.deepEqual(crumbs.itemListElement.map((c) => c.name), [...nav.matchAll(/>([^<>]+)</g)].map((m) => m[1].replace(/&#x27;/g, "'")), path);
    assert.deepEqual([crumbs.itemListElement[1].item, crumbs.itemListElement[2].item], [`${SITE_URL}/games/${game}`, `${SITE_URL}${path}`]);
    // Los precios de los datos son los que se ven al abrir la página.
    const shown = main.replace(/<!-- -->/g, "").replace(/&nbsp;| /g, " ");
    for (const p of item?.hasVariant ?? (item ? [item] : [])) assert.ok(shown.includes(`S/ ${Number(p.offers.price).toLocaleString("en-US", { minimumFractionDigits: 2 })}`), `${path}: ${p.name} ${p.offers.price}`);
    // «Otras recargas»: de 4 a 6 juegos, sin repetir ni enlazarse a sí mismo.
    const others = similarTopUps(game).map((o) => o.href);
    assert.ok(others.length >= 4 && others.length <= 6 && new Set(others).size === others.length && !others.some((o) => o.startsWith(`/games/${game}`)), game);
    for (const o of others) assert.ok(main.includes(`href="${o}"`), `${path} → ${o}`);
  }
});

test("datos para Google: un grupo con variantes, un solo producto o solo la ruta", async () => {
  assert.deepEqual(Object.entries(TAB_SCHEMA).flatMap(([g, t]) => Object.keys(t).map((k) => `${g}/${k}`)).sort(), TABS.map((t) => `${t.game}/${t.tab}`).sort());
  const skus = new Set();
  for (const { game, tab, path } of TABS_ON_SALE) {
    const [crumbs, item, more] = gameSchema(game, tab);
    const { kind } = TAB_SCHEMA[game][tab], sale = onSale(game, tab);
    assert.equal(crumbs["@type"], "BreadcrumbList");
    assert.equal(more, undefined);
    if (kind === "varios") { assert.equal(item, undefined, `${game}/${tab}`); assert.ok(sale.length > 1 || tab === "entradas"); continue; }
    if (kind === "uno") { assert.equal(item["@type"], "Product"); assert.equal(sale.length, 1, `${game}/${tab}`); }
    else {
      assert.equal(item["@type"], "ProductGroup");
      assert.deepEqual(item.variesBy, ["https://schema.org/size"]);
      assert.equal(item.url, SITE_URL + path);
      assert.equal(item.hasVariant.length, sale.length);
      assert.equal(new Set(item.hasVariant.map((v) => v.size)).size, sale.length, `${game}/${tab}: tallas repetidas`);
    }
    for (const v of item.hasVariant ?? [item]) {
      assert.ok(!skus.has(v.sku), v.sku); skus.add(v.sku);
      assert.match(v.offers.price, /^\d+\.\d\d$/);
      assert.ok(Number(v.offers.price) > 0);
      assert.equal(v.offers.priceCurrency, "PEN");
      assert.match(v.offers.url, new RegExp(`^${SITE_URL}/games/${game}/`));
      assert.ok(existsSync(new URL(`../public${decodeURI(v.image.replace(SITE_URL, ""))}`, import.meta.url)), v.image);
    }
    assert.doesNotMatch(JSON.stringify(item), /AggregateOffer|aggregateRating|"review"/);
  }
  // Wuthering Waves: el precio con el que abre la página (con acceso a la cuenta), no el de solo UID.
  const { ALL_WW_PRODUCTS } = await loadPage("data/wutheringwaves.ts");
  for (const v of gameSchema("wuthering-waves", "lunita")[1].hasVariant) assert.equal(Number(v.offers.price), ALL_WW_PRODUCTS.find((p) => p.slug === v.sku).priceCuenta);
  // Oculto en el panel: nada. Un producto oculto: sin su variante. Fortnite: nada.
  assert.deepEqual(gameSchema("rocket-league", "creditos", TODAY), []);
  assert.equal(gameSchema("free-fire", "diamantes", { [productKey("free-fire", "ff-110-diamantes")]: false })[1].hasVariant.length, onSale("free-fire", "diamantes").length - 1);
  assert.deepEqual(gameSchema("fortnite", "pavos"), []);
});

test("/games: cada pestaña que no es la principal tiene su enlace", () => {
  for (const [game, tabs] of Object.entries(GROUP_PAGES))
    assert.deepEqual(Object.keys(SUB_TABS[game] ?? {}), Object.entries(tabs).filter(([, path]) => path !== `/games/${game}`).map(([id]) => id), game);
});

test("preguntas frecuentes: todos los juegos del catálogo, y el número sale de la misma lista", async () => {
  const { GAME_LINES, faqList } = await loadPage("app/faq/questions.ts");
  assert.deepEqual(GAME_LINES.map((l) => l.slug).sort(), games.map((g) => g.slug).sort());
  const see = (o) => (key) => o[key] !== false;
  for (const EN of [false, true]) {
    const [all, today] = [{}, TODAY].map((o) => faqList(EN, see(o)).map((f) => f.a).join("\n"));
    assert.match(all, new RegExp(`\\b${games.length} (juegos|games)`));
    assert.match(today, new RegExp(`\\b${games.length - 1} (juegos|games)`));
    for (const hidden of [/Rocket League/, /Club de Fortnite vía Xbox|Crew via Xbox/, /vía grupo|via group/, /Nitro de 1 mes|Nitro \(1 month/]) { assert.match(all, hidden); assert.doesNotMatch(today, hidden); }
    assert.doesNotMatch(all + today, /undefined|false|\$\{/);
  }
});

test("preguntas de cada página: cortas, en los dos idiomas, con lo que existe y sin repetir las que ya tenía", async () => {
  const { pageFaqs } = await loadPage("components/game/faqs/index.ts");
  const slugs = new Set(storeProducts().map((p) => `${p.game}:product:${p.slug}`));
  const keys = (o) => o.needs ?? [];
  for (const { game, tab, path } of TABS) {
    const id = `${game}/${tab}`, list = pageFaqs(game, tab);
    if (tab === "entradas" || tab === "gamepass") { assert.deepEqual(list, [], id); continue; } // sin preguntas pedidas y ocultas en el código
    assert.ok(list.length >= 3, id);
    // Una sola de Yape por página, y siempre visible: no depende de ningún producto (salvo la del Brawl Pass, que lo nombra).
    assert.equal(list.filter((f) => /Yape/.test(f.q[0])).length, 1, id);
    for (const f of list) {
      for (const key of [...keys(f), ...(f.table?.rows ?? []).flatMap(keys)]) {
        const [kind, name] = key.split(":");
        assert.ok(kind === "tab" ? GROUP_PAGES[game][name] : slugs.has(`${game}:${key}`), `${id}: ${key}`);
      }
      for (const row of f.table?.rows ?? []) assert.equal(row.cells.length, f.table.head.length, `${id}: ${f.q[0]}`);
      assert.match(f.q[0], /^¿.+\?$/); assert.match(f.q[1], /^[A-Z].+\?$/);
      for (const [i, a] of f.a.entries()) assert.ok(a.length <= 245, `${id} (${a.length}): ${f.q[i]}`);
      const all = JSON.stringify([f.q, f.a, f.table]);
      assert.doesNotMatch(all, /undefined|NaN|\$\{/, id);
      assert.doesNotMatch(all, BANNED, `${id}: ${f.q[0]}`);
      if (game === "stumble-guys") assert.doesNotMatch(all, /ficha|token/i); // el juego las quitó: ver data/stumbleguys.ts
      // Donde entramos con contraseña no se promete lo contrario. (Roblox sí compara con las opciones que no la piden.)
      if (ACCESS.includes(id)) assert.doesNotMatch(f.a[0], /sin contraseña|no (te )?pedimos (tu|ninguna) contraseña|solo con tu U?ID/i, `${id}: ${f.q[0]}`);
    }
    if (!onSale(game, tab).length) continue;
    const text = await html(path, await (await loadPage(`app${path}/page.tsx`)).default());
    const seen = [...text.matchAll(/<details class="group"><summary[^>]*>(.*?)<svg/g)].map((m) => m[1]);
    assert.equal(new Set(seen).size, seen.length, `${id}: preguntas repetidas`);
    for (const f of list) assert.ok(seen.includes(f.q[0]), `${id}: ${f.q[0]}`);
  }
  // Los precios de las respuestas son los de hoy.
  const roblox = JSON.stringify(pageFaqs("roblox", "usuario"));
  for (const slug of ["usuario-400-robux", "usuario-1000-robux", "usuario-2000-robux"]) {
    const { price } = storeProducts().find((p) => p.slug === slug);
    assert.ok(roblox.includes(`S/ ${price.toFixed(2)}`), slug);
  }
  // «¿Cuántos Robux por 20 soles?»: la mayor que no pasa de 20.
  const { SOLO_USUARIO } = await loadPage("data/roblox.ts");
  assert.ok(roblox.includes(`${SOLO_USUARIO.filter((p) => p.price <= 20).sort((a, b) => b.robux - a.robux)[0].name}, a S/`));
});

test("lo que el panel oculta no llega a Google: la página ya sale así del servidor", async () => {
  config = TODAY;
  const at = async (path, file = path, props) => html(path, await (await loadPage(`app${file}/page.tsx`)).default(props));
  const faq = await html("/faq", await (await loadPage("app/faq/layout.tsx")).default({ children: h((await loadPage("app/faq/page.tsx")).default) }));
  const answers = JSON.stringify(jsonLd(faq)[0].mainEntity);
  assert.match(answers, new RegExp(`\\b${SHOWN.length - 1} juegos`));
  for (const text of [answers, faq]) assert.doesNotMatch(text, /Rocket League|vía Xbox|vía grupo|Nitro de 1 mes/);
  const all = await at("/games");
  assert.doesNotMatch(all, /rocket-league|roblox\/grupo/);
  assert.match(all, /free-fire\/pases/);
  assert.doesNotMatch(await at("/", ""), /games\/rocket-league|nitro-boost-(1-ano|mensual)/);
  const discord = await at("/games/discord");
  assert.doesNotMatch(discord, /1 Año|Boost Mensual|El acceso a tu cuenta/);
  assert.match(discord, /Sin contraseña/);
  assert.doesNotMatch(await at("/games/roblox"), /Vía Grupo/);
  assert.doesNotMatch(await at("/games/fortnite/pases"), /vía Xbox/i);
  // La dirección de un producto oculto: los textos de su pestaña, sin quitarle la canónica.
  const { generateMetadata } = await loadPage("app/games/discord/[slug]/page.tsx");
  const meta = await generateMetadata({ params: Promise.resolve({ slug: "discord-nitro-boost-1-ano" }) });
  assert.equal(meta.title, GAME_TITLES.discord.nitro);
  assert.equal(meta.description, tabDescription("discord", "nitro", TODAY));
  assert.equal(meta.robots, undefined);
  config = {};
  assert.match((await generateMetadata({ params: Promise.resolve({ slug: "discord-nitro-boost-1-ano" }) })).title, /1 Año/);
});

test("robots.txt, páginas privadas, categorías y 404", async () => {
  const robots = (await loadPage("app/robots.ts")).default();
  assert.deepEqual(robots.rules.disallow, ["/admin", "/api/"]);
  assert.equal(robots.sitemap, `${SITE_URL}/sitemap.xml`);
  // Google ya puede leer las páginas privadas: todas deben decirle que no las guarde.
  for (const dir of ["login", "register", "mi-pedido", "checkout", "profile", "reset-password", "forgot-password"]) {
    const files = readdirSync(new URL(`${dir}/`, APP)).filter((f) => /^(page|layout)\.tsx$/.test(f)).map((f) => readFileSync(new URL(`${dir}/${f}`, APP), "utf8"));
    assert.ok(files.some((s) => /robots: \{ index: false, follow: false \}/.test(s)), dir);
  }
  const cat = await (await loadPage("app/category/[slug]/layout.tsx")).generateMetadata({ params: Promise.resolve({ slug: "rpg" }) });
  assert.deepEqual(cat.robots, { index: false, follow: true });
  // El 404 lleva el «noindex» de Next: si el diseño general dijera «index», irían los dos.
  assert.doesNotMatch(readFileSync(new URL("layout.tsx", APP), "utf8"), /robots: \{/);
  assert.doesNotMatch(readFileSync(new URL("layout.tsx", APP), "utf8"), /keywords/);
});

test("Fortnite: la .net tiene su enlace en pavos, paquetes, pases y tienda, con la misma medición", async () => {
  const { netUrl } = await loadPage("components/purchase/NetPromo.tsx");
  assert.equal(netUrl("/club", "fortnite-club-ficha"), "https://www.kidstoreperu.net/club?utm_source=kidstoreperu.com&utm_medium=referral&utm_campaign=fortnite-club-ficha");
  const page = (await loadPage("app/games/fortnite/pases/page.tsx")).default;
  assert.match(await html("/games/fortnite/pases", await page()), /href="https:\/\/www\.kidstoreperu\.net\/club\?utm_source=kidstoreperu\.com&amp;utm_medium=referral&amp;utm_campaign=fortnite-club-ficha"/);
  // Sus títulos no se tocan: una de sus páginas ya sale entre los primeros resultados.
  const title = (p) => /title: "(.+?)"/.exec(readFileSync(new URL(`games/fortnite${p}/page.tsx`, APP), "utf8"))[1];
  assert.deepEqual(["", "/pavos", "/paquetes", "/pases"].map(title),
    ["Tienda de Fortnite de hoy, pavos y pases — KidStore", "Recarga de pavos — Fortnite — KidStore", "Paquetes — Fortnite — KidStore", "Pases y Club — Fortnite — KidStore"]);
  assert.deepEqual(jsonLd(await html("/games/fortnite/pases", await page())), []);
  // Como los demás juegos: paga en soles, horario y la pregunta de Yape.
  for (const p of ["/pavos", "/paquetes", "/pases"]) {
    const text = await html(`/games/fortnite${p}`, await (await loadPage(`app/games/fortnite${p}/page.tsx`)).default());
    assert.match(text, /¿Puedo pagar con Yape sin usar un código\?/, p);
    assert.match(text, /espera a la apertura/, p);
  }
});
