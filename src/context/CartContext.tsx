"use client";

import {
  createContext, useContext, useState, useCallback, useMemo,
  useEffect, useReducer, ReactNode,
} from "react";
import { usePreferences } from "@/context/PreferencesContext";
import { onClockChange, realNow, syncClock } from "@/lib/clock";
import { cleanCart, refreshCartFull, type RemovedLine } from "@/lib/cartRefresh";
import { useFortniteClock } from "@/hooks/useFortniteClock";

// ── Types ──────────────────────────────────────────────────────
export interface CartItem {
  slug:        string;
  name:        string;
  img:         string;
  price:       number;
  priceOld:    number;
  region:      string;
  format:      string;
  quantity:    number;
  tabLabel:    string;
  /** Solo en carritos guardados durante el Black Friday 2026: fin de esa oferta. */
  promoEnd?:   number;
  /** Regalos de la tienda diaria de Fortnite: cuándo sale de la tienda (ms). Pasada esa hora ya no
   *  se puede regalar y sale del carrito. */
  expiresAt?:  number;
  // Datos del formulario del cliente (guardados al añadir al carrito)
  orderData?:  OrderData;
}

export interface OrderData {
  user?:       string;   // usuario / correo / teléfono (dato de contacto, NO contraseña)
  gameName?:   string;   // nombre en el juego / Epic ID
  platform?:   string;   // medio de acceso (epic, xbox, etc.)
  months?:     number;   // meses (solo club-xbox)
  uid?:        string;   // UID / ID de jugador (recargas sin acceso a la cuenta)
  server?:     string;   // servidor de la cuenta (América, Europa…)
  link?:       string;   // enlace de invitación del servidor de Discord (mejoras)
}
// NOTA DE SEGURIDAD: nunca se recogen contraseñas de cuentas de juego en la web.
// El acceso a la cuenta se envía después de pagar, desde el chat del pedido con el botón seguro.

interface CartContextType {
  items:       CartItem[];
  totalItems:  number;
  totalPrice:  number;
  addItem: (item: Omit<CartItem, "quantity">, opts?: { bump?: boolean }) => void;
  /** `key` = lineKey(item) (un mismo producto puede ir en varias líneas, p. ej. para dos UID). */
  removeItem:  (key: string) => void;
  updateQty:   (key: string, qty: number) => void;
  clearCart:   () => void;
  /** «Deshacer»: vuelve a poner el carrito como estaba. */
  restoreCart: (items: CartItem[]) => void;
  /** Lo que salió del carrito porque ya no se vende: se avisa hasta que el cliente lo cierra. */
  removed:     RemovedLine[];
  dismissRemoved: () => void;
  /** Ya se leyó el carrito guardado en el navegador (antes de eso parece vacío). */
  ready:       boolean;
  /** Al abrir la ventana de pago: el carrito que vio el cliente no cambia hasta cerrarla (null = soltarlo). */
  holdCart:    (items: CartItem[] | null) => void;
  isInCart:    (slug: string) => boolean;
}

// ── Helpers ────────────────────────────────────────────────────
const CART_KEY = "kidstore_cart";
const REMOVED_KEY = "kidstore_cart_removed";

/** Identidad de una línea del carrito: el producto + los datos para los que se compró (UID, Epic ID,
 *  meses…). El mismo paquete para dos cuentas distintas son dos líneas (antes se juntaban y se perdía
 *  un dato). Los regalos de la tienda siguen siendo una línea por objeto. */
export function lineKey(item: Pick<CartItem, "slug" | "orderData" | "tabLabel">): string {
  if (item.tabLabel === "Tienda") return item.slug;
  const od = item.orderData ?? {};
  const sig = (["user", "gameName", "platform", "months", "uid", "server", "link"] as const)
    .map(k => String(od[k] ?? "").trim()).join("|");
  return sig.replace(/\|/g, "") ? `${item.slug}#${sig}` : item.slug;
}

// Los objetos de la tienda diaria de Fortnite (tabLabel "Tienda") se regalan de uno en uno:
// una sola unidad por objeto. Para volver a comprarlo hay que cerrar antes ese pedido.
// Pase Booyah y tarjetas de Free Fire: uno por cuenta (repetidos en la misma, el segundo se pierde). Para otra cuenta se
// agrega al carrito con su ID: es otra línea («Comprar ahora», en cambio, corrige el ID de la que ya está).
const ONE_PER_ACCOUNT = /^ff-(pase-booyah|tarjeta-(semanal|mensual))$/;
export function maxQuantity(item: Pick<CartItem, "tabLabel" | "slug">): number {
  return item.tabLabel === "Tienda" || ONE_PER_ACCOUNT.test(item.slug) ? 1 : Infinity;
}

// Carritos guardados durante el Black Friday 2026 (en el navegador del cliente): al abrirlos,
// el precio de oferta vencido vuelve al normal, que durante la oferta era el tachado.
function expirePromos(items: CartItem[], now = realNow()): CartItem[] {
  const expired = (i: CartItem) => i.promoEnd != null && now >= i.promoEnd;
  if (!items.some(expired)) return items;
  return items.map(i => expired(i) ? { ...i, price: i.priceOld, promoEnd: undefined } : i);
}

interface CartState { lines: CartItem[]; removed: RemovedLine[] }
const EMPTY: CartState = { lines: [], removed: [] };

function readJson(key: string): unknown {
  try { return JSON.parse(localStorage.getItem(key) ?? "null"); } catch { return null; }
}

function loadCart(): CartState {
  if (typeof window === "undefined") return EMPTY;
  const byKey = new Map<string, CartItem>();
  for (const i of cleanCart(readJson(CART_KEY))) {
    const key = lineKey(i), twin = byKey.get(key);
    // Carritos guardados antes del límite: se recortan al máximo permitido.
    byKey.set(key, { ...i, quantity: Math.min(i.quantity + (twin?.quantity ?? 0), maxQuantity(i)) });
  }
  const removed = readJson(REMOVED_KEY);
  return {
    lines: expirePromos([...byKey.values()]),
    removed: Array.isArray(removed)
      ? removed.filter((r): r is RemovedLine => typeof r?.slug === "string" && typeof r?.name === "string").slice(0, 20) : [],
  };
}

function saveJson(key: string, value: unknown[]) {
  try {
    if (value.length || key === CART_KEY) localStorage.setItem(key, JSON.stringify(value));
    else localStorage.removeItem(key);
  } catch { /* silent */ }
}

const mergeRemoved = (a: RemovedLine[], b: RemovedLine[]) =>
  b.length ? [...a, ...b.filter(x => !a.some(y => y.slug === x.slug))] : a;

// ── Context ────────────────────────────────────────────────────
const CartContext = createContext<CartContextType | null>(null);

export function CartProvider({ children }: { children: ReactNode }) {
  const { lang } = usePreferences();
  const EN = lang === "EN";
  // `stored`: lo guardado en el navegador. `items`: lo que se muestra y se cobra, siempre con el precio y
  // el nombre vigentes del catálogo (lo que ya no se vende no aparece: pasa a `removed`). Ver lib/cartRefresh.
  const [stored, setStored] = useState<CartState>(EMPTY);
  // Se recalcula también cuando empieza o termina una oferta (`clock`).
  const clock = useFortniteClock();
  // Los regalos de la tienda vencen a una hora exacta: con uno en el carrito se pregunta la hora de verdad (hay celulares
  // con el reloj cambiado) y, si la del aparato no era, se vuelve a calcular.
  const [hour, hourChanged] = useReducer((n: number) => n + 1, 0);
  useEffect(() => onClockChange(hourChanged), []);
  const timed = stored.lines.some(i => i.expiresAt != null);
  useEffect(() => { if (timed) void syncClock(); }, [timed]);
  const live = useMemo(() => { void clock; void hour; return refreshCartFull(stored.lines, EN); }, [stored, EN, clock, hour]);
  // Con la ventana de pago abierta se queda como estaba al abrirla (`held`), aunque termine una oferta aquí o en otra
  // pestaña: a quien ya está pagando no le cambia el total. Si el carrito se vacía (ya se compró), manda lo vacío; pero si
  // quedó vacío porque lo que paga dejó de venderse (está en `removed`), sigue: quizá ya puso el dinero.
  const [held, holdCart] = useState<CartItem[] | null>(null);
  const items = held && (stored.lines.length > 0 || stored.removed.length > 0) ? held : live.items;
  const removed = useMemo(
    () => mergeRemoved(stored.removed, live.removed).filter(r => !live.items.some(i => i.slug === r.slug)), // si lo volvió a agregar, ya no se avisa
    [stored, live]);
  const [ready, setReady] = useState(false);

  // Cargar desde localStorage al montar (solo existe en el cliente; leerlo en el primer render
  // provocaría un desajuste de hidratación con el HTML del servidor).
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- carga inicial desde localStorage
    setStored(loadCart());
    setReady(true);
  }, []);

  // Guardar en localStorage cada vez que cambia (ya actualizado). Se guarda el carrito vigente, no el que se está pagando:
  // si no, esta pestaña borraría lo que el cliente agrega desde otra. Y siempre en español: con dos pestañas en idiomas
  // distintos, cada una guardaba sus nombres encima de los de la otra sin parar.
  const toSave = useMemo(() => (EN ? refreshCartFull(live.items, false).items : live.items), [live, EN]);
  useEffect(() => {
    if (!ready) return;
    saveJson(CART_KEY, toSave);
    saveJson(REMOVED_KEY, removed);
  }, [toSave, removed, ready]);

  // Otra pestaña cambió el carrito (p. ej. terminó la compra y lo vació): esta lo toma, para no
  // volver a guardar el carrito viejo encima ni repetir un pedido.
  useEffect(() => {
    const onStorage = (e: StorageEvent) => { if (e.key === CART_KEY) setStored(loadCart()); };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  // Todo cambio parte del carrito vigente: lo que ya no se vende sale de la lista y queda anotado para avisarlo.
  const change = useCallback((edit: (lines: CartItem[]) => CartItem[]) => {
    setStored(prev => {
      const now = refreshCartFull(prev.lines, EN);
      return { lines: edit(now.items), removed: mergeRemoved(prev.removed, now.removed) };
    });
  }, [EN]);

  // bump = false ("Comprar ahora" con el producto ya en el carrito): no suma otra unidad, pero sí
  // guarda los datos nuevos (UID, servidor…) por si el cliente los corrigió.
  const addItem = useCallback((newItem: Omit<CartItem, "quantity">, opts?: { bump?: boolean }) => {
    const bump = opts?.bump !== false;
    change(prev => {
      const key = lineKey(newItem);
      // "Añadir": suma a la línea con los MISMOS datos; con otros datos es otra línea.
      // "Comprar ahora" (sin sumar): si el producto ya está, corrige sus datos en esa línea.
      const existing = prev.find(i => lineKey(i) === key) ?? (!bump ? prev.find(i => i.slug === newItem.slug) : undefined);
      if (existing) {
        if (bump && existing.quantity >= maxQuantity(existing)) return prev;
        return prev.map(i =>
          i === existing
            ? { ...i, quantity: bump ? i.quantity + 1 : i.quantity, orderData: newItem.orderData ?? i.orderData,
                // Precio vigente al volver a añadirlo.
                price: newItem.price, priceOld: newItem.priceOld, promoEnd: undefined,
                expiresAt: newItem.expiresAt ?? i.expiresAt }
            : i
        );
      }
      return [...prev, { ...newItem, quantity: 1 }];
    });
  }, [change]);

  const removeItem = useCallback((key: string) => {
    change(prev => prev.filter(i => lineKey(i) !== key));
  }, [change]);

  const updateQty = useCallback((key: string, qty: number) => {
    change(prev => qty <= 0
      ? prev.filter(i => lineKey(i) !== key)
      : prev.map(i => lineKey(i) === key ? { ...i, quantity: Math.min(qty, maxQuantity(i)) } : i));
  }, [change]);

  const clearCart = useCallback(() => setStored(EMPTY), []);
  const restoreCart = useCallback((lines: CartItem[]) => change(() => lines), [change]);
  const dismissRemoved = useCallback(() => {
    setStored(prev => ({ lines: refreshCartFull(prev.lines, EN).items, removed: [] }));
  }, [EN]);

  const cartSlugs  = useMemo(() => new Set(items.map(i => i.slug)), [items]);
  const isInCart   = useCallback((slug: string) => cartSlugs.has(slug), [cartSlugs]);
  const totalItems = useMemo(() => items.reduce((s, i) => s + i.quantity, 0), [items]);
  const totalPrice = useMemo(() => items.reduce((s, i) => s + i.price * i.quantity, 0), [items]);

  return (
    <CartContext.Provider value={{
      items, totalItems, totalPrice,
      addItem, removeItem, updateQty, clearCart, restoreCart, holdCart, isInCart,
      removed, dismissRemoved, ready,
    }}>
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error("useCart must be used within CartProvider");
  return ctx;
}
