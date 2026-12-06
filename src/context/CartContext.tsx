"use client";

import {
  createContext, useContext, useState, useCallback, useMemo,
  useEffect, ReactNode,
} from "react";
import { usePreferences } from "@/context/PreferencesContext";
import { refreshCart } from "@/lib/cartRefresh";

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
// El acceso a la cuenta se coordina con el cliente por WhatsApp tras la compra.

interface CartContextType {
  items:       CartItem[];
  totalItems:  number;
  totalPrice:  number;
  addItem: (item: Omit<CartItem, "quantity">, opts?: { bump?: boolean }) => void;
  removeItem:  (slug: string) => void;
  updateQty:   (slug: string, qty: number) => void;
  clearCart:   () => void;
  isInCart:    (slug: string) => boolean;
}

// ── Helpers ────────────────────────────────────────────────────
const CART_KEY = "kidstore_cart";

// Los objetos de la tienda diaria de Fortnite (tabLabel "Tienda") se regalan de uno en uno:
// una sola unidad por objeto. Para volver a comprarlo hay que cerrar antes ese pedido.
export function maxQuantity(item: Pick<CartItem, "tabLabel">): number {
  return item.tabLabel === "Tienda" ? 1 : Infinity;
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
  const items = useMemo(() => refreshCart(stored, EN), [stored, EN]);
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

  // bump = false ("Comprar ahora" con el producto ya en el carrito): no suma otra unidad, pero sí
  // guarda los datos nuevos (UID, servidor…) por si el cliente los corrigió.
  const addItem = useCallback((newItem: Omit<CartItem, "quantity">, opts?: { bump?: boolean }) => {
    const bump = opts?.bump !== false;
    setItems(prev => {
      const existing = prev.find(i => i.slug === newItem.slug);
      if (existing) {
        if (bump && existing.quantity >= maxQuantity(existing)) return prev;
        return prev.map(i =>
          i.slug === newItem.slug
            ? { ...i, quantity: bump ? i.quantity + 1 : i.quantity, orderData: newItem.orderData ?? i.orderData,
                // Precio vigente al volver a añadirlo.
                price: newItem.price, priceOld: newItem.priceOld, promoEnd: undefined }
            : i
        );
      }
      return [...prev, { ...newItem, quantity: 1 }];
    });
  }, []);

  const removeItem = useCallback((slug: string) => {
    setItems(prev => prev.filter(i => i.slug !== slug));
  }, []);

  const updateQty = useCallback((slug: string, qty: number) => {
    if (qty <= 0) {
      setItems(prev => prev.filter(i => i.slug !== slug));
    } else {
      setItems(prev => prev.map(i => i.slug === slug ? { ...i, quantity: Math.min(qty, maxQuantity(i)) } : i));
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
      addItem, removeItem, updateQty, clearCart, isInCart,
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
