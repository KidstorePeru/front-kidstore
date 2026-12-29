// Monedas de TikTok: qué enlace, qué usuario y qué QR se aceptan. Las reglas son las mismas en la web y en el servidor.
import test from "node:test";
import assert from "node:assert/strict";
import * as web from "../src/lib/tiktok.ts";
import * as back from "../../back-kidstore-main/src/lib/tiktok.js";
import { qrMatrix } from "../src/lib/qr.ts";
import { loadPage } from "./paginas.mjs";

const TOKEN = "AbCdEfGh1234567890-_AbCdEfGh1234567890-_xyz%3D_my";
const LONG = `https://www.tiktok.com/passport/web/scan_index/?aid=1459&append_common_params=1&hide_nav_bar=1&next_url=https%3A%2F%2Fwww.tiktok.com%2Fpassport%2Fweb%2Fscan_qrcode%2F&qr_source_aid=1459&token=${TOKEN}`;
const SHORT = "https://www.tiktok.com/t/ZAbCdEfGh-1x/";

for (const [name, lib] of [["web", web], ["servidor", back]]) {
  test(`${name}: solo pasan las dos formas del QR de TikTok`, () => {
    assert.equal(lib.tiktokQrUrl(SHORT), SHORT);
    assert.equal(lib.tiktokQrUrl(` ${SHORT.slice(0, -1)} `), SHORT);
    assert.equal(lib.tiktokQrUrl(LONG), LONG);
    for (const bad of [
      "", null, {}, "hola", "javascript:alert(1)", SHORT.replace("https", "http"),
      "https://www.tiktok.com.malo.com/t/ZAbCdEfGh/", "https://malo.com/t/ZAbCdEfGh/", "https://tiktok.com@malo.com/t/ZAbCdEfGh/",
      "https://user:x@www.tiktok.com/t/ZAbCdEfGh/", "https://www.tiktok.com:8443/t/ZAbCdEfGh/", "https://vm.tiktok.com/ZAbCdEfGh/",
      "https://www.tiktok.com/link/v2?aid=1988&target=https%3A%2F%2Fmalo.com", "https://www.tiktok.com/t/../link/v2?target=https://malo.com",
      `${SHORT}?target=https://malo.com`, `${SHORT}#x`, "https://www.tiktok.com/@kidstore", "https://www.tiktok.com/login",
      LONG.replace("https%3A%2F%2Fwww.tiktok.com%2Fpassport%2Fweb%2Fscan_qrcode%2F", "https%3A%2F%2Fmalo.com%2F"),
      LONG.replace(/&token=.*/, ""), `${LONG}&token=${TOKEN}`, `${LONG}&redirect=https%3A%2F%2Fmalo.com`, `https://www.tiktok.com/t/${"a".repeat(700)}/`,
    ]) assert.equal(lib.tiktokQrUrl(bad), null, String(bad));
  });

  test(`${name}: un enlace que no cabe en el dibujo del QR no se acepta`, () => {
    const long = (n) => `${LONG}&a=${"x".repeat(60)}&b=${"x".repeat(60)}&c=${"x".repeat(n)}`, fits = long(412 - long(0).length);
    assert.equal(fits.length, 412);
    assert.equal(lib.tiktokQrUrl(fits), fits);
    assert.equal(qrMatrix(fits).length, 77);
    assert.equal(lib.tiktokQrUrl(`${fits}x`), null);
    assert.equal(lib.tiktokQrUrl(`${LONG}&${"ñ".repeat(40)}=1`), null, "se mide como queda al final, no como llegó");
  });

  test(`${name}: cómo está dibujado el QR, solo si viene bien escrito`, () => {
    for (const look of ["3L6", "11M2", "15H7", "1Q0"]) assert.deepEqual(lib.qrLook(look), { look });
    for (const bad of [undefined, null, "", 36, "0L6", "16M2", "3l6", "3L8", "3L6 ", ["3L6"]]) assert.deepEqual(lib.qrLook(bad), {}, String(bad));
  });

  test(`${name}: el usuario queda sin @ y en minúsculas`, () => {
    for (const [raw, user] of [["@Maria.Live", "maria.live"], [" juan_123 ", "juan_123"], ["https://www.tiktok.com/@Maria.Live?lang=es", "maria.live"], ["tiktok.com/@ana", "ana"], ["ab", "ab"]])
      assert.equal(lib.tiktokUser(raw), user);
    for (const bad of ["", "@", "a", "termina.", "con espacio", "ñandú", "a".repeat(25), "correo@gmail.com", "https://malo.com/@ana", null])
      assert.equal(lib.tiktokUser(bad), null, String(bad));
  });

  test(`${name}: monedas de cada producto`, () => {
    assert.equal(lib.tiktokCoins("tiktok-1000-monedas"), 1000);
    assert.equal(lib.tiktokCoins("pavos-1000"), 0);
  });
}

test("la web y el servidor usan los mismos límites", () => {
  for (const k of ["TIKTOK_MAX_COINS", "TIKTOK_TERMS", "TIKTOK_QR_SECONDS", "TIKTOK_READY_SECONDS", "TIKTOK_CODE_SECONDS", "TIKTOK_CODE_KEEP_SECONDS"]) assert.equal(web[k], back[k], k);
});

test("se vende lo mismo que acepta el servidor, y ninguna de esas cantidades parece un código en el chat", async () => {
  const { MONEDAS } = await loadPage("data/tiktok.ts"), chat = await loadPage("lib/orderChat.ts");
  assert.deepEqual(MONEDAS.map((p) => p.slug), back.TIKTOK_PRODUCTS);
  for (const { units: n } of MONEDAS) for (const t of [`${n}`, `${n}.`, `¿el código QR es para los ${n}?`, `no me llega el código para las ${n}`, `solo me llegaron ${n}`, `me llegó ${n} de 30000`])
    assert.deepEqual([chat.looksLikeCode(t), back.looksLikeCode(t)], [false, false], t);
  // Sumas de varios paquetes, recargas a medias y montos de más de S/ 1,000: es justo lo que diría en un reclamo.
  for (const t of ["solo me llegaron 15000 de 20000", "me llegaron 25000", "me llegó 29750", "me llegaron 10 000 de 30 000", "15000", "10 000", "no me llega el código para las 15000", "I got 15000 of 20000",
    "pagué 1345 soles y no me llega el código", "pagué S/ 1345 y no me llega el código", "pagué 1345.90 y no me llega el código"]) assert.deepEqual([chat.looksLikeCode(t), back.looksLikeCode(t)], [false, false], t);
  for (const t of ["me llegó 15023", "me llegó 150001", "me llegó 150 000", "5000 12", "mi código es 5000 12", "mi código es 10 0001", "12345", "30050", "6000", "me llegó 300 000"]) assert.deepEqual([chat.looksLikeCode(t), back.looksLikeCode(t)], [true, true], t);
});

test("el código de TikTok se lee igual en la web y en el servidor, también si pega el mensaje entero", () => {
  const cases = [["482913", "482913"], [" 482 913 ", "482913"], ["4829-13", "482913"], ["4829", "4829"], ["ab12c3", "AB12C3"], ["48291357", "48291357"],
    ["[TikTok] 482913 es tu código de verificación, válido por 5 minutos", "482913"], ["Tu código es 482913. No lo compartas.", "482913"],
    ["", null], ["123", null], ["123456789", null], ["Hola1234", null], ["contraseña", null], ["abcdef", null], ["códigos 482913 y 552211", null], ["mi clave es Hola1234", null], ["mi clave Perrito2020", null], ["usuario maria2024", null], ["G-482913 is your code", "482913"], ["[TikTok]482913 is your code", "482913"], ["9".repeat(401), null], [null, null], [482913, null]];
  for (const [raw, want] of cases) { assert.equal(web.tiktokOtp(raw), want, String(raw)); assert.equal(back.tiktokOtp(raw), want, String(raw)); }
});

test("códigos y contraseñas en el chat: la web avisa de lo mismo que rechaza el servidor", async () => {
  const chat = await loadPage("lib/orderChat.ts");
  const start = ["", "mi ", "usuario maria.live ", "no ", "x", "¿", "(", "1", "1 ", "S/"];
  const word = ["código", "CODIGO:", "code", "cod", "pin", "PIN:", "me llegó", "me llego el", "me llegaron", "I got", "me llegó mi pedido", "contraseña", "clave", "clave:", "password is", "pass", "contraseña de mi cuenta es", "clave de operación", "operación", "encode", "código QR", "qr code", "mi contra es", "contraseña actual:", "me ha llegado", "cod. op.", "código de yape", "contraseña es esta:", "la clave es la siguiente", "password is this", "clave de TikTok", "contraseña tik tok", ""];
  const value = ["482913", "4829", "482 913", "48-29-13", "482.913", "4829133", "1000 monedas", "1000 de 2000", "49.90", "１２３４５６", "4\u200b82913", "Hola1234", "hola_mundo", "Secreta!", "\"Hola1234\"", "@maria.live22", "necesaria", "abc1", "", "482913.", "482913 y 12", "1000", "2000.", "5000", "30000", "10000 de 20000", "30001", "6000", "10 000", "15000", "1345 soles", "5000 12"];
  let codes = 0, passwords = 0;
  // Lo que dice quien todavía no tiene el código lleva cifras (su usuario, su correo, una fecha): tiene que poder contarlo.
  for (const t of ["No me llega el código, mi usuario es maria2024", "No me llegó el código. Mi correo es ana2024@gmail.com", "el código no llega, mi cuenta es @maria_2024", "el código llegó el 29/12/2026", "no me llega el código al correo juan.perez1990@gmail.com"]) assert.deepEqual([chat.looksLikeCode(t), back.looksLikeCode(t)], [false, false], t);
  for (const t of ["cod.482913", "código:482913", "código482913", "el código es (482913)", "code 482913"]) assert.deepEqual([chat.looksLikeCode(t), back.looksLikeCode(t)], [true, true], t);
  for (const a of start) for (const b of word) for (const c of value) for (const gap of [" ", "", ", "]) {
    const t = a + b + gap + c;
    assert.equal(chat.looksLikeCode(t), back.looksLikeCode(t), `código: ${t}`);
    assert.equal(chat.looksLikePassword(t), back.looksLikePassword(t), `contraseña: ${t}`);
    if (chat.looksLikeCode(t) || chat.looksLikePassword(t)) assert.ok(chat.hasCode(t), `se guardaría: ${t}`);
    codes += chat.looksLikeCode(t); passwords += chat.looksLikePassword(t);
  }
  assert.ok(codes > 500 && passwords > 200, `${codes} ${passwords}`);
});

test("el QR largo de TikTok cabe en el dibujo", () => {
  assert.equal(qrMatrix(LONG).length, 61);
  assert.equal(qrMatrix("x".repeat(412)).length, 77);
  assert.throws(() => qrMatrix("x".repeat(413)), /largo/);
});
