"use client";

import {
  createContext, useContext, useState, useCallback, useMemo,
  useEffect, ReactNode,
} from "react";
import { usePreferences } from "@/context/PreferencesContext";
import { refreshCart } from "@/lib/cartRefresh";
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
  /** Al abrir la ventana de pago: el carrito que vio el cliente no cambia hasta cerrarla (null = soltarlo). */
  holdCart:    (items: CartItem[] | null) => void;
  isInCart:    (slug: string) => boolean;
}

// ── Helpers ────────────────────────────────────────────────────
const CART_KEY = "kidstore_cart";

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
function expirePromos(items: CartItem[], now = Date.now()): CartItem[] {
  const expired = (i: CartItem) => i.promoEnd != null && now >= i.promoEnd;
  if (!items.some(expired)) return items;
  return items.map(i => expired(i) ? { ...i, price: i.priceOld, promoEnd: undefined } : i);
}

function loadCart(): CartItem[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(CART_KEY);
    const items = raw ? (JSON.parse(raw) as CartItem[]) : [];
    if (!Array.isArray(items)) return [];
    // Carritos guardados antes del límite: se recortan al máximo permitido.
    return expirePromos(items.map(i => ({ ...i, quantity: Math.min(i.quantity, maxQuantity(i)) })));
  } catch {
    return [];
  }
}

function saveCart(items: CartItem[]) {
  try {
    localStorage.setItem(CART_KEY, JSON.stringify(items));
  } catch { /* silent */ }
}

// ── Context ────────────────────────────────────────────────────
const CartContext = createContext<CartContextType | null>(null);

export function CartProvider({ children }: { children: ReactNode }) {
  const { lang } = usePreferences();
  const EN = lang === "EN";
  // `stored`: lo guardado en el navegador. `items`: lo que se muestra y se cobra, siempre con el precio y
  // el nombre vigentes del catálogo (lo que ya no se vende no aparece). Ver lib/cartRefresh.
  const [stored, setItems] = useState<CartItem[]>([]);
  // Se recalcula también cuando empieza o termina una oferta (`clock`).
  const clock = useFortniteClock();
  const live = useMemo(() => { void clock; return refreshCart(stored, EN); }, [stored, EN, clock]);
  // Con la ventana de pago abierta se queda como estaba al abrirla (`held`), aunque termine una oferta aquí o en otra
  // pestaña: a quien ya está pagando no le cambia el total. Si el carrito se vacía (ya se compró), manda lo vacío.
  const [held, holdCart] = useState<CartItem[] | null>(null);
  const items = held && stored.length > 0 ? held : live;
  const [hydrated, setHydrated] = useState(false);

  // Cargar desde localStorage al montar (solo existe en el cliente; leerlo en el primer render
  // provocaría un desajuste de hidratación con el HTML del servidor).
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- carga inicial desde localStorage
    setItems(loadCart());
    setHydrated(true);
  }, []);

  // Guardar en localStorage cada vez que cambia (ya actualizado)
  useEffect(() => {
    if (hydrated) saveCart(items);
  }, [items, hydrated]);

  // Otra pestaña cambió el carrito (p. ej. terminó la compra y lo vació): esta lo toma, para no
  // volver a guardar el carrito viejo encima ni repetir un pedido.
  useEffect(() => {
    const onStorage = (e: StorageEvent) => { if (e.key === CART_KEY) setItems(loadCart()); };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  // bump = false ("Comprar ahora" con el producto ya en el carrito): no suma otra unidad, pero sí
  // guarda los datos nuevos (UID, servidor…) por si el cliente los corrigió.
  const addItem = useCallback((newItem: Omit<CartItem, "quantity">, opts?: { bump?: boolean }) => {
    const bump = opts?.bump !== false;
    setItems(prev => {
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
  }, []);

  const removeItem = useCallback((key: string) => {
    setItems(prev => prev.filter(i => lineKey(i) !== key));
  }, []);

  const updateQty = useCallback((key: string, qty: number) => {
    if (qty <= 0) {
      setItems(prev => prev.filter(i => lineKey(i) !== key));
    } else {
      setItems(prev => prev.map(i => lineKey(i) === key ? { ...i, quantity: Math.min(qty, maxQuantity(i)) } : i));
    }
  }, []);

  const clearCart = useCallback(() => setItems([]), []);

  const cartSlugs  = useMemo(() => new Set(items.map(i => i.slug)), [items]);
  const isInCart   = useCallback((slug: string) => cartSlugs.has(slug), [cartSlugs]);
  const totalItems = useMemo(() => items.reduce((s, i) => s + i.quantity, 0), [items]);
  const totalPrice = useMemo(() => items.reduce((s, i) => s + i.price * i.quantity, 0), [items]);

  return (
    <CartContext.Provider value={{
      items, totalItems, totalPrice,
      addItem, removeItem, updateQty, clearCart, holdCart, isInCart,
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
