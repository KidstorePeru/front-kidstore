"use client";

import {
  createContext, useContext, useState, useCallback, useMemo,
  useEffect, ReactNode,
} from "react";
import { refreshWishes } from "@/lib/cartRefresh";
import { useFortniteClock } from "@/hooks/useFortniteClock";

export interface WishlistItem {
  slug:     string;
  name:     string;
  img:      string;
  price:    number;
  priceOld: number;
  region:   string;
  format:   string;
  tabLabel: string;
  game:     string;   // e.g. "Fortnite"
  gameSlug: string;   // e.g. "fortnite"
}

interface WishlistContextType {
  items:      WishlistItem[];
  addItem:    (item: WishlistItem) => void;
  removeItem: (slug: string) => void;
  toggle:     (item: WishlistItem) => void;
  isWished:   (slug: string) => boolean;
  clearAll:   () => void;
  /** «Deshacer» de vaciar la lista. */
  restore:    (items: WishlistItem[]) => void;
  /** Ya se leyó la lista guardada (antes de eso parece vacía). */
  ready:      boolean;
}

const WISH_KEY = "kidstore_wishlist";

/** Lo guardado puede venir de una versión vieja o estar dañado: solo entra lo que se puede mostrar. */
function clean(raw: unknown): WishlistItem[] {
  if (!Array.isArray(raw)) return [];
  const text = (v: unknown) => (typeof v === "string" ? v : "");
  return raw.flatMap((i) => (i && typeof i === "object" && text(i.slug) && text(i.name) && text(i.img) && text(i.gameSlug) && Number.isFinite(i.price)
    ? [{ ...i, priceOld: Number.isFinite(i.priceOld) ? i.priceOld : i.price, region: text(i.region), format: text(i.format), tabLabel: text(i.tabLabel), game: text(i.game) }] : []));
}

function load(): WishlistItem[] {
  if (typeof window === "undefined") return [];
  try { return clean(JSON.parse(localStorage.getItem(WISH_KEY) ?? "[]")); } catch { return []; }
}

function save(items: WishlistItem[]) {
  try { localStorage.setItem(WISH_KEY, JSON.stringify(items)); } catch { /* silent */ }
}

const WishlistContext = createContext<WishlistContextType | null>(null);

export function WishlistProvider({ children }: { children: ReactNode }) {
  // `stored`: lo guardado en el navegador. `items`: lo que se muestra, con el precio de hoy y sin lo retirado.
  const [stored, setItems]      = useState<WishlistItem[]>([]);
  const clock = useFortniteClock(); // al empezar o terminar una oferta se recalcula
  const items = useMemo(() => { void clock; return refreshWishes(stored); }, [stored, clock]);
  const [hydrated, setHydrated] = useState(false);

  // Carga inicial desde localStorage (solo en el cliente, tras la hidratación).
  // eslint-disable-next-line react-hooks/set-state-in-effect -- carga inicial desde localStorage
  useEffect(() => { setItems(load()); setHydrated(true); }, []);
  useEffect(() => { if (hydrated) save(stored); }, [stored, hydrated]);

  const addItem    = useCallback((item: WishlistItem) => {
    setItems(prev => prev.some(i => i.slug === item.slug) ? prev : [...prev, item]);
  }, []);

  const removeItem = useCallback((slug: string) => {
    setItems(prev => prev.filter(i => i.slug !== slug));
  }, []);

  const toggle = useCallback((item: WishlistItem) => {
    setItems(prev =>
      prev.some(i => i.slug === item.slug)
        ? prev.filter(i => i.slug !== item.slug)
        : [...prev, item]
    );
  }, []);

  const wishSlugs = useMemo(() => new Set(items.map(i => i.slug)), [items]);
  const isWished  = useCallback((slug: string) => wishSlugs.has(slug), [wishSlugs]);
  const clearAll = useCallback(() => setItems([]), []);
  const restore = useCallback((back: WishlistItem[]) => {
    setItems(prev => [...back, ...prev.filter(i => !back.some(b => b.slug === i.slug))]);
  }, []);

  return (
    <WishlistContext.Provider value={{ items, addItem, removeItem, toggle, isWished, clearAll, restore, ready: hydrated }}>
      {children}
    </WishlistContext.Provider>
  );
}

export function useWishlist() {
  const ctx = useContext(WishlistContext);
  if (!ctx) throw new Error("useWishlist must be used within WishlistProvider");
  return ctx;
}
