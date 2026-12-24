// Página del pedido: hora real, días del chat, textos vacíos, nombre del equipo y respuestas rápidas.
// Ejecutar: npm test
import { afterEach, test } from "node:test";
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

const { onClockChange, realNow, setServerTime } = await import("../src/lib/clock.ts");
const { chatDay, isBlank, isNewDay, isSupportOpen } = await import("../src/lib/orderChat.ts");
const { deviceLabel } = await import("../src/lib/push.ts");
const { linkExpired } = await import("../src/lib/activationLink.ts");
const { customerReplies } = await import("../src/components/orders/chat/quickReplies.ts");

const TZ = process.env.TZ;
afterEach(() => { setServerTime(new Date().toUTCString()); if (TZ === undefined) delete process.env.TZ; else process.env.TZ = TZ; });

test("reloj del celular adelantado: se usa la hora del servidor y «Hoy» sigue siendo hoy", () => {
  const real = Date.now() - 26 * 3_600_000; // el aparato va 26 h adelantado
  let told = 0;
  const off = onClockChange(() => { told += 1; });
  assert.equal(chatDay(new Date(real).toISOString()) === "Hoy", false);
  setServerTime(new Date(real).toUTCString());
  assert.ok(Math.abs(realNow() - real) < 2000);
  assert.equal(chatDay(new Date(real).toISOString()), "Hoy");
  assert.equal(told, 1);
  off();
});

test("un desfase de segundos, una fecha rara o sin fecha no mueven el reloj", () => {
  for (const d of [new Date(Date.now() - 60_000).toUTCString(), "no es una fecha", null]) {
    setServerTime(d);
    assert.ok(Math.abs(realNow() - Date.now()) < 50);
  }
});

test("los días del chat son los del aparato, igual que la hora de cada mensaje", () => {
  // 23:30 y 0:30 en Lima = 5:30 y 6:30 de la mañana en Madrid: allí es el mismo día.
  const a = "2026-12-24T04:30:00.000Z", b = "2026-12-24T05:30:00.000Z", now = Date.parse(b);
  process.env.TZ = "America/Lima";
  assert.equal(isNewDay(a, b), true);
  assert.equal(chatDay(a, false, now), "Ayer");
  process.env.TZ = "Europe/Madrid";
  assert.equal(isNewDay(a, b), false);
  assert.equal(chatDay(a, false, now), "Hoy");
  assert.equal(chatDay("2026-12-21T12:00:00.000Z", false, now), "lun. 21 dic.");
});

test("el horario de atención no depende de la zona del aparato", () => {
  for (const zone of ["America/Lima", "Europe/Madrid", "Asia/Tokyo"]) {
    process.env.TZ = zone;
    assert.equal(isSupportOpen(new Date("2026-12-24T15:00:00.000Z")), true); // jueves 10 a. m. en Lima
    assert.equal(isSupportOpen(new Date("2026-12-24T10:00:00.000Z")), false); // 5 a. m.
  }
});

test("texto hecho solo de caracteres invisibles: no se envía", () => {
  for (const t of ["", "  \n ", "\u200b\u2060", "\u202e", "\ufeff \u3164"]) assert.equal(isBlank(t), true, JSON.stringify(t));
  for (const t of ["a", "👍", "\u200bhola", "مرحبا"]) assert.equal(isBlank(t), false, JSON.stringify(t));
});

test("nombre del equipo para la lista del panel: «Chrome en Windows»", () => {
  const win = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";
  const android = "Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36";
  const iphone = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1";
  const mac = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Safari/605.1.15";
  assert.equal(deviceLabel(win, false), "Chrome en Windows");
  assert.equal(deviceLabel(`${win} Edg/131.0.0.0`, false), "Edge en Windows");
  assert.equal(deviceLabel(`${win} OPR/115.0.0.0`, false), "Opera en Windows");
  assert.equal(deviceLabel(android, false), "Chrome en Android");
  assert.equal(deviceLabel(android.replace("Chrome/", "SamsungBrowser/27.0 Chrome/"), false), "Samsung Internet en Android");
  assert.equal(deviceLabel(iphone, true), "Safari en iPhone");
  assert.equal(deviceLabel(iphone.replace("Version/18.1", "CriOS/131.0"), true), "Chrome en iPhone");
  assert.equal(deviceLabel(mac, false), "Safari en Mac");
  assert.equal(deviceLabel(mac, true), "Safari en iPad"); // el iPad se presenta como Mac
  assert.equal(deviceLabel("", false), "Navegador en otro aparato");
});

test("link de Nitro: pasadas 24 horas ya no se dice que está listo", () => {
  const at = "2026-12-24T15:00:00.000Z";
  assert.equal(linkExpired(at, Date.parse("2026-12-25T14:59:00.000Z")), false);
  assert.equal(linkExpired(at, Date.parse("2026-12-25T15:00:00.000Z")), true);
});

test("pago rechazado: si ya se le dijo el motivo no se le ofrece preguntar por qué", () => {
  const base = { EN: false, status: "rejected", kind: "access", mode: null, accessSent: false, club: null, problem: false, newProof: false, slugs: ["pavos-800"] };
  const labels = (reason) => customerReplies({ ...base, reason }).map((r) => r.label);
  assert.ok(labels(false).includes("¿Por qué no se confirmó?"));
  assert.ok(!labels(true).includes("¿Por qué no se confirmó?"));
  assert.ok(labels(true).includes("Dar el n.º de operación"));
});
