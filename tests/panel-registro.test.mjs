// Registro del panel (Seguridad): lo que se anotó con el número interno se lee con el número de pedido que se busca.
import test from "node:test";
import assert from "node:assert/strict";
import { auditText } from "../src/lib/auditText.ts";

test("los cierres de chat y las recargas nombran el pedido con su número", () => {
  assert.deepEqual(auditText({ action: "chat_state", detail: { orderId: 41, state: "closed", order_id: "1679538" } }), { kind: "chat", text: "Pedido #1679538: se cerró el chat" });
  assert.equal(auditText({ action: "chat_state", detail: { orderId: 41, state: "open", order_id: "1679538" } }).text, "Pedido #1679538: se reabrió el chat");
  for (const [action, text] of [["auto.target", "se corrigió el ID de una recarga"], ["auto.retry", "se reintentó una recarga automática"], ["auto.manual", "se marcó una recarga como hecha a mano"]]) {
    assert.equal(auditText({ action, detail: { order: 41, order_id: "1679538" } }).text, `Pedido #1679538: ${text}`);
  }
});
test("si el pedido ya no existe, el número interno se dice aparte y nunca como si fuera el del pedido", () => {
  assert.deepEqual(auditText({ action: "chat_state", detail: { orderId: 41, state: "closed" } }), { kind: "chat", text: "Se cerró el chat", note: "Número interno 41" });
  assert.deepEqual(auditText({ action: "auto.retry", detail: { order: 41 } }), { kind: "auto", text: "Se reintentó una recarga automática", note: "Número interno 41" });
});
