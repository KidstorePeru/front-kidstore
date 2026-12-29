// Lo que el proxy del servidor de Next deja pasar cuando el backend responde con error (lib/backend.ts).
// Ejecutar: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { register } from "node:module";

register("data:text/javascript," + encodeURIComponent('export async function resolve(s, c, next) { return next(s === "next/server" ? "next/server.js" : s, c); }'));
process.env.NEXT_PUBLIC_API_URL = "http://backend.test";
process.env.ADMIN_SESSION_TOKEN = "de-prueba";
const { proxyToBackend } = await import("../src/lib/backend.ts");

const answer = async (status, body) => {
  globalThis.fetch = async () => new Response(JSON.stringify(body), { status });
  const log = console.error;
  console.error = () => {};
  try { const r = await proxyToBackend("/x", { method: "PATCH", admin: true, fallback: { orders: [] } }); return { status: r.status, body: await r.json() }; }
  finally { console.error = log; }
};

test("reembolso repetido: el panel recibe lo ya devuelto y el total del pedido", async () => {
  const previous = { amount: 20, currency: "PEN", at: "2026-12-24T10:00:00Z" };
  assert.deepEqual(await answer(409, { success: false, code: "REFUND_AGAIN", error: "Ya se devolvió", previous, total: 34.9 }),
    { status: 409, body: { success: false, orders: [], previous, total: 34.9, error: "Ya se devolvió", code: "REFUND_AGAIN" } });
});

test("QR de TikTok: el panel recibe en qué paso va el pedido, o cuál tiene el QR ahora", async () => {
  const tiktok = { step: "waiting", id: 42, left: 890, user: "maria.live" };
  assert.deepEqual(await answer(409, { success: false, code: "STEP_CHANGED", error: "Cambió", tiktok }),
    { status: 409, body: { success: false, orders: [], tiktok, error: "Cambió", code: "STEP_CHANGED" } });
  assert.equal((await answer(409, { code: "QR_BUSY", error: "Ocupado", other: 123 })).body.other, 123);
  assert.deepEqual((await answer(409, { code: "X", tiktok: null, other: { id: 1 } })).body, { success: false, orders: [], code: "X" });
});

test("de un error solo pasa lo previsto", async () => {
  const { body } = await answer(500, { error: { stack: "…" }, code: 7, total: "34.9", secreto: "x" });
  assert.deepEqual(body, { success: false, orders: [] });
});
