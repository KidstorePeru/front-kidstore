// Pestaña Seguridad del panel: clave nueva, QR, probador del navegador y movimientos en palabras sencillas.
import { test } from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import { qrMatrix, qrPath } from "../src/lib/qr.ts";
import { base32Decode, checkTotp, totpAt } from "../src/lib/totp.ts";
import { inGroups, newTotpSecret, otpauthUrl, testCode } from "../src/lib/totpSetup.ts";
import { auditText, deviceTitle } from "../src/lib/auditText.ts";

const S = "GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ", STEP = 30_000;

test("clave nueva: 32 letras válidas, distintas cada vez, y el servidor la lee igual en grupos o como enlace", () => {
  const seen = new Set();
  for (let i = 0; i < 300; i++) {
    const k = newTotpSecret();
    assert.match(k, /^[A-Z2-7]{32}$/);
    seen.add(k);
    assert.equal(base32Decode(k).length, 20);
    assert.deepEqual(base32Decode(inGroups(k).join(" ")), base32Decode(k));
    assert.deepEqual(base32Decode(otpauthUrl(k)), base32Decode(k));
  }
  assert.equal(seen.size, 300);
});

test("lo que aprueba el probador del navegador, lo acepta el servidor", async () => {
  for (let i = 0; i < 60; i++) {
    const k = newTotpSecret(), now = 1_700_000_000_000 + i * 7_777_777, step = Math.floor(now / STEP);
    const code = totpAt(base32Decode(k), step, 6);
    assert.equal(await testCode(k, code, now), "ok");
    assert.ok(checkTotp(k, code, now));
  }
});

test("reloj del celular: hasta 30 s vale, unos minutos avisa del reloj, otra clave no corresponde", async () => {
  const now = 1_800_000_000_000, step = now / STEP, at = (d) => totpAt(base32Decode(S), step + d, 6);
  for (const d of [-1, 0, 1]) assert.equal(await testCode(S, at(d), now), "ok");
  for (const d of [-20, -6, 2, 9]) assert.equal(await testCode(S, at(d), now), "clock");
  assert.equal(await testCode(S, at(500), now), "wrong");
});

// Huellas comparadas módulo a módulo con otro generador de QR (0 diferencias en 7 textos, versiones 1 a 10).
test("QR: misma imagen que el generador de referencia", () => {
  const hash = (t) => crypto.createHash("sha256").update(qrMatrix(t).map((r) => r.map(Number).join("")).join("\n")).digest("hex").slice(0, 16);
  assert.equal(hash("A"), "bc9009ae87ca68f1");
  assert.equal(hash("hola KidStore"), "dbe54bace2aaa488");
  assert.equal(hash("z".repeat(50)), "dfb98c39c54cc29e");
  assert.equal(hash("z".repeat(110)), "e1bf7b60164cc7bb");
  assert.equal(hash("z".repeat(210)), "c910729c181d5c61");
  const m = qrMatrix(otpauthUrl(S));
  assert.ok(m.every((r) => r.length === m.length));
  assert.match(qrPath(m), /^M/);
});

test("movimientos: se entienden, y una acción desconocida nunca se esconde", () => {
  assert.equal(auditText({ action: "order_status", detail: { orderId: "81", from: "payment_review", to: "processing" } }).text, "Pedido #81: de «Pago por verificar» a «Pagado»");
  assert.match(auditText({ action: "chat_access_view", detail: { orderId: "9" } }).text, /datos de acceso del pedido #9/);
  assert.equal(auditText({ action: "login.blocked", detail: { ip: "1.2.3.4" } }).kind, "alert");
  assert.match(auditText({ action: "cosa_nueva" }).text, /cosa_nueva/);
  // Los nombres que usa el servidor para accesos, avisos y ajustes de la tienda
  assert.deepEqual(auditText({ action: "admin_login", detail: { kind: "login", ip: "1.2.3.4", device: "Chrome en Windows" } }), { kind: "access", text: "Entró un equipo nuevo al panel", note: "Chrome en Windows · IP 1.2.3.4" });
  assert.equal(auditText({ action: "admin_login", detail: { kind: "blocked", ip: "", device: "" } }).kind, "alert");
  assert.deepEqual(auditText({ action: "admin_login", detail: { kind: "blocked", ip: "1.2.3.4", device: "Chrome en Windows, con tu contraseña correcta" } }),
    { kind: "alert", text: "Alguien puso bien tu contraseña y falló el código de 6 cifras", note: "Si no fuiste tú, cámbiala ya. Chrome en Windows · IP 1.2.3.4" });
  assert.equal(auditText({ action: "push_device_add", detail: { label: "Chrome en Windows" } }).text, "Un equipo empezó a recibir los avisos del panel");
  assert.equal(auditText({ action: "push_device_remove", detail: { label: "Chrome en Windows" } }).text, "Se quitó un equipo de los avisos");
  assert.match(auditText({ action: "site_config", detail: {} }).text, /lo que se muestra en la tienda/);
  assert.deepEqual(auditText({ action: "site_config", detail: { "game:roblox": false } }), { kind: "settings", text: "Se ocultó algo en la tienda", note: "roblox" });
  assert.deepEqual(auditText({ action: "site_config", detail: { "fortnite:product:pavos-800": true } }), { kind: "settings", text: "Se volvió a mostrar algo en la tienda", note: "fortnite · pavos-800" });
  assert.deepEqual(auditText({ action: "site_config", detail: { "flow:comprobante": false } }), { kind: "settings", text: "Se apagó completar los pedidos en la web", note: "En toda la tienda" });
  assert.equal(auditText({ action: "order_status", detail: { orderId: 9, from: "pending", to: "cancelled", silent: true } }).note, "Sin avisar al cliente");
  assert.match(auditText({ action: "auto.game", detail: { game: "hok", on: true } }).text, /Honor of Kings/);
  // Un cliente que cambia su correo: si le robaron la cuenta, aquí queda el anterior.
  assert.deepEqual(auditText({ action: "user_email", detail: { userId: 3, username: "ana", from: "a@example.com", to: "b@example.com", orders: 1 } }),
    { kind: "account", text: "Un cliente cambió el correo de su cuenta (ana)", note: "De a@example.com a b@example.com · 1 pedido pasó al correo nuevo" });
  for (const action of ["order_status", "review_status", "auto.game", "season.mode", "push.remove", "x"]) for (const detail of [null, undefined, {}, { orderId: null }]) {
    const { text } = auditText({ action, detail });
    assert.ok(text.length > 5 && !/undefined|null|\[object/.test(text), `${action}: ${text}`);
  }
});

test("nombre del equipo", () => {
  assert.equal(deviceTitle("Windows · Chrome"), "Chrome en Windows");
  assert.equal(deviceTitle("Safari en iPhone"), "Safari en iPhone");
  assert.equal(deviceTitle(null), "Equipo sin nombre");
});
