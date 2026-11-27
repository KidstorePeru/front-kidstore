// src/data/promos.ts
// Ofertas por fechas (Black Friday…). Cambian el precio solo dentro de su ventana (hora de Lima)
// y luego todo vuelve solo al precio normal: no hay que tocar los catálogos.
// Durante la oferta el precio tachado es el precio normal de la tienda, así el descuento es real.

export type PromoGame = "fortnite" | "wild-rift";

export interface Promo {
  id:     string;
  badge:  string;                 // etiqueta que reemplaza a la del producto
  /** Diseño especial (public/promos/<theme>.css), solo en las páginas de los juegos con oferta. */
  theme?: string;
  title:  { ES: string; EN: string };
  start:  number;                 // ms, inclusive
  end:    number;                 // ms, exclusivo
  /** Precio de oferta por juego y slug del producto. */
  prices: Partial<Record<PromoGame, Record<string, number>>>;
}

// Instante a partir de una fecha y hora de Lima (UTC-5 fijo, sin horario de verano).
const lima = (y: number, m: number, d: number, h = 0) => Date.UTC(y, m - 1, d, h + 5);

export const PROMOS: Promo[] = [
  {
    id: "black-friday-2026",
    badge: "Black Friday",
    theme: "black-friday",
    title: { ES: "Black Friday", EN: "Black Friday" },
    start: lima(2026, 11, 27),        // viernes 27 de noviembre, 00:00
    end:   lima(2026, 12, 1),         // hasta el lunes 30 a las 23:59
    prices: {
      fortnite: {
        "pavos-800": 18.90, "pavos-2400": 47.90, "pavos-4500": 69.90, "pavos-12500": 164.90,
        // Leyendas de Anime: solo mientras Epic lo tenga al 50% (si lo quita antes, retirar de aquí).
        "pack-leyendas-de-anime": 24.90,
        "pack-dorado-tactico": 35.90, "pack-leyendas-glaciales": 35.90,
        "pack-misiones-conejita-momia": 18.90, "mainframe-break-pack": 18.90,
        "operation-brite-starter-pack": 10.90,
        "club-turquia": 19.90,
      },
      "wild-rift": {
        "wild-cores-425": 11.99, "wild-cores-1000": 23.99, "wild-cores-1850": 42.99,
        "wild-cores-3275": 74.99, "wild-cores-4800": 99.99, "wild-cores-10000": 199.99,
      },
    },
  },
];

export function activePromo(now: number): Promo | null {
  return PROMOS.find((p) => now >= p.start && now < p.end) ?? null;
}

/** Próximo instante en que empieza o termina alguna oferta (para refrescar la página a tiempo). */
export function nextPromoChange(now: number): number | null {
  const times = PROMOS.flatMap((p) => [p.start, p.end]).filter((t) => t > now);
  return times.length ? Math.min(...times) : null;
}

/** Juegos con precios en la oferta. */
export function promoGames(promo: Promo): PromoGame[] {
  return Object.keys(promo.prices) as PromoGame[];
}

/** ¿Esta página (/games/<juego> o una de sus fichas) es de un juego en oferta? */
export function promoAppliesTo(promo: Promo, pathname: string): boolean {
  return promoGames(promo).some((g) => pathname === `/games/${g}` || pathname.startsWith(`/games/${g}/`));
}

/** Tiempo restante para la cuenta regresiva: "3d 04h 12m" o "04h 12m". */
export function formatRemaining(ms: number): string {
  const m = Math.max(0, Math.floor(ms / 60_000));
  const d = Math.floor(m / 1440), h = Math.floor((m % 1440) / 60), min = m % 60;
  const pad = (n: number) => String(n).padStart(2, "0");
  return d > 0 ? `${d}d ${pad(h)}h ${pad(min)}m` : `${pad(h)}h ${pad(min)}m`;
}

interface Priced { slug: string; price: number; priceOld: number; badge: string }

/** El producto con el precio de la oferta activa, o tal cual si no tiene oferta. */
export function applyPromo<T extends Priced>(game: PromoGame, p: T, promo: Promo | null): T & { promoEnd?: number } {
  const price = promo?.prices[game]?.[p.slug];
  if (!promo || price == null || price >= p.price) return p;
  return { ...p, priceOld: p.price, price, badge: promo.badge, promoEnd: promo.end };
}
