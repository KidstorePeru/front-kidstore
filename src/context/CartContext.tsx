"use client";

import {
  createContext, useContext, useState, useCallback, useMemo,
  useEffect, ReactNode,
} from "react";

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
  /** Fin de la oferta (Black Friday…) con la que se añadió; después vuelve al precio normal (priceOld). */
  promoEnd?:   number;
  // Datos del formulario del cliente (guardados al añadir al carrito)
  orderData?:  OrderData;
}

export interface OrderData {
  user?:       string;   // usuario / correo / teléfono (dato de contacto, NO contraseña)
  gameName?:   string;   // nombre en el juego / Epic ID
  platform?:   string;   // medio de acceso (epic, xbox, etc.)
  months?:     number;   // meses (solo club-xbox)
}
// NOTA DE SEGURIDAD: nunca se recogen contraseñas de cuentas de juego en la web.
// El acceso a la cuenta se coordina con el cliente por WhatsApp tras la compra.

interface CartContextType {
  items:       CartItem[];
  totalItems:  number;
  totalPrice:  number;
  addItem:     (item: Omit<CartItem, "quantity">) => void;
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

// Precio de oferta vencido: vuelve al precio normal, que durante la oferta es el tachado.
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
  const [items, setItems] = useState<CartItem[]>([]);
  const [hydrated, setHydrated] = useState(false);

  // Cargar desde localStorage al montar (solo existe en el cliente; leerlo en el primer render
  // provocaría un desajuste de hidratación con el HTML del servidor).
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- carga inicial desde localStorage
    setItems(loadCart());
    setHydrated(true);
  }, []);

  // Guardar en localStorage cada vez que cambia
  useEffect(() => {
    if (hydrated) saveCart(items);
  }, [items, hydrated]);

  // Si una oferta termina con la página abierta, el carrito pasa solo al precio normal.
  useEffect(() => {
    const ends = items.map(i => i.promoEnd).filter((t): t is number => t != null);
    if (!ends.length) return;
    const check = () => setItems(prev => expirePromos(prev));
    const timer = setTimeout(check, Math.max(0, Math.min(...ends) - Date.now()) + 500);
    document.addEventListener("visibilitychange", check);
    return () => { clearTimeout(timer); document.removeEventListener("visibilitychange", check); };
  }, [items]);

  const addItem = useCallback((newItem: Omit<CartItem, "quantity">) => {
    setItems(prev => {
      const existing = prev.find(i => i.slug === newItem.slug);
      if (existing) {
        if (existing.quantity >= maxQuantity(existing)) return prev;
        return prev.map(i =>
          i.slug === newItem.slug
            ? { ...i, quantity: i.quantity + 1, orderData: newItem.orderData ?? i.orderData,
                // Precio vigente al volver a añadirlo (p. ej. si empezó o terminó una oferta).
                price: newItem.price, priceOld: newItem.priceOld, promoEnd: newItem.promoEnd }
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
