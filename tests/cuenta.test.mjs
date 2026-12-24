// Cuenta: a dónde se vuelve después de entrar, leer el código del correo, token vencido y textos en los dos idiomas.
// Ejecutar: npm test
import { test } from "node:test";
import assert from "node:assert/strict";

const { findCode, typedCode } = await import("../src/components/auth/readCode.ts");
const { tokenExpired } = await import("../src/components/auth/token.ts");
const { safeNext } = await import("../src/components/auth/safeNext.ts");
const { es } = await import("../src/i18n/es.ts");
const { en } = await import("../src/i18n/en.ts");

test("después de entrar solo se va a páginas de esta web", () => {
  for (const bad of ["//otro.com", "/\\otro.com", "///otro.com", "/a/../..//otro.com", "/\tjs", "https://otro.com", "javascript:alert(1)", "data:text/html,x", "otro.com", "", null, undefined, "/login", "/login?next=//otro.com", "/register/", "/reset-password#a"]) {
    assert.equal(safeNext(bad), "/", String(bad));
  }
  for (const ok of ["/", "/profile?tab=pedidos#x", "/games/", "/loginfo", "/mi-pedido?c=abc"]) assert.equal(safeNext(ok), ok);
  assert.equal(safeNext("//otro.com", "/profile"), "/profile");
});

test("al pegar, encuentra el código aunque venga con más texto", () => {
  for (const text of ["482913", " 482 913 ", "482-913", "Pedido 8001. Código: 482-913. Vale 10 minutos.", "KidStore 2026: tu código es 482913", "4 8 2 9 1 3", "Tu código\n482913\n10 minutos"]) {
    assert.equal(findCode(text), "482913", text);
  }
});

test("al pegar algo sin código no se inventa uno (gastaría un intento)", () => {
  assert.equal(findCode(" 48 2 "), "482");
  for (const text of ["", "hola", "Pedido 8001 del 24/12", "+51 983 454 837", "1234567", "pedido 706561205"]) assert.equal(findCode(text), null, text);
});

test("al escribir se van sumando cifras; si el teclado mete el código entero, ese es el que vale", () => {
  assert.equal(typedCode("4", ""), "4");
  assert.equal(typedCode("48 2", "48"), "482");
  assert.equal(typedCode("4829130", "482913"), "482913");
  assert.equal(typedCode("12482913", "12"), "482913");
  assert.equal(typedCode("abc", ""), "");
});

const token = (body) => `${Buffer.from(JSON.stringify(body)).toString("base64url")}.firma`;

test("el token vencido se nota sin preguntar al servidor; el que no se entiende lo decide el servidor", () => {
  const now = Date.UTC(2026, 11, 24);
  assert.equal(tokenExpired(token({ uid: 1, exp: now - 1 }), now), true);
  assert.equal(tokenExpired(token({ uid: 1, exp: now + 1000 }), now), false);
  for (const odd of [token({ uid: 1 }), token({ exp: "ayer" }), token(null), "", "abc", "{}.x"]) assert.equal(tokenExpired(odd, now), false, odd);
});

test("español e inglés tienen los mismos textos", () => {
  const keys = (o, p = "") => Object.entries(o).flatMap(([k, v]) => (v && typeof v === "object" && !Array.isArray(v) ? keys(v, `${p}${k}.`) : [p + k + (Array.isArray(v) ? v.length : "")])).sort();
  assert.deepEqual(keys(es), keys(en));
});
