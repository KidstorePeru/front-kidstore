// Ventas por periodo (hora de Lima): cobrado, devuelto y neto, por moneda y método, y la hoja para Excel.
import { itemsText, limaDay, sheetDate } from "./format";
import { paymentName, statusOf } from "./status";
import type { Order } from "./types";

export type Period = "hoy" | "7d" | "mes" | "anterior" | "todo";
export const PERIODS: { id: Period; label: string }[] = [
  { id: "hoy", label: "Hoy" }, { id: "7d", label: "7 días" }, { id: "mes", label: "Este mes" }, { id: "anterior", label: "Mes pasado" }, { id: "todo", label: "Todo" },
];

/** Primer y último día (AAAA-MM-DD, incluidos) del periodo. */
export function periodDays(p: Period, now: number): { from: string; to: string } {
  const today = limaDay(now);
  if (p === "hoy") return { from: today, to: today };
  if (p === "7d") return { from: limaDay(now - 6 * 86_400_000), to: today };
  if (p === "mes") return { from: `${today.slice(0, 7)}-01`, to: today };
  if (p === "todo") return { from: "0000", to: "9999" };
  const last = limaDay(Date.parse(`${today.slice(0, 7)}-01T12:00:00Z`) - 86_400_000);
  return { from: `${last.slice(0, 7)}-01`, to: last };
}

/** El cliente nos pagó: pagado, entregado o ya devuelto. */
const wasPaid = (o: Order) => ["procesando", "entregado", "reembolsado"].includes(o.status);
/** Lo que se le devolvió (todo o una parte), aunque después el pedido haya vuelto a avanzar. */
const refundOf = (o: Order) => (o.status === "reembolsado" ? o.refundAmount ?? o.total : o.refundedAt && wasPaid(o) ? o.refundAmount ?? 0 : 0);
const refundDay = (o: Order) => limaDay(o.refundedAt ?? o.updatedAt ?? o.createdAt);

export interface SalesLine { method: string; orders: number; paid: number; refunded: number; net: number }
export interface CurrencySales { currency: string; orders: number; paid: number; refunded: number; net: number; lines: SalesLine[] }
export interface SheetRow { order: Order; paid: number; refunded: number }

/** Cada cobro cuenta el día del pedido y cada devolución el día en que se hizo: así cuadra con tu Yape o tu banco. */
export function salesOf(orders: Order[], p: Period, now: number): { currencies: CurrencySales[]; rows: SheetRow[]; top: { name: string; units: number }[]; autoCost: number; autoCount: number } {
  const { from, to } = periodDays(p, now);
  const inside = (day: string) => day >= from && day <= to;
  const byCurrency = new Map<string, Map<string, SalesLine>>();
  const units = new Map<string, number>();
  const rows: SheetRow[] = [];
  let autoCost = 0, autoCount = 0;
  for (const o of orders) {
    if (!wasPaid(o)) continue;
    const made = inside(limaDay(o.createdAt)), back = refundOf(o);
    const paid = made ? o.total : 0, refunded = back > 0 && inside(refundDay(o)) ? back : 0;
    if (made) {
      if (o.status !== "reembolsado") for (const it of o.items) units.set(it.name, (units.get(it.name) ?? 0) + it.quantity);
      for (const r of o.auto) if (r.status === "completed" && !r.simulated && r.charged != null) { autoCost += Number(r.charged); autoCount += 1; }
    }
    if (!paid && !refunded) continue;
    rows.push({ order: o, paid, refunded });
    const cur = o.currency || "PEN", lines = byCurrency.get(cur) ?? new Map<string, SalesLine>();
    byCurrency.set(cur, lines);
    const line = lines.get(o.paymentMethod) ?? { method: o.paymentMethod, orders: 0, paid: 0, refunded: 0, net: 0 };
    lines.set(o.paymentMethod, line);
    if (made) line.orders += 1;
    line.paid += paid; line.refunded += refunded; line.net += paid - refunded;
  }
  const currencies = [...byCurrency].map(([currency, lines]) => {
    const list = [...lines.values()].sort((a, b) => b.net - a.net);
    const sum = (k: "orders" | "paid" | "refunded" | "net") => list.reduce((n, l) => n + l[k], 0);
    return { currency, lines: list, orders: sum("orders"), paid: sum("paid"), refunded: sum("refunded"), net: sum("net") };
  }).sort((a, b) => (a.currency === "PEN" ? -1 : b.currency === "PEN" ? 1 : b.net - a.net));
  const top = [...units].map(([name, n]) => ({ name, units: n })).sort((a, b) => b.units - a.units);
  return { currencies, rows, top, autoCost, autoCount };
}

/** Un texto que empieza por = + - @ lo ejecutaría Excel como fórmula (y el nombre lo escribe el cliente): lleva ' delante. */
export const safeCell = (v: string) => {
  const s = /^[\s\u00a0]*[=+\-@]/.test(v) || /^[\t\r\n]/.test(v) ? `'${v}` : v;
  return /[";\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

/** Hoja con una fila por pedido. Separada por «;», como la espera Excel en español de Perú. */
export function salesCsv(rows: SheetRow[]): string {
  const head = ["Fecha (Lima)", "N.º de pedido", "Cliente", "Correo", "Teléfono", "Productos", "Método", "Moneda", "Cobrado", "Devuelto", "Neto", "Estado", "Fecha de la devolución"];
  const lines = [...rows].sort((a, b) => Date.parse(a.order.createdAt) - Date.parse(b.order.createdAt)).map(({ order: o, paid, refunded }) => [
    ...[sheetDate(o.createdAt), o.id, o.customerName, o.email, o.phone ?? "", itemsText(o),
      paymentName(o.paymentMethod), o.currency].map(safeCell),
    paid.toFixed(2), refunded.toFixed(2), (paid - refunded).toFixed(2), // números de verdad: se pueden sumar
    ...[statusOf(o.status).label, refunded ? sheetDate(o.refundedAt) : ""].map(safeCell),
  ].join(";"));
  return `\uFEFF${[head.map(safeCell).join(";"), ...lines].join("\r\n")}\r\n`; // la marca inicial hace que Excel lea bien las tildes
}

export function downloadCsv(name: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type: "text/csv;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url; a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
