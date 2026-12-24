// Pedidos de prueba como llegan al panel. Los legítimos los arma el código de la web (saveOrder) con un servidor falso, así
// que si cambia cómo compra el cliente, las pruebas del panel se enteran.
import { register } from "node:module";

const SRC = new URL("../src/", import.meta.url).href;
register(
  "data:text/javascript," +
    encodeURIComponent(`export async function resolve(s, c, next) {
      if (s.startsWith("@/")) s = ${JSON.stringify(SRC)} + s.slice(2);
      if ((s.startsWith(".") || s.startsWith("file:")) && !/\\.[a-z]{2,4}$/i.test(s)) { try { return await next(s + ".ts", c); } catch {} }
      return next(s, c);
    }
    export const load = (url, c, next) => (/\\.(jpe?g|png|webp)$/i.test(url) ? { format: "module", source: 'export default { src: "" }', shortCircuit: true } : next(url, c));`),
);
process.env.NEXT_PUBLIC_API_URL ??= "http://servidor.falso";
process.env.NEXT_PUBLIC_API_KEY ??= "x";

export const load = (path) => import(SRC + path);
const { saveOrder } = await load("components/checkout/saveOrder.ts");
const { calcBreakdown } = await load("components/checkout/payment.ts");

export const CONTACT = { name: "María Ñahui Quispe", email: "maria.nahui@example.com", phone: "+51 999 888 777" };
let number = 4_000_000;

/** Lo que recibe el panel de un cuerpo de POST /orders (admin.controller.js → panel/api.ts). */
export function asPanel(body, extra = {}) {
  const o = body.order;
  return {
    dbId: String(o.orderId), id: String(o.orderId), customerName: o.formData?.name ?? "", email: body.email, phone: o.formData?.phone,
    status: "verificar", createdAt: new Date().toISOString(), total: o.total, currency: o.currency, paymentMethod: o.paymentMethod,
    formData: o.formData ?? {}, items: o.items.map((i, n) => ({ itemId: n + 1, slug: i.id, name: i.name, price: i.price, quantity: i.quantity, img: i.image, details: i.details ?? null })),
    hasProof: true, chatUnread: 0, ...extra,
  };
}

/** Compra `items` (líneas del carrito) en la web y devuelve el pedido tal como lo ve el panel. */
export async function buy(items, { method = "yape", lang = "ES", rate = 0.2867, contact = CONTACT, ...extra } = {}) {
  const sum = items.reduce((a, i) => a + i.price * i.quantity, 0), real = globalThis.fetch;
  const total = Math.round(calcBreakdown(sum, method, { USD: rate }).total * 100) / 100; // como CheckoutPageClient
  let sent = null;
  globalThis.fetch = async (_url, init) => { sent = JSON.parse(init.body); return new Response(JSON.stringify({ success: true, token: "t" }), { status: 201 }); };
  try {
    const r = await saveOrder({ method, contact, items, total, number: String(++number), key: "k".repeat(36), at: Date.now() }, { data: "x", bytes: 1, preview: "" }, lang);
    if (!r.ok || !sent) throw new Error("la web no mandó el pedido");
  } finally { globalThis.fetch = real; }
  return asPanel(sent, extra);
}
