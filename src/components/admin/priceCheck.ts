// Revisión de un pedido antes de dar por bueno el pago (dic 2026). Los pedidos se crean por una API pública: el nombre, el
// precio, la imagen y el código de cada producto los manda el navegador del cliente y podrían venir alterados. Aquí se
// comparan con el catálogo (mismas reglas del carrito: lib/cartRefresh.ts → currentOf), con la tienda de Fortnite del día
// y entre sí. Ojo: un precio del catálogo puede haber cambiado de verdad desde el pedido.
import { autoConfirmNote, type AutoTarget } from "@/lib/autoOrders";
import { USD_FALLBACK } from "@/lib/rates";
import { clubXboxOption, giftVbucks, isShopGift, movedSlug, realItem, type RealItem, type ShopIndex } from "./chat/catalog";
import { accountClashes, hasReversedText, isKnownMethod, paymentLabel } from "./orderFields";
import type { CartItem } from "@/context/CartContext";
import { currentOf } from "@/lib/cartRefresh";

export interface PriceCheckItem { slug: string; name: string; price: number; quantity: number }
export interface OrderPriceCheck {
  /** Precio de hoy en el catálogo de cada producto si NO coincide con el del pedido (null = coincide o no se puede revisar). */
  catalog: (number | null)[];
  /** Cuántos productos tienen un precio distinto al catálogo. */
  flagged: number;
  /** El total no es la suma de los productos (en dólares: es bastante menor que lo que cobra la web por ese método). */
  totalMismatch: boolean;
}

const TOLERANCE = 0.05;
/** Quien abre la ventana de pago conserva ese precio aunque la oferta termine mientras paga: se acepta también el
 *  precio de media hora antes del pedido. */
const PAYING_MS = 30 * 60_000;

/** Precio unitario de hoy en el catálogo (en soles); null si ya no está o no se puede saber. */
export function catalogPrice(it: PriceCheckItem, at: number): number | null {
  if (!it.slug || isShopGift(it.slug)) return null;
  // Club vía Xbox: el precio depende de los meses, que en el pedido solo van en el nombre ("… · Vía Xbox · 3 Meses").
  if (it.slug === "club-xbox") return clubXboxOption(it, at)?.price ?? null;
  const base: CartItem = {
    slug: it.slug, name: it.name, img: "", price: it.price, priceOld: it.price,
    region: "", format: "", quantity: it.quantity, tabLabel: "",
  };
  return currentOf(base, false, at)?.price ?? null;
}

/** Robux comprados con solo el usuario que el equipo pasó a «Vía Cuenta»: conservan el precio que el cliente pagó. */
function movedPrice(it: PriceCheckItem, at: number): number | null {
  const slug = movedSlug(it.slug);
  return slug ? catalogPrice({ ...it, slug }, at) : null;
}

/** Precio que debería tener (null = está bien o no se puede saber). */
function wrongPrice(it: PriceCheckItem, at: number, paid: boolean): number | null {
  const p = catalogPrice(it, at);
  const ok = (q: number | null) => q != null && Math.abs(q - it.price) <= TOLERANCE;
  if (p == null || ok(p) || ok(catalogPrice(it, at - PAYING_MS))) return null;
  return paid && ok(movedPrice(it, at)) ? null : p;
}

const sumOf = (items: { price?: number; quantity: number }[]) => items.reduce((a, i) => a + (i.price || 0) * (i.quantity || 0), 0);
const timeOf = (iso: string) => { const t = Date.parse(iso); return Number.isNaN(t) ? Date.now() : t; };

/** Compara los precios de un pedido con el catálogo. `createdAt` = fecha del pedido (para los productos
 *  con fecha de fin: si se vendían ese día, se revisan con su precio de catálogo). `paid` = pago ya confirmado: solo
 *  entonces pudo pasar a «Vía Cuenta» (antes, ese precio más bajo sí sería raro). */
export function checkOrderPrices(items: PriceCheckItem[], total: number, currency: string, createdAt: string, method = "", paid = false, usdRate?: number): OrderPriceCheck {
  const at = timeOf(createdAt);
  const catalog = items.map((it) => wrongPrice(it, at, paid));
  return { catalog, flagged: catalog.filter((p) => p != null).length, totalMismatch: totalOff({ items, total, currency, paymentMethod: method }, usdRate) };
}

/** Lo que cobra la web en dólares por esa suma en soles (mismas cuentas que calcBreakdown en CheckoutPageClient). */
export function usdTotal(sum: number, method: string, rate = USD_FALLBACK): number {
  const usd = sum * rate, m = method.toLowerCase();
  return m === "paypal" ? usd * (1 + 0.26 * rate) * 1.054 + 0.30 : m === "binance" ? usd * 1.03 : usd;
}

/** ¿Falta dinero en el total? En dólares, con el tipo de cambio de la web se admite un 3 % (se mueve entre que paga y
 *  se revisa); sin él, un 10 %. */
function totalOff(o: { items: { price?: number; quantity: number }[]; total: number; currency: string; paymentMethod: string }, usdRate?: number): boolean {
  const sum = sumOf(o.items);
  return (o.currency || "PEN").toUpperCase() === "PEN"
    ? Math.abs((o.total || 0) - sum) > TOLERANCE
    : (o.total || 0) < usdTotal(sum, o.paymentMethod, usdRate) * (usdRate ? 0.97 : 0.9);
}

// ══════════════════════════════════════════════════════════════
// Avisos del pedido
// ══════════════════════════════════════════════════════════════
interface PayableOrder {
  items: { itemId?: number; slug?: string; name: string; price?: number; quantity: number; details?: Record<string, string> | null }[];
  total: number; currency: string; createdAt: string; paymentMethod: string; autoReady?: number; autoTargets?: AutoTarget[];
  deliveredAt?: string | null; refundedAt?: string | null;
  status?: string; updatedAt?: string; formData?: Record<string, string>;
  /** Contrato C6: la misma captura en otros pedidos · otro pedido con el mismo número · compró sin entrar a su cuenta. */
  proofSeenIn?: { id: string | number; orderId: string | number }[];
  sameNumber?: boolean; guest?: boolean;
}

export interface OrderWarning {
  id: string;
  /** danger: algo no cuadra, no confirmar sin mirarlo · warn: no se pudo comprobar o conviene mirarlo · info: para saberlo. */
  tone: "danger" | "warn" | "info";
  text: string;
  /** Producto al que se refiere (posición en `items`). */
  item?: number;
  /** Otros pedidos que hay que mirar. */
  orders?: { id: string; orderId: string }[];
}
export interface WarnContext {
  now?: number;
  /** Soles → dólares según /api/rates. */
  usdRate?: number;
  /** Tienda de Fortnite de hoy (chat/shop.ts). undefined = no se pidió · null = no se pudo abrir. */
  shop?: ShopIndex | null;
  /** También en pedidos viejos (justo antes de confirmar un pago). */
  always?: boolean;
}

const UNPAID = ["verificar", "pendiente", "rechazado"];
const isUnpaid = (o: { status?: string }) => !o.status || UNPAID.includes(o.status);
const RECENT_PAID_MS = 48 * 3600_000, RECENT_REJECTED_MS = 7 * 86_400_000;

/** ¿Vale la pena avisar en este pedido? Solo sin confirmar o recién pagado: en los viejos, un precio o un nombre que ya
 *  cambió en la web daría un aviso falso. */
export function worthChecking(o: { status?: string; createdAt: string; updatedAt?: string }, now = Date.now()): boolean {
  const age = now - Math.max(timeOf(o.createdAt), o.updatedAt ? timeOf(o.updatedAt) : 0);
  if (o.status === "procesando") return age < RECENT_PAID_MS;
  if (o.status === "rechazado") return age < RECENT_REJECTED_MS;
  return isUnpaid(o);
}

const S = (n: number) => `S/ ${n.toFixed(2)}`;
const SOLES = ["yape", "plin", "transferencia"], DOLLARS = ["paypal", "binance"];

/** Cada producto del pedido como es de verdad (nombre, imagen y precio según su código). */
export function realItems(o: Pick<PayableOrder, "items" | "createdAt" | "status">, shop?: ShopIndex | null): RealItem[] {
  return o.items.map((i) => realItem(i, { at: timeOf(o.createdAt), paid: !isUnpaid(o), shop }));
}

/** En dólares: lo que debería haber pagado, con el tipo de cambio de la web (null si pagó en soles). */
export const expectedUsd = (o: Pick<PayableOrder, "items" | "currency" | "paymentMethod">, usdRate?: number): number | null =>
  (o.currency || "PEN").toUpperCase() === "USD" ? usdTotal(sumOf(o.items), o.paymentMethod, usdRate) : null;

/** Un regalo que ya no está en la tienda de hoy no se puede comparar, pero su precio puede delatarlo solo: el nombre dice
 *  otra cantidad de pavos, o lo pagado no equivale a un precio de la tienda (siempre de 50 en 50 pavos). */
function oddGift(name: string, price: number): string | null {
  const vb = giftVbucks(price), said = /(\d{1,3}(?:[.,\s]\d{3})+|\d+)\s*(?:pavos|v-?bucks)/i.exec(name);
  const paid = `va a ${S(price)}, que son ${vb.toLocaleString("de-DE")} pavos`;
  if (said && Number(said[1].replace(/\D/g, "")) !== vb) return `«${name}» ${paid}: no es lo que dice su nombre.`;
  return vb % 50 ? `«${name}» ${paid}: la tienda de Fortnite no tiene precios así.` : null;
}

/**
 * Lo que no cuadra en un pedido, de más a menos grave. Sin contexto (`ctx`) revisa todo menos la tienda de Fortnite del
 * día, así que también sirve para las listas.
 */
export function orderWarnings(o: PayableOrder, ctx: WarnContext = {}): OrderWarning[] {
  if (!ctx.always && !worthChecking(o, ctx.now)) return [];
  const at = timeOf(o.createdAt), paid = !isUnpaid(o), out: OrderWarning[] = [];
  const real = realItems(o, ctx.shop);

  if (o.proofSeenIn?.length) {
    const orders = o.proofSeenIn.map((p) => ({ id: String(p.id), orderId: String(p.orderId) }));
    out.push({ id: "proof", tone: "danger", orders,
      text: `Esta captura ya se usó en ${orders.length === 1 ? "otro pedido" : `otros ${orders.length} pedidos`}: ${orders.map((x) => `#${x.orderId}`).join(", ")}.` });
  }

  o.items.forEach((i, n) => {
    const r = real[n], price = i.price ?? 0, line = { slug: i.slug ?? "", name: i.name, price, quantity: i.quantity };
    if (r.received) out.push({ id: `name-${n}`, tone: "danger", item: n, text: `El cliente mandó otro nombre: «${r.received}». El código es de «${r.name}».` });
    if (!(price > 0)) {
      out.push({ id: `zero-${n}`, tone: "danger", item: n, text: `«${r.name}» va a precio 0${r.price ? ` y debería ser ${S(r.price)}` : ""}.` });
    } else if (r.kind === "gift") {
      if (r.price != null) {
        if (Math.abs(r.price - price) > TOLERANCE) out.push({ id: `price-${n}`, tone: "danger", item: n, text: `«${r.name}» va a ${S(price)} y debería ser ${S(r.price)} (${r.vbucks!.toLocaleString("de-DE")} pavos).` });
      } else if (oddGift(r.name, price)) {
        out.push({ id: `price-${n}`, tone: "danger", item: n, text: oddGift(r.name, price)! });
      } else if (ctx.shop !== undefined) {
        out.push({ id: `gift-${n}`, tone: "warn", item: n, text: ctx.shop
          ? `«${r.name}» no está en la tienda de Fortnite de hoy (cambia a las 7 p. m.): comprueba qué es y cuántos pavos cuesta.`
          : `No pudimos abrir la tienda de Fortnite para comprobar «${r.name}»: mira tú cuántos pavos cuesta.` });
      }
    } else {
      const p = wrongPrice(line, at, paid);
      if (p != null) out.push({ id: `price-${n}`, tone: "danger", item: n, text: `«${r.name}» va a ${S(price)} y debería ser ${S(p)}.` });
    }
    if (r.kind === "unknown") {
      out.push({ id: `unknown-${n}`, tone: "warn", item: n, text: `«${r.name}» no está en el catálogo${i.slug ? ` (código ${i.slug.slice(0, 60)})` : " y llegó sin código"}: revisa qué es y cuánto cuesta antes de entregar.` });
    } else if (r.kind === "retired") {
      out.push({ id: `retired-${n}`, tone: "warn", item: n, text: `«${r.name}» ya no se vende en la web: confirma si todavía lo puedes entregar.` });
    }
  });

  if (totalOff(o, ctx.usdRate)) {
    const usd = expectedUsd(o, ctx.usdRate);
    out.push({ id: "total", tone: "danger", text: usd != null
      ? `El total es $ ${o.total.toFixed(2)} y debería ser ≈ $ ${usd.toFixed(2)}.`
      : `El total es ${S(o.total)} y los productos suman ${S(sumOf(o.items))}.` });
  }

  for (const c of accountClashes(o)) {
    out.push({ id: `account-${c.key}`, tone: "danger", text: `El pedido trae dos datos distintos en «${c.label}»: ${c.items.join(" y ")} (en el producto) y ${c.general} (en los datos generales). Pregúntale cuál es.` });
  }
  if ([...Object.entries(o.formData ?? {}).filter(([k]) => k !== "phone").map(([, v]) => v), ...o.items.flatMap((i) => [i.name, ...Object.values(i.details ?? {})])].some(hasReversedText)) {
    out.push({ id: "hidden", tone: "danger", text: "Un dato del pedido traía letras invisibles que cambian cómo se lee. Aquí ya se muestra limpio: confírmalo con el cliente." });
  }

  const method = o.paymentMethod.toLowerCase(), usd = (o.currency || "PEN").toUpperCase() === "USD";
  if (o.paymentMethod && !isKnownMethod(o.paymentMethod)) {
    out.push({ id: "method", tone: "warn", text: `${paymentLabel(o.paymentMethod)}: la web no lo ofrece. Mira en la captura cómo pagó de verdad.` });
  } else if ((usd && SOLES.includes(method)) || (!usd && DOLLARS.includes(method))) {
    out.push({ id: "currency", tone: "warn", text: usd
      ? `Dice que pagó en dólares por ${paymentLabel(o.paymentMethod)}, que solo recibe soles: fíjate en la moneda de la captura.`
      : `Dice que pagó en soles por ${paymentLabel(o.paymentMethod)}, que solo recibe dólares: fíjate en la moneda de la captura.` });
  }
  if (o.sameNumber) out.push({ id: "number", tone: "info", text: "Hay otro pedido con este mismo número: guíate también por el nombre y el correo." });
  if (o.guest) out.push({ id: "guest", tone: "info", text: "Compró sin iniciar sesión con un correo que sí tiene cuenta en la web." });

  const rank = { danger: 0, warn: 1, info: 2 };
  return out.sort((a, b) => rank[a.tone] - rank[b.tone]);
}

/** ¿Tiene algo rojo? */
export const hasDanger = (list: OrderWarning[]) => list.some((w) => w.tone === "danger");

/** Lo que no cuadra en un pedido, en una frase (null = todo bien). */
export function priceWarning(o: PayableOrder, ctx: WarnContext = {}): string | null {
  const list = orderWarnings(o, { ...ctx, always: true }).filter((w) => w.tone !== "info");
  return list.length ? list.map((w) => w.text).join(" ") : null;
}

/** Pregunta antes de confirmar un pago con un solo toque: solo si algo no cuadra o si se va a comprar una recarga
 *  (no se puede deshacer). null = no hace falta preguntar. */
export function confirmPaymentQuestion(o: PayableOrder, money: string): string | null {
  const list = orderWarnings(o, { always: true }).filter((w) => w.tone !== "info"), auto = autoConfirmNote(o);
  if (!list.length && !auto) return null;
  return [
    `¿Confirmar el pago? Hazlo solo si ya viste ${money} en tu cuenta.`,
    list.length > 0 && `⚠ Revisa antes:\n${list.map((w) => `• ${w.text}`).join("\n")}`,
    auto,
  ].filter(Boolean).join("\n\n");
}
