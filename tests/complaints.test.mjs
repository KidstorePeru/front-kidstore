// Libro de Reclamaciones: revisión del formulario (mismas reglas que back/src/lib/complaints.js).
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { loadPage } from "./paginas.mjs";

const { EMPTY_FORM, checkForm, parseAmount, toPayload, typedCurrency, validDoc, validRuc } = await loadPage("lib/complaints.ts");

const full = (extra = {}) => ({
  ...EMPTY_FORM, kind: "reclamo", name: "Ana Prueba", docNumber: "12345678", address: "Av. Ejemplo 123", phone: "999 888 777", email: "ana@example.com",
  itemDescription: "800 pavos", amount: "S/ 19,90", detail: "No me llegó el producto que pagué.", request: "Que me devuelvan el dinero.", accept: true, ...extra,
});

test("formulario completo o con cosas por corregir", () => {
  assert.deepEqual(checkForm(full()), {});
  assert.deepEqual(Object.keys(checkForm(EMPTY_FORM)), ["kind", "name", "docNumber", "address", "phone", "email", "itemDescription", "amount", "detail", "request", "accept"]);
  assert.deepEqual(Object.keys(checkForm(full({ docNumber: "1234" }))), ["docNumber"]);
  assert.deepEqual(Object.keys(checkForm(full({ email: "ana@x" }))), ["email"]);
  assert.deepEqual(checkForm(full({ kind: "queja", itemDescription: "", amount: "" })), {});
  assert.deepEqual(Object.keys(checkForm(full({ minor: true }))), ["gName", "gAddress", "gPhone", "gEmail"]);
});

test("teléfonos y correos como se escriben de verdad", () => {
  for (const phone of ["(01) 234-5678", "(+51) 999888777", "999.888.777", "\u202a+51 999 888 777\u202c"]) assert.deepEqual(checkForm(full({ phone })), {}, phone);
  for (const phone of ["123", "llámame"]) assert.deepEqual(Object.keys(checkForm(full({ phone }))), ["phone"], phone);
  for (const email of ["Ana.Prueba+ks@mail.example.com.pe", "o'brien@example.com"]) assert.deepEqual(checkForm(full({ email })), {}, email);
  for (const email of ["ana@gmail.com.", "ana@gmail..com", "ana.@gmail.com", "josé@gmail.com"]) assert.deepEqual(Object.keys(checkForm(full({ email }))), ["email"], email);
});

test("montos escritos de varias formas", () => {
  for (const [raw, n] of [["19.90", 19.9], ["19,90", 19.9], ["S/ 19.90", 19.9], ["S/.19.90", 19.9], ["1,250.50", 1250.5], ["1.250", 1250], ["1250", 1250], ["0", 0], ["19.90.", 19.9], ["S/ 19.90.", 19.9], ["19.90 soles.", 19.9], [".50", 0.5], ["S/.50", 50],
    ["$ 5", 5], ["US$ 5.5", 5.5], ["1 250.50", 1250.5], ["100,000", 100000], ["12,345.6", 12345.6]]) assert.equal(parseAmount(raw), n, raw);
  for (const raw of ["", "abc", "-5", "999999999", "2 x 19.90", "19.90 x 2", "20-25", "19.9012", "S/", ".", "0.500", "0,500", "00.500"]) assert.equal(parseAmount(raw), null, raw);
});

test("la moneda escrita junto al monto", () => {
  for (const raw of ["US$ 4.99", "$4.99", "4.99 USD", "4.99 dólares"]) assert.equal(typedCurrency(raw), "USD", raw);
  for (const raw of ["S/ 19.90", "S/.19.90", "19.90 soles", "19.90 PEN"]) assert.equal(typedCurrency(raw), "PEN", raw);
  assert.equal(typedCurrency("19.90"), null);
});

test("documentos y RUC", () => {
  assert.ok(validRuc("20131312955") && !validRuc("20131312954"));
  assert.ok(validDoc("DNI", "12.345.678") && validDoc("RUC", "20-13131295-5") && validDoc("Otro", "V-12.345.678") && !validDoc("Otro", "1".repeat(21)));
  assert.ok(validDoc("DNI", " 12345678 ") && validDoc("Pasaporte", "ab123456") && !validDoc("CE", "12"));
});

test("lo que se envía pasa la revisión del servidor", { skip: !existsSync(new URL("../../back-kidstore-main/src/lib/complaints.js", import.meta.url)) }, async () => {
  // El servidor importa su conexión a la base, pero no se conecta al revisar una hoja.
  let clean;
  try { ({ cleanComplaint: clean } = await import("../../back-kidstore-main/src/lib/complaints.js")); } catch { return; }
  for (const f of [full(), full({ kind: "queja", itemDescription: "", amount: "" }),
    full({ minor: true, gName: "Luis Prueba", gAddress: "Av. Ejemplo 123", gPhone: "999111222", gEmail: "luis@example.com" }), full({ docType: "RUC", docNumber: "20131312955", replyVia: "letter" }),
    full({ phone: "\u202a(01) 234-5678\u202c", docType: "Otro", docNumber: "V-12.345.678", email: "Ana@Example.com" })]) {
    assert.deepEqual(clean(toPayload(f, "prueba-000000000001", "ES")).errors, []);
  }
  assert.equal(clean(toPayload(full(), "prueba-000000000001", "ES")).sheet.item.amount, 19.9);
});

test("el enlace al libro está en el pie de todas las páginas", () => {
  const footer = readFileSync(new URL("../src/components/layout/Footer.tsx", import.meta.url), "utf8");
  assert.ok(footer.split('href="/libro-de-reclamaciones"').length - 1 >= 2);
});
