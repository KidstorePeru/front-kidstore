// Con qué inicia sesión el cliente y qué tiene que escribir (lib/signIn.ts): igual en el servidor, en el formulario del pedido,
// en «Tu compra» y en el panel.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { loadPage } from "./paginas.mjs";

const web = await loadPage("lib/signIn.ts");
const back = await import("../../back-kidstore-main/src/lib/signIn.js");
const { DIRECT } = await loadPage("components/purchase/again.ts");
const { gameOf } = await loadPage("lib/paymentProof.ts");
const { GAME_DEFS } = await loadPage("components/game/gameBuyConfigs.tsx");
const { accessState, accountsOf, signInOptions, takesSignIn } = await loadPage("components/orders/access.ts");
const { default: AccessDialog } = await loadPage("components/orders/AccessDialog.tsx");
const { default: OrderItems } = await loadPage("components/orders/OrderItems.tsx");
const { OrderInfo } = await loadPage("components/admin/chat/OrderInfo.tsx");
const { customerCard } = await loadPage("components/admin/chat/customer.ts");
const { deliveryFields } = await loadPage("components/admin/orderFields.ts");
const { orderWhatsApp } = await loadPage("components/admin/panel/ui.tsx");
process.env.DATABASE_URL = "postgresql://nadie@127.0.0.1:1/nada"; // no se conecta: solo lo pide el servidor al cargar
const { cleanLine } = await import("../../back-kidstore-main/src/lib/cleanText.js");
const backChat = await import("../../back-kidstore-main/src/lib/chat.js");
const { quickReplies } = await loadPage("components/admin/quickReplies.ts");
const html = (el, props) => renderToStaticMarkup(createElement(el, props));
const text = (h) => h.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
const club = { id: "club-turquia", name: "Club de Fortnite · Global" };
const dialog = (items, EN = false) => html(AccessDialog, { open: true, onClose() {}, EN, base: "/x", state: accessState(items, []) });

test("la web y el servidor siguen las mismas reglas", () => {
  assert.deepEqual(back.PLATFORM_LABELS, web.PLATFORM_LABELS);
  assert.deepEqual(back.SIGN_IN, web.SIGN_IN);
  const games = [...Object.keys(web.SIGN_IN), "genshin", "hsr", "zzz", "roblox", "discord", "brawl"], ways = [undefined, null, "", "otra", ...Object.keys(web.PLATFORM_LABELS)];
  for (const g of games) for (const w of ways) assert.equal(back.loginKind(g, w), web.loginKind(g, w), `${g} ${w}`);
  for (const s of ["ana@gmail.com", " ana@gmail.com ", "mi_usuario", "", "a@b", "999888777", "+51 999 888 777", "12345", "ana 999888777", "a@b.c d", "\u202a+51 999 888 777\u202c", "\u2068ana@gmail.com\u2069", "\u200e"]) {
    for (const k of ["email", "phone", "user", "any"]) assert.equal(back.loginOk(k, cleanLine(s, 201)), web.loginOk(k, s), `${k} «${s}»`);
  }
});

test("cada juego ofrece las mismas opciones que su página de compra", () => {
  const ID = { pavos: "pavos-800", rlcreditos: "creditos-500", wrcores: "wild-cores-425", tftcoins: "tft-coins-500", lolrp: "lol-575-rp", pgocoins: "pokecoins-550", wwlunita: "lunita-300-cuenta", wwpase: "pase-mensual-cuenta",
    gicristales: "cristales-300", gicrononucleos: "crononucleos-300", giwelkin: "bendicion-welkin", hsresquirlas: "esquirla-300", hsrpase: "pase-expreso", zzzfotogramas: "fotogramas-300", zzzpase: "inter-knot-membership", rbxrobux: "cuenta-1000-robux" };
  const asks = Object.entries(DIRECT).filter(([, a]) => a.signIn);
  assert.deepEqual(asks.map(([g]) => g).sort(), Object.keys(ID).sort());
  for (const [g, a] of asks) assert.deepEqual([...web.SIGN_IN[gameOf(ID[g]) ?? "fortnite"]].sort(), a.signIn.split(" ").sort(), g);
});

test("con Epic Games, Xbox, PlayStation, Google… va el correo; con Riot y Steam, el usuario", () => {
  for (const w of [undefined, "epic", "xbox", "google", "playstation", "apple"]) {
    assert.equal(web.loginKind("fortnite", w), "email", w);
    assert.equal(web.loginOk(web.loginKind("fortnite", w), "mi_usuario"), false);
    assert.equal(web.loginOk(web.loginKind("fortnite", w), "ana@gmail.com"), true);
  }
  assert.equal(web.loginOk(web.loginKind("fortnite", "facebook"), "mi_usuario"), false);
  for (const s of ["+51 999 888 777", "\u202a+51 999 888 777\u202c"]) assert.equal(web.loginOk(web.loginKind("fortnite", "facebook"), s), true);
  for (const [g, w] of [["fortnite", "steam"], ["lol", "riot"], ["wildrift", "riot"], ["genshin"], ["roblox"], ["pokemongo", "ptc"]]) assert.equal(web.loginOk(web.loginKind(g, w), "mi_usuario"), true, g);
  assert.equal(web.loginKind("genshin", "steam"), "any", "una opción que ese juego no ofrece no cuenta");
  assert.deepEqual([["ana@gmail.com", "Steam"], ["+51 999 888 777", "Facebook"], ["mi_usuario", "Google"], ["12345678", "Steam"], ["12345678"]].map((a) => web.loginName(...a)), ["Correo", "Celular", "Usuario", "Usuario", "Usuario o celular"]);
});

test("Genshin, Honkai, Zenless y Roblox por cuenta también preguntan con qué inicia sesión, y se ve en todas partes", () => {
  const HOYO = ["hoyo", "google", "apple", "facebook", "twitter"];
  for (const [game, slug, groups, ways, hint] of [
    ["genshin", "cristales-300", ["cristales", "crononucleos", "bendicion"], HOYO, /Elige HoYoverse si escribes tu correo para entrar \(aunque sea Gmail\)/], ["hsr", "esquirla-300", ["esquirla", "pases"], HOYO, /Elige HoYoverse/],
    ["zzz", "fotogramas-300", ["fotogramas", "pases"], HOYO, /Elige HoYoverse/], ["roblox", "cuenta-1000-robux", ["cuenta", "plus"], ["roblox", "google", "apple"], /Elige Roblox/],
  ]) {
    assert.deepEqual(web.SIGN_IN[game], ways);
    for (const group of groups) {
      const plan = GAME_DEFS[game].plan({ group, item: null, sel: {}, EN: false, viaChat: true, tabs: [] }), chip = plan.chips.at(-1);
      assert.deepEqual([chip.key, chip.options.map((o) => o.id)], ["platform", ways], `${game} ${group}`);
      assert.match(chip.hint[0], hint);
      assert.match(plan.how.steps[0].text, /con qué inicias sesión/);
      assert.notEqual(plan.access, "HoYoverse", "es solo una de las formas de entrar");
    }
    // En la ventana donde envía su acceso, si aún no lo dijo; si ya lo dijo, viene puesto.
    const item = (platform) => ({ id: slug, name: "Recarga", ...(platform && { details: { platform } }) });
    assert.match(text(dialog([item()])), /¿Con qué inicias sesión en /);
    assert.match(text(dialog([item()])), hint);
    assert.match(text(dialog([item("Google")])), /Inicias sesión con Google Cambiar Correo de tu cuenta de Google/);
    assert.match(text(dialog([item(web.PLATFORM_LABELS[ways[0]])])), /Cambiar Correo o usuario Contraseña/, "con la cuenta del juego vale el usuario");
    // El equipo: en los datos del pedido.
    assert.deepEqual(deliveryFields({ formData: { platform: "Google" }, items: [{ slug, name: "Recarga", quantity: 1, details: { platform: "Google" } }] }), [{ key: "platform", label: "Inicia sesión con", value: "Google" }]);
  }
  // Donde no se entra a la cuenta no se pregunta.
  for (const group of ["usuario", "gamepass", "grupo"]) assert.deepEqual(GAME_DEFS.roblox.plan({ group, item: null, sel: {}, EN: false, viaChat: true, tabs: [] }).chips, [], group);
  // La misma cuenta para dos juegos de HoYoverse.
  assert.match(text(dialog([{ id: "cristales-300", name: "300 Cristales", details: { platform: "Google" } }, { id: "esquirla-300", name: "300 Esquirlas" }])), /Uso esta misma cuenta para 300 Esquirlas \(Honkai: Star Rail\)/);
});

test("el Club pregunta con qué inicia sesión y pide el correo, no el usuario", () => {
  const h = dialog([club]), t = text(h);
  assert.match(t, /¿Con qué inicias sesión en Fortnite\? Epic Games Xbox Facebook Google PlayStation Steam Apple LEGO/);
  assert.equal([...h.matchAll(/type="radio"/g)].length, 8);
  assert.doesNotMatch(h, /checked=""/, "nada marcado: lo elige el cliente");
  assert.match(t, /Correo de tu cuenta Tu correo, no tu nombre de usuario/);
  assert.doesNotMatch(t, /Correo o usuario/);
  assert.match(text(dialog([club], true)), /How do you sign in to Fortnite\?.*Your account email Your email, not your username/);
});

test("lo que eligió al comprar ya viene puesto y se puede cambiar", () => {
  const pavos = (platform, id = "pavos-800") => ({ id, name: `800 V-Bucks ${id}`, details: { platform } });
  assert.match(text(dialog([pavos("PlayStation")])), /Inicias sesión con PlayStation Cambiar Correo de tu cuenta de PlayStation/);
  assert.match(text(dialog([pavos("Steam")])), /Inicias sesión con Steam Cambiar Usuario de tu cuenta de Steam/);
  assert.match(text(dialog([pavos("Facebook")])), /Correo o celular de tu Facebook/);
  assert.match(text(dialog([{ id: "cristales-300", name: "300 Cristales" }])), /X \(Twitter\) .*Correo o usuario Contraseña/);
  assert.match(text(dialog([{ id: "brawl-30-gemas", name: "30 Gemas" }])), /Correo de tu Supercell ID Enviar/);
  // El Club con unos pavos es la misma cuenta; si en dos productos dijo cosas distintas, se le vuelve a preguntar.
  assert.equal(accountsOf([club, pavos("Google")])[0].via, "google");
  assert.equal(accountsOf([pavos("Google"), pavos("Xbox", "pavos-2400"), pavos("Google", "pavos-4500")])[0].via, undefined);
  assert.equal(accountsOf([pavos("Otra cosa")])[0].via, undefined);
  // Vía Xbox siempre es la de Xbox: no hay nada que elegir.
  const xbox = accountsOf([{ id: "club-xbox", name: "Club · Vía Xbox", details: { platform: "Xbox" } }])[0];
  assert.deepEqual([signInOptions(xbox), xbox.via], [[], "xbox"]);
  const mixed = [{ id: "club-xbox", name: "Club · Vía Xbox", details: { platform: "Xbox" } }, pavos("Epic Games")];
  assert.deepEqual([signInOptions(accountsOf(mixed)[0]), accountsOf(mixed)[0].via], [[], "xbox"], "con pavos también");
  const t = text(dialog(mixed));
  assert.match(t, /Acceso a tu cuenta de Xbox.*Correo de tu cuenta de Xbox/);
  assert.doesNotMatch(t, /¿Con qué inicias sesión/);
});

test("«Uso esta misma cuenta» solo donde también se entra así, y el servidor lee lo mismo", () => {
  const one = (id, platform, server) => ({ id, name: id, details: { ...(platform && { platform }), ...(server && { server }) } });
  const wr = one("wild-cores-425", "Google"), tft = one("tft-coins-500", "Riot"), rl = one("creditos-500", "Epic Games"), xbox = one("club-xbox", "Xbox");
  assert.deepEqual([["google", tft], ["riot", tft], ["epic", xbox], ["xbox", xbox], [null, xbox], ["google", rl], [null, one("genshin-300-cristales")]].map(([v, i]) => takesSignIn(accountsOf([i])[0], v)), [false, true, false, true, false, true, true]);
  assert.doesNotMatch(text(dialog([wr, tft])), /misma cuenta/);
  assert.match(text(dialog([one("wild-cores-425", "Riot"), tft])), /Uso esta misma cuenta para tft-coins-500/);
  assert.doesNotMatch(text(dialog([rl, xbox])), /misma cuenta/);
  assert.doesNotMatch(text(dialog([club, rl])), /misma cuenta/, "aún no dice con qué entra");
  for (const items of [[wr, tft], [rl, xbox], [xbox, one("pavos-800", "Epic Games")], [club, one("pavos-800", "Steam")], [one("pavos-800", "Google"), one("pavos-2400", "Xbox")], [one("lol-575-rp", "Riot", "LAN"), one("lol-575-rp", "Google", "LAS")]]) {
    const read = (list) => list.map((a) => [a.game, a.server, a.via]);
    assert.deepEqual(read(backChat.accountsOf(items.map(({ details, ...i }) => ({ ...i, ...details })))), read(accountsOf(items)));
  }
});

test("las opciones no corren la ventana (cada una es el marco de su botón oculto)", () => {
  assert.equal([...dialog([club]).matchAll(/<label class="relative [^"]*"><input type="radio"/g)].length, 8);
});

test("WhatsApp del panel: con el Club solo pide la cuenta si eligió que lo activemos nosotros", () => {
  const say = (o) => decodeURIComponent(orderWhatsApp({ id: "1", customerName: "Ana", phone: "999888777", total: 19.9, currency: "PEN", paymentMethod: "yape", status: "procesando", hasProof: true, items: [{ slug: club.id, name: club.name, quantity: 1 }], ...o }));
  assert.match(say({ clubChoice: null }), /elige cómo activar tu Club/);
  assert.match(say({ clubChoice: "code" }), /Estamos preparando tu código/);
  assert.match(say({ clubChoice: "code", clubCodeSent: true }), /código del Club de Fortnite ya está listo/);
  for (const o of [{ clubChoice: null }, { clubChoice: "code" }]) assert.doesNotMatch(say(o), /entrar a tu cuenta/);
  assert.match(say({ clubChoice: "access" }), /entrar a tu cuenta.*Enviar acceso de forma segura/);
  assert.match(say({ items: [{ slug: "pavos-800", name: "Pavos", quantity: 1 }] }), /entrar a tu cuenta/);
});

test("se lee en «Tu compra» y en el panel, y el Club no dice «turquia»", () => {
  const item = { ...club, price: 19.9, quantity: 1, details: { platform: "Google" } };
  const order = { items: [item], createdAt: new Date().toISOString(), paymentMethod: "yape", total: 19.9, currency: "PEN" };
  assert.match(text(html(OrderItems, { order, EN: false })), /Inicias sesión con: Google/);
  assert.deepEqual(deliveryFields({ formData: { name: "Ana", platform: "Google" }, items: [{ slug: club.id, name: club.name, quantity: 1, details: { platform: "Google" } }] }), [{ key: "platform", label: "Inicia sesión con", value: "Google" }]);
  const inPanel = { dbId: "1", id: "1", customerName: "Ana", email: "ana@example.com", status: "procesando", createdAt: order.createdAt, total: 19.9, currency: "PEN", paymentMethod: "yape", formData: { platform: "Google" },
    items: [{ itemId: 1, slug: club.id, name: club.name, price: 19.9, quantity: 1, details: { platform: "Google" } }] };
  const panel = html(OrderInfo, { order: inPanel, status: "processing", real: [{ name: club.name, img: null }], notes: [], customer: customerCard(inPanel, [inPanel]), usd: null });
  assert.match(text(panel), /Inicia sesión con Google/);
  assert.match(text(panel), /1 unidad · club-global/);
  assert.doesNotMatch(panel, /turquia/i);
});

test("atajos del panel: de dónde llega el código y «Falta el correo»", () => {
  const all = (platform, slug = club.id, extra = []) => quickReplies({ id: "1", customerName: "Ana", total: 1, currency: "PEN", formData: {}, status: "procesando", items: [{ slug, name: "x", price: 1, quantity: 1, details: platform ? { platform } : null }, ...extra] }).flatMap((g) => g.items ?? g.replies ?? g.list ?? []);
  const of = (id, ...a) => all(...a).find((r) => r.id === id)?.text;
  assert.match(of("acc-code", "Google"), /código de verificación\* de Google o Epic Games a tu/);
  for (const p of ["Epic Games", undefined, "Inventada"]) assert.match(of("acc-code", p), /código de verificación\* de Epic Games a tu/);
  assert.match(of("acc-code", "Google", "pavos-800", [{ slug: `v2:/${"a".repeat(64)}`, name: "Regalo", price: 1, quantity: 1, details: { gameName: "Ana", platform: "Xbox" } }]), /de Google o Epic Games/, "de dónde es el usuario del regalo no cuenta");
  assert.match(of("acc-mail", "Google"), /necesitamos \*el correo\*/);
  assert.equal(of("acc-mail", "Riot", "lol-575-rp"), undefined);
  for (const p of ["Steam", "LEGO"]) assert.equal(of("acc-mail", p, "pavos-800"), undefined, `con ${p} el usuario vale`);
  assert.match(of("acc-code", "Google", "creditos-500"), /de Google o Epic Games/);
  assert.match(of("acc-code", "Google", "cristales-300"), /de Google o HoYoverse a tu/);
  assert.match(of("acc-code", "HoYoverse", "cristales-300"), /\* de HoYoverse a tu/);
  assert.match(of("acc-code", undefined, "cristales-300"), /de HoYoverse, Google, Apple, Facebook o X a tu/);
  assert.match(of("acc-button", "Google", "fotogramas-300"), /entrar a tu cuenta de Zenless Zone Zero con Google\./);
  assert.match(of("acc-button", "Roblox", "cuenta-1000-robux"), /entrar a tu cuenta de Roblox\./);
  assert.match(of("acc-code", "Apple", "cuenta-1000-robux"), /de Apple o Roblox a tu/);
  assert.match(of("acc-code", undefined, "cuenta-1000-robux"), /de Roblox, Google o Apple a tu/);
  for (const s of ["cristales-300", "esquirla-300", "fotogramas-300", "cuenta-1000-robux"]) {
    assert.match(of("acc-loginwith", undefined, s), /¿Con qué inicias sesión en /);
    assert.doesNotMatch(of("acc-loginwith", undefined, s), /contraseña/, "nadie debe leer que la escriba en el chat");
    assert.equal(of("acc-mail", undefined, s), undefined, "ahí el usuario vale");
  }
  assert.match(of("acc-mail", "Xbox", "club-xbox"), /el correo\* de tu cuenta de Xbox/);
  assert.doesNotMatch(of("acc-mail", "Xbox", "club-xbox"), /con qué inicias/);
});
