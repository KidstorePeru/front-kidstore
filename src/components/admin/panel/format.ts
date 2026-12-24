// Dinero, fechas (siempre en hora de Lima) y búsqueda del panel.
import { normalizeText } from "@/lib/search";
import { itemName } from "../chat/catalog";
import { waPhone } from "../orderFields";
import type { Order } from "./types";

export function currencySymbol(c?: string): string {
  const s = (c || "PEN").toUpperCase();
  return s === "PEN" ? "S/" : s === "EUR" ? "€" : s === "USD" ? "$" : s;
}
const grouped = (n: number) => n.toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
export const money1 = (amount: number, currency?: string) =>
  `${amount < 0 ? "−" : ""}${currencySymbol(currency)} ${grouped(Math.abs(amount || 0))}`;

/** Dinero por moneda: los pedidos vienen en PEN y USD (EUR solo en los antiguos) y no se pueden sumar entre sí. */
export type Money = Record<string, number>;
export function sumMoney(orders: Order[]): Money {
  return orders.reduce((acc, o) => {
    const c = (o.currency || "PEN").toUpperCase();
    acc[c] = (acc[c] || 0) + (o.total || 0);
    return acc;
  }, {} as Money);
}
export function fmtMoney(m: Money): string {
  const parts = Object.entries(m).filter(([, v]) => Math.abs(v) > 0.005).sort((a, b) => b[1] - a[1]).map(([c, v]) => money1(v, c));
  return parts.length ? parts.join(" · ") : "S/ 0.00";
}

const LIMA_MS = 5 * 3_600_000; // UTC-5 todo el año
const pad = (n: number) => String(n).padStart(2, "0");
const lima = (d: string | number) => { const t = typeof d === "number" ? d : Date.parse(d); return Number.isNaN(t) ? null : new Date(t - LIMA_MS); };

/** Día (AAAA-MM-DD) en hora de Lima: "hoy" no depende de la zona del navegador ni de UTC. */
export const limaDay = (d: string | number) => lima(d)?.toISOString().slice(0, 10) ?? "";
/** «24/12/26, 08:01» en hora de Lima. */
export function formatDate(iso: string): string {
  const d = lima(iso);
  return d ? `${pad(d.getUTCDate())}/${pad(d.getUTCMonth() + 1)}/${pad(d.getUTCFullYear() % 100)}, ${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}` : iso;
}
/** «2026-12-24 08:01» en hora de Lima (para la hoja de cálculo). */
export const sheetDate = (iso?: string | null) => (iso ? lima(iso)?.toISOString().slice(0, 16).replace("T", " ") ?? "" : "");

export function relativeTime(iso: string, now = Date.now()): string {
  const t = Date.parse(iso);
  if (Number.isNaN(t)) return "";
  const s = Math.floor((now - t) / 1000);
  if (s < 45) return "ahora mismo";
  if (s < 3600) return `hace ${Math.max(1, Math.floor(s / 60))} min`;
  if (s < 86400) return `hace ${Math.floor(s / 3600)} h`;
  if (s < 604800) return `hace ${Math.floor(s / 86400)} d`;
  return formatDate(iso).split(",")[0];
}

export function waLink(phone: string | undefined, message: string): string | null {
  const p = waPhone(phone);
  return p ? `https://wa.me/${p}?text=${encodeURIComponent(message)}` : null;
}

// ── Búsqueda: sin tildes, «#8001» y teléfonos con cualquier formato ──
const digitsOf = (s: string) => s.replace(/\D/g, "");
/** El teléfono coincide aunque cambien los espacios, los guiones o el +51. */
function phoneMatches(phone: string | undefined, digits: string): boolean {
  if (!phone || digits.length < 4) return false;
  const p = digitsOf(phone);
  return p.includes(digits) || (digits.length >= 11 && digits.startsWith("51") && p.includes(digits.slice(2)));
}
const looksLikePhone = (q: string) => /^[\d\s+().-]+$/.test(q);

/** ¿Alguno de estos textos lleva todas las palabras buscadas (o el teléfono)? */
export function textMatches(query: string, haystack: string, phone?: string): boolean {
  const q = normalizeText(query);
  if (!q) return true;
  if (q.startsWith("#") && digitsOf(q)) return haystack.split("\n")[0].startsWith(digitsOf(q)); // «#8001»: solo el número de pedido
  if (looksLikePhone(q) && phoneMatches(phone, digitsOf(q))) return true;
  return q.split(/\s+/).every((w) => haystack.includes(w));
}

const hayOf = new WeakMap<Order, string>(); // cada pedido se prepara una sola vez por carga
/** Todo lo que se puede buscar de un pedido: número, cliente, productos y sus datos del juego (Epic ID, UID…). */
export function orderHaystack(o: Order): string {
  let h = hayOf.get(o);
  if (h === undefined) {
    h = [o.id, normalizeText([o.customerName, o.email, o.phone ?? "", ...o.items.flatMap((i) => [i.name, ...Object.values(i.details ?? {}).map(String)]),
      ...Object.values(o.formData || {}).map(String)].join(" "))].join("\n");
    hayOf.set(o, h);
  }
  return h;
}
export const orderMatches = (o: Order, query: string) => textMatches(query, orderHaystack(o), o.phone);

const textOf = new WeakMap<Order, string>();
/** «800 V-Bucks ×2, Pase de Batalla», con el nombre del catálogo (el del pedido lo manda el navegador del cliente). */
export function itemsText(o: Order): string {
  let t = textOf.get(o);
  if (t === undefined) {
    const paid = !["verificar", "pendiente", "rechazado"].includes(o.status);
    textOf.set(o, t = o.items.map((i) => `${itemName(i, o.createdAt, paid)}${i.quantity > 1 ? ` ×${i.quantity}` : ""}`).join(", "));
  }
  return t;
}
