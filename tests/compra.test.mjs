// La compra: aquí se pierde dinero si algo falla. Correo, carrito guardado, borrador, envío del pedido, textos de error y
// el total, que tiene que ser el mismo en la web, el servidor y el panel. Ejecutar: npm test
import { beforeEach, test } from "node:test";
import assert from "node:assert/strict";
import { load } from "./pedidoWeb.mjs";

const { cleanEmail, emailHint, validEmail } = await load("components/checkout/emailHint.ts");
const { payLines, payTotal } = await load("components/checkout/payment.ts");
const { missingData } = await load("components/checkout/itemDetails.ts");
const { saveOrder, saveProblem } = await load("components/checkout/saveOrder.ts");
const { cleanCart, refreshCartFull } = await load("lib/cartRefresh.ts");
const D = await load("lib/checkoutDraft.ts");
const { proofSize } = await load("lib/paymentProof.ts");
const { checkOrderPrices, usdTotal } = await load("components/admin/priceCheck.ts");

/** sessionStorage de mentira. `full` = lleno · `off` = el navegador no deja usarlo. */
const store = { data: new Map(), full: false, off: false };
Object.defineProperty(globalThis, "sessionStorage", { configurable: true, get() {
  if (store.off) throw new Error("SecurityError");
  return {
    getItem: (k) => store.data.get(k) ?? null, removeItem: (k) => void store.data.delete(k),
    setItem: (k, v) => { if (store.full) throw new Error("QuotaExceededError"); store.data.set(k, String(v)); },
  };
} });
beforeEach(() => { store.full = store.off = false; D.clearDraft(); store.data.clear(); });

const item = (extra = {}) => ({ slug: "pavos-800", name: "800 V-Bucks", img: "/fortnite/a.webp", price: 22.9, priceOld: 26.32, region: "Global",
  format: "Digital", tabLabel: "Recarga de Pavos", quantity: 1, orderData: { platform: "xbox" }, ...extra });
const paying = (extra = {}) => ({ method: "yape", contact: { name: "Ana", email: "ana@example.com", phone: "999888777" }, items: [item()],
  total: 22.9, number: "123", key: "clave", at: Date.now(), ...extra });

// ── Correo ───────────────────────────────────────────────────
test("El correo vale aquí lo mismo que en el servidor", () => {
  // Reglas del back (orders.controller.js): sin <>()[],;:"\ y con un punto en el dominio.
  for (const ok of ["ana@gmail.com", "ana.perez+juego@correo.com.pe", " ana@gmail.com ", "ana@gmail.com.", "ana@gmail.com,", "ana@gmail.com\u200b"]) assert.ok(validEmail(ok), ok);
  for (const bad of ["", "ana", "ana@gmail", "ana,perez@gmail.com", "ana@gmail,com", "<ana@gmail.com>", "ana@@gmail.com", "ana perez@gmail.com", `${"a".repeat(250)}@gmail.com`]) assert.ok(!validEmail(bad), bad);
  assert.equal(cleanEmail(" ana@gmail.com., "), "ana@gmail.com");
});

test("Sugiere el correo bien escrito y no molesta con los que existen", () => {
  const fixed = { "ana@gmial.com": "ana@gmail.com", "ana@gmail.con": "ana@gmail.com", "ana@gmail": "ana@gmail.com", "ana@hotmal.com": "ana@hotmail.com",
    "ana@outlok.com": "ana@outlook.com", "ana@yaho.com": "ana@yahoo.com", "ana@gmail.com,": "ana@gmail.com" };
  for (const [bad, good] of Object.entries(fixed)) assert.equal(emailHint(bad), good, bad);
  for (const ok of ["ana@gmail.com", "ana@mail.com", "ana@hotmail.es", "ana@ymail.com", "ana@pucp.edu.pe", "ana@empresa.pe", "ana", "", "ana@"]) assert.equal(emailHint(ok), null, ok);
});

// ── Carrito guardado ─────────────────────────────────────────
test("Un carrito dañado conserva lo que se entiende", () => {
  assert.deepEqual(cleanCart("nada"), []);
  assert.deepEqual(cleanCart([null, 3, {}, { slug: "x" }, { slug: "x", name: "X", price: "caro" }, { slug: "x", name: "X", price: -1 }]), []);
  const [a] = cleanCart([{ slug: "pavos-800", name: "800", price: 22.9, quantity: "2.7", img: "https://malo.example/x.png", orderData: { platform: "epic", password: "secreto", uid: 5 } }]);
  assert.equal(a.quantity, 2);
  assert.equal(a.img, "", "una imagen de otra web rompería la página");
  assert.deepEqual(a.orderData, { platform: "epic" }, "ni contraseñas ni datos que no son texto");
  for (const q of [0, -3, NaN, undefined]) assert.equal(cleanCart([{ slug: "a", name: "A", price: 1, quantity: q }])[0].quantity, 1);
});

test("El carrito guardado toma el precio de hoy y avisa de lo que ya no se vende", () => {
  const now = Date.UTC(2027, 1, 1), gift = { slug: `v2:/${"a".repeat(64)}`, name: "Skin", tabLabel: "Tienda", orderData: { user: "ana" } };
  const { items, removed } = refreshCartFull([
    item({ price: 1 }), item({ slug: "pase-musical", name: "Pase Musical" }),
    item({ ...gift, name: "Vencida", format: "800 V-Bucks", expiresAt: now - 1 }), item({ ...gift, name: "Sin precio", price: 0, format: "" }),
  ], false, now);
  assert.deepEqual(items.map((i) => i.slug), ["pavos-800"]);
  assert.ok(items[0].price > 1);
  assert.deepEqual(removed.map((r) => r.name), ["Pase Musical", "Vencida", "Sin precio"]);
  // Se guarda en español: a quien compra en inglés se le avisa en inglés.
  const old = refreshCartFull([item({ slug: "pack-misiones-conejita-momia", name: "Pack de Misiones de Conejita Momia" })], true, now);
  assert.equal(old.items.length, 0);
  assert.doesNotMatch(old.removed[0].name, /Misiones/);
});

test("Un producto por ID sin su ID no se puede pagar", () => {
  const ff = { slug: "ff-110-diamantes", tabLabel: "Diamantes" };
  assert.match(missingData(item({ ...ff, orderData: undefined }), false), /ID de jugador/);
  assert.equal(missingData(item({ ...ff, orderData: { uid: "55667788" } }), false), "");
  assert.equal(missingData(item({ slug: "ml-86-diamantes", orderData: { uid: "1" } }), true), "your Zone ID");
  assert.match(missingData(item({ slug: `v2:/${"b".repeat(64)}`, tabLabel: "Tienda", orderData: undefined }), false), /Epic Games/);
  assert.equal(missingData(item({ orderData: undefined }), false), "", "los pavos piden la cuenta después, en el chat");
});

// ── Borrador ─────────────────────────────────────────────────
test("El número y la clave del pedido no cambian entre reintentos; con otra compra, sí", () => {
  const a = D.orderIds("carrito-1");
  assert.deepEqual(D.orderIds("carrito-1"), a);
  assert.ok(Number(a.number) > 0 && Number(a.number) < 2_147_483_647, "cabe en INTEGER de Postgres");
  assert.match(a.key, /^[0-9a-f]{36}$/);
  assert.notEqual(D.orderIds("carrito-2").key, a.key);
});

test("La ventana de pago se reabre completa, o no se reabre", () => {
  D.saveDraft({ paying: paying() });
  assert.equal(D.openPayment()?.total, 22.9);
  for (const broken of [{ total: 0 }, { items: [] }, { key: "" }, { method: 3 }, { contact: { name: "Ana" } }, { at: Date.now() - 7 * 3_600_000 }, { at: Date.now() + 60_000 }]) {
    D.saveDraft({ paying: paying(broken) });
    assert.equal(D.openPayment(), null, JSON.stringify(broken).slice(0, 60));
  }
});

test("Sin almacenamiento o con él lleno, el borrador vive en la página", () => {
  for (const how of ["off", "full"]) {
    D.clearDraft(); store.off = store.full = false; store[how] = true;
    const ids = D.orderIds("x");
    assert.deepEqual(D.orderIds("x"), ids, how);
    D.saveProof("yape 1", { data: "QUJD", bytes: 3, preview: "" });
    assert.equal(D.readProof("yape 1"), null, how);
    D.saveDraft({ paying: paying() });
    assert.ok(D.openPayment(), how);
  }
});

test("La captura guardada solo vale para el mismo pago", () => {
  D.saveProof("yape 22.9", { data: "QUJD", bytes: 3, preview: "x" });
  assert.equal(D.readProof("yape 22.9")?.preview, "data:image/jpeg;base64,QUJD");
  assert.equal(D.readProof("yape 30"), null);
  D.saveProof("yape 22.9", { data: '"><script>', bytes: 3, preview: "x" });
  assert.equal(D.readProof("yape 22.9"), null);
});

test("Al terminar se borra todo y solo queda el enlace al pedido", () => {
  D.saveDraft({ contact: { name: "Ana" }, paying: paying() });
  D.saveProof("yape 22.9", { data: "QUJD", bytes: 3, preview: "x" });
  D.clearDraft("/mi-pedido?c=abc");
  assert.equal(D.lastSent(), "/mi-pedido?c=abc");
  assert.equal(D.openPayment(), null);
  assert.equal(D.readProof("yape 22.9"), null);
  assert.equal(D.contactDraft().name, null);
  D.clearDraft("https://malo.example/");
  assert.equal(D.lastSent(), null);
});

// ── Envío ────────────────────────────────────────────────────
/** Servidor falso: responde en orden; la última respuesta se repite. "corte" = no llega respuesta. */
async function send(...answers) {
  const real = globalThis.fetch, wait = globalThis.setTimeout, sent = [];
  globalThis.setTimeout = (f, ms, ...a) => wait(f, ms > 5000 ? ms : 0, ...a); // sin esperar entre reintentos
  globalThis.fetch = async (_u, o) => {
    const a = answers[Math.min(sent.length, answers.length - 1)];
    sent.push(JSON.parse(o.body));
    if (a === "corte") throw new TypeError("Failed to fetch");
    return new Response(JSON.stringify(a.body ?? {}), { status: a.status });
  };
  try { return { result: await saveOrder(paying(), { data: "QUJD", bytes: 3, preview: "" }, "ES"), sent }; }
  finally { globalThis.fetch = real; globalThis.setTimeout = wait; }
}

test("Si se corta la respuesta, reintenta con el mismo número y la misma clave", async () => {
  const { result, sent } = await send("corte", { status: 502 }, { status: 200, body: { duplicate: true, token: "abc" } });
  assert.deepEqual(result, { ok: true, token: "abc" });
  assert.equal(sent.length, 3);
  assert.equal(new Set(sent.map((b) => `${b.email} ${b.order.orderId} ${b.order.checkoutKey}`)).size, 1);
  assert.equal(sent[0].order.total, 22.9);
});

test("Un rechazo del servidor no se repite; sin respuesta, tres intentos y lo dice", async () => {
  const bad = await send({ status: 400, body: { code: "BAD_ITEM", error: "x" } });
  assert.equal(bad.sent.length, 1);
  assert.deepEqual([bad.result.ok, bad.result.status, bad.result.code], [false, 400, "BAD_ITEM"]);
  const lost = await send("corte");
  assert.equal(lost.sent.length, 3);
  assert.deepEqual([lost.result.ok, lost.result.status], [false, 0]);
});

test("Cada error del servidor se explica, dice qué hacer y sale en el idioma del cliente", () => {
  const cases = [
    [{ status: 400, code: "BAD_PAYMENT", error: "x" }, /elige otra/, /choose another/],
    [{ status: 400, code: "BAD_ITEM", error: "x" }, /agrégalo otra vez/, /add it again/],
    [{ status: 400, code: "TOTAL_MISMATCH", error: "x" }, /actualiza la página/, /refresh the page/],
    [{ status: 400, code: "PROOF_REQUIRED", error: "Sube la captura de tu pago para confirmar el pedido." }, /Sube la captura/, /Upload a screenshot/, "needsProof"],
    [{ status: 413, code: "TOO_LARGE", error: "x" }, /pesa demasiado/, /too heavy/, "badProof"],
    [{ status: 400, error: "La imagen del comprobante es demasiado grande (máximo 3 MB)." }, /pesa demasiado/, /too heavy/, "badProof"],
    [{ status: 400, error: "Tu captura es muy pequeña y no se puede leer: sube la imagen completa del pago." }, /muy pequeña/, /too small/, "badProof"],
    [{ status: 400, error: "El comprobante debe ser una imagen (JPG, PNG o WEBP)." }, /JPG/, /JPG/, "badProof"],
    [{ status: 429, code: "TOO_MANY", error: "Demasiados pedidos seguidos. Espera unos minutos." }, /Espera unos minutos/, /Wait a few minutes/],
    [{ status: 400, error: "Email y orden son requeridos." }, /tu correo/, /your email/],
    [{ status: 400, error: "Datos del pedido incompletos." }, /inténtalo otra vez/, /try again/],
    [{ status: 500, error: "Error al guardar la orden." }, /no se duplicará/, /won't be duplicated/],
    [{ status: 0 }, /Revisa tu conexión/, /Check your connection/],
  ];
  for (const [fail, es, en, flag] of cases) {
    const a = saveProblem(fail, false), b = saveProblem(fail, true), id = `${fail.status} ${fail.code ?? fail.error ?? ""}`;
    assert.match(a.text, es, id);
    assert.match(b.text, en, id);
    assert.doesNotMatch(b.text, /[áéíóúñ¿¡]/i, `${id}: en inglés`);
    for (const k of ["badProof", "needsProof"]) assert.equal(!!a[k], k === flag, `${id} ${k}`);
  }
});

// ── El monto ─────────────────────────────────────────────────
test("El total es el mismo en la web, el servidor y el panel, y las líneas suman", () => {
  const at = new Date().toISOString();
  for (const rate of [0.2613, 0.269, 0.28672, 0.3077]) for (const method of ["yape", "plin", "transferencia", "paypal", "binance"])
    for (const pen of [0.9, 3.3, 22.9, 62.1, 107.8, 19.5 * 3 + 0.1 + 0.2, 1234.56]) {
      const rates = { USD: rate }, total = payTotal(pen, method, rates), l = payLines(pen, method, rates), id = `${method} ${pen} ${rate}`;
      assert.equal(l.total, total, id);
      assert.equal(Math.round((l.subtotal + l.surcharge + l.feePercent + l.feeFixed) * 100), Math.round(total * 100), id);
      assert.ok(l.surcharge >= 0 && l.feePercent >= 0, id);
      assert.equal(total, Number(total.toFixed(2)), id);
      const usd = method === "paypal" || method === "binance";
      if (usd) {
        assert.ok(Math.abs(total - usdTotal(pen, method, rate)) < 0.006, id);
        assert.ok(total >= 0.2 * pen && total <= 0.45 * pen + 0.5, `${id}: el servidor lo rechazaría`);
      } else assert.ok(Math.abs(total - pen) < 0.006, id);
      const check = checkOrderPrices([{ slug: "x", name: "X", price: pen, quantity: 1 }], total, usd ? "USD" : "PEN", at, method, false, rate);
      assert.equal(check.totalMismatch, false, id);
    }
});

// ── La captura ───────────────────────────────────────────────
test("La captura se reduce sin volverla ilegible", () => {
  assert.deepEqual(proofSize(1080, 2400), { width: 720, height: 1600 });
  assert.deepEqual(proofSize(400, 800), { width: 400, height: 800 });
  const long = proofSize(1080, 20000); // el recibo entero en una sola imagen
  assert.ok(long.width >= 500 && long.width * long.height <= 6.1e6, JSON.stringify(long));
  assert.ok(Math.min(...Object.values(proofSize(1200, 12000))) >= 100);
});
