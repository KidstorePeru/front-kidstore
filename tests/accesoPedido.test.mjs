// Cuentas que pide un pedido y cuáles faltan (components/orders/access.ts). Mismos casos que el back: tests/acceso.test.mjs.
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
const { accessState, accountGame, accountLogin, accountProducts, accountsOf, mayShare } = await import("../src/components/orders/access.ts");

const pavos = { id: "pavos-2400", name: "2.400 V-Bucks" };
const cristales = { id: "cristales-300", name: "300 Cristales de Génesis" };
const luna = { id: "bendicion-welkin", name: "Bendición de la Luna Welkin" };
const hsr = { id: "esquirla-300", name: "300 Esquirlas Oníricas" };
const regalo = { id: "v2:/17fe9b7908485ae800e611cbff3108d419b46d243de656a1678d62ebf1431087", name: "Kim K festiva" };
const porUsuario = { id: "usuario-1000-robux", name: "1.000 Robux" };
const club = { id: "club-turquia", name: "Club de Fortnite" };
const sent = (id, item) => ({ id, kind: "access", accessAvailable: true, item });
const open = (items, messages) => accessState(items, messages).open.map((a) => a.game);

test("una cuenta por juego, no por producto; los regalos y lo que va sin acceso no piden ninguna", () => {
  assert.deepEqual(accountsOf([cristales, cristales, luna]), [{ game: "genshin", ids: [cristales.id, luna.id], names: [cristales.name, luna.name] }]);
  assert.deepEqual(accountsOf([regalo, cristales, porUsuario]).map((a) => a.game), ["genshin"]);
  assert.deepEqual(accessState([regalo], []), { accounts: [], open: [], left: 0 });
});

test("hasta que llega el último acceso sigue faltando", () => {
  const items = [cristales, luna, pavos];
  assert.deepEqual(open(items, []), ["genshin", "fortnite"]);
  assert.deepEqual(open(items, [sent(1, luna.name)]), ["fortnite"]);
  assert.deepEqual(open(items, [sent(1, luna.name), sent(2, cristales.name)]), ["fortnite"]); // repetir la misma no cierra otra
  assert.equal(accessState(items, [sent(1, luna.name), sent(2, pavos.name)]).left, 0);
  // Borrado (pasaron 24 h): hay que volver a mandarlo
  assert.deepEqual(open(items, [{ ...sent(1, luna.name), accessAvailable: false }, sent(2, pavos.name)]), ["genshin"]);
});

test("mensajes sin producto (de antes o de un servidor sin actualizar): cuentan, aunque no se sepa de cuál son", () => {
  assert.equal(accessState([pavos], [sent(1)]).left, 0);
  const one = accessState([cristales, pavos], [sent(1)]);
  assert.equal(one.left, 1);
  assert.equal(one.open.length, 2);
  assert.equal(accessState([cristales, pavos], [sent(1), sent(2)]).left, 0);
});

test("Robux que pasan a «Vía Cuenta»: falta la de Roblox aunque la página aún tenga el producto de antes", () => {
  const items = [pavos, porUsuario], moved = { id: 5, kind: "text", auto: "via_account" };
  assert.deepEqual(open(items, []), ["fortnite"]);
  assert.deepEqual(open(items, [sent(3), moved]), ["roblox"]);
  assert.deepEqual(open(items, [sent(3, pavos.name), moved]), ["roblox"]);
  assert.equal(accessState(items, [sent(3), moved, sent(9)]).left, 0);
  assert.deepEqual(accountsOf([porUsuario], true)[0].ids, ["cuenta-1000-robux"]); // el código que ahora tiene el pedido
});

test("el Club que ya fue con un código no pide su cuenta", () => {
  assert.deepEqual(open([club, cristales], [{ id: 1, kind: "text", clubCode: "KS-1" }]), ["genshin"]);
});

test("cómo se nombra cada cuenta, y cuáles suelen ser la misma", () => {
  const [genshin, fortnite, star] = accountsOf([cristales, luna, pavos, hsr]);
  assert.equal(accountProducts(genshin, false), "300 Cristales de Génesis y Bendición de la Luna Welkin");
  assert.equal(accountProducts({ ...genshin, names: ["A", "B", "C"] }, true), "A and 2 more");
  assert.deepEqual([accountGame(genshin), accountLogin(genshin), accountGame(fortnite), accountLogin(fortnite)], ["Genshin Impact", "HoYoverse", "Fortnite", "Fortnite"]);
  assert.equal(mayShare(genshin, star), true);
  assert.equal(mayShare(genshin, fortnite), false);
  assert.equal(mayShare(genshin, genshin), false);
});
