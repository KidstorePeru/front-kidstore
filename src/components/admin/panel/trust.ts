// Señales para decidir con calma antes de entregar: lo que no cuadra del pedido (en corto) y lo que sabemos del cliente.
import type { Tone } from "@/lib/tones";
import type { OrderWarning } from "../priceCheck";
import { limaDay, money1 } from "./format";
import { isPaid } from "./waiting";
import type { Cliente, Order } from "./types";

export interface Signal { key: string; tone: Tone; text: string; tip: string }
export interface Known { bought: number; orders: number; times: number[]; account: string | null }

const SHORT: [RegExp, string, Tone?][] = [
  [/^proof/, "Captura repetida"], [/^fake/, "Imita un aviso"], [/^name/, "Mandó otro nombre"], [/^twice/, "Dos precios"], [/^(price|zero|total)/, "Precio a revisar"], [/^account/, "Dos cuentas distintas"],
  [/^link/, "Enlace sospechoso"], [/^hidden/, "Letras ocultas"], [/^odd/, "Dato raro"], [/^many/, "Muchas unidades"], [/^(unknown|retired|gift)/, "Producto a revisar"], [/^(method|currency)/, "Método a revisar"],
  [/^number/, "Número repetido", "warn"], [/^guest/, "Sin iniciar sesión", "warn"],
];
/** Los avisos del pedido en una etiqueta corta (para la lista); el texto completo sale al abrirlo. */
export function warningTags(list: OrderWarning[]): Signal[] {
  const out = new Map<string, Signal>();
  for (const w of list) {
    const [, text, t] = SHORT.find(([re]) => re.test(w.id)) ?? [null, "Revísalo", undefined];
    if (!out.has(text)) out.set(text, { key: w.id, tone: t ?? (w.tone === "danger" ? "danger" : "warn"), text, tip: w.text });
  }
  return [...out.values()];
}

/** Lo que ya sabemos de cada correo: cuántas compras pagó, cuándo pidió y desde cuándo tiene cuenta. */
export function knownCustomers(orders: Order[], clientes: Cliente[]): Map<string, Known> {
  const map = new Map<string, Known>();
  const of = (email: string) => { let k = map.get(email); if (!k) map.set(email, k = { bought: 0, orders: 0, times: [], account: null }); return k; };
  for (const c of clientes) if (c.registered) of(c.email).account = c.createdAt;
  for (const o of orders) {
    const k = of(o.email);
    k.orders += 1;
    if (isPaid(o)) k.bought += 1;
    k.times.push(Date.parse(o.createdAt));
  }
  return map;
}

const HIGH: Record<string, number> = { PEN: 100, USD: 27 }; // un monto alto para alguien que nunca compró
export function customerSignals(o: Order, known: Known | undefined): Signal[] {
  if (!known) return [];
  const out: Signal[] = [], open = ["verificar", "pendiente", "procesando"].includes(o.status);
  const before = known.bought - (isPaid(o) ? 1 : 0);
  if (before >= 3) return [{ key: "frequent", tone: "ok", text: `Cliente frecuente · ${before} compras`, tip: "Ya pagó varios pedidos con este correo" }];
  if (!open || before > 0) return out;
  const at = Date.parse(o.createdAt);
  if (o.total >= (HIGH[o.currency] ?? 100)) out.push({ key: "high", tone: "warn", text: "Primera compra y monto alto", tip: `Nunca compró antes y son ${money1(o.total, o.currency)}: revisa el pago con calma` });
  else out.push({ key: "first", tone: "gray", text: "Primera compra", tip: "Este correo todavía no tiene otras compras pagadas" });
  const near = known.times.filter((t) => Math.abs(t - at) <= 10 * 60_000).length;
  if (near >= 3) out.push({ key: "burst", tone: "warn", text: `${near} pedidos en 10 minutos`, tip: "Varios pedidos seguidos del mismo correo: puede ser el mismo pago" });
  if (known.account && limaDay(known.account) === limaDay(at)) out.push({ key: "new", tone: "gray", text: "Cuenta creada ese día", tip: "Abrió su cuenta el mismo día del pedido" });
  return out;
}
