"use client";

import Image from "next/image";
import { Gamepad2, Minus, Plus, Trash2 } from "lucide-react";
import { type CartItem, lineKey, maxQuantity } from "@/context/CartContext";
import { usePreferences } from "@/context/PreferencesContext";
import { useT } from "@/i18n";
import { gameNameOf } from "@/lib/cartVisibility";
import { tiktokCoins } from "@/lib/tiktok";
import { itemDetails, regionLabel } from "./itemDetails";
import { money } from "./payment";
import { MAX_NOTE } from "./tiktokCart";

// Fotos altas con fondo propio: llenan el cuadro, como en su ficha (gameBuyConfigs: imgFit "cover"). Enteras quedaban
// como un rectángulo angosto dentro del cuadro.
const FILLS = /^\/(free-fire|blood-strike|stumble-guys|tiktok)\//;

/** Imagen del producto sobre fondo oscuro (varias llevan letras blancas). */
export function ItemThumb({ item, size = 64 }: { item: Pick<CartItem, "img">; size?: number }) {
  return (
    <span className="stage relative flex flex-shrink-0 items-center justify-center overflow-hidden rounded-[10px]" style={{ width: size, height: size }}>
      {item.img
        ? <Image src={item.img} alt="" fill sizes="80px" className={FILLS.test(item.img) ? "object-cover" : "object-contain p-1"} />
        : <Gamepad2 size={size * 0.4} color="#C9BBFF" aria-hidden />}
    </span>
  );
}

/** Datos de la recarga de un producto, uno por línea. */
export function ItemData({ item, EN, className = "" }: { item: CartItem; EN: boolean; className?: string }) {
  const details = itemDetails(item, EN);
  if (!details.length) return null;
  return (
    <dl className={`space-y-0.5 text-[13px] leading-snug ${className}`}>
      {details.map((d) => (
        <div key={d.label} className="flex flex-wrap gap-x-1.5">
          <dt className="text-subtle">{d.label}</dt>
          <dd className="min-w-0 font-semibold text-ink [overflow-wrap:anywhere]">{d.value}</dd>
        </div>
      ))}
    </dl>
  );
}

/** Una línea del carrito: el mismo diseño en el cajón y en el resumen de la compra. */
export default function CartLine({ item, problem = "", onQty, onRemove }: {
  item: CartItem;
  /** Por qué no se puede comprar (CartNotices: useLineProblem). */
  problem?: string;
  onQty: (key: string, qty: number) => void;
  onRemove: (item: CartItem) => void;
}) {
  const { formatPrice: inCurrency, lang } = usePreferences();
  const t = useT();
  const EN = lang === "EN";
  // Las Monedas de TikTok se pagan solo en soles: su precio también, aunque vea la web en dólares.
  const tiktok = tiktokCoins(item.slug) > 0, formatPrice = (n: number) => (tiktok ? money(n, false) : inCurrency(n));
  const key = lineKey(item);
  const atMax = item.quantity >= maxQuantity(item);
  const where = [gameNameOf(item), regionLabel(item, EN)].filter(Boolean).join(" · ");
  const step = "flex h-10 w-10 items-center justify-center rounded-[10px] text-muted transition-colors hover:bg-card-hover hover:text-ink disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-transparent";

  return (
    <li data-problem={problem ? "" : undefined} className="flex gap-3 py-4">
      <ItemThumb item={item} />
      <div className="min-w-0 flex-1">
        <p className="text-sm font-bold leading-snug text-ink [overflow-wrap:anywhere]">{item.name}</p>
        {where && <p className="mt-0.5 text-[13px] text-subtle">{where}</p>}
        <ItemData item={item} EN={EN} className="mt-1" />
        {problem && <p className="mt-1.5 text-[13px] font-semibold leading-snug text-danger">{problem}</p>}
        <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-shrink-0 items-center gap-1">
            <div className="flex items-center rounded-xl border border-line">
              {item.quantity > 1 ? (
                <button type="button" className={step} onClick={() => onQty(key, item.quantity - 1)}
                  aria-label={EN ? `Remove one ${item.name}` : `Quitar uno de ${item.name}`}><Minus size={16} aria-hidden /></button>
              ) : (
                <button type="button" className={`${step} hover:text-danger`} onClick={() => onRemove(item)}
                  aria-label={EN ? `Remove ${item.name}` : `Eliminar ${item.name}`}><Trash2 size={16} aria-hidden /></button>
              )}
              <span className="min-w-6 text-center text-sm font-bold text-ink" aria-live="polite"
                aria-label={EN ? `Quantity: ${item.quantity}` : `Cantidad: ${item.quantity}`}>{item.quantity}</span>
              <button type="button" className={step} onClick={() => onQty(key, item.quantity + 1)} disabled={atMax}
                aria-label={EN ? `Add one ${item.name}` : `Agregar uno de ${item.name}`}><Plus size={16} aria-hidden /></button>
            </div>
            {item.quantity > 1 && (
              <button type="button" className="flex h-10 w-10 items-center justify-center rounded-[10px] text-subtle transition-colors hover:bg-danger-soft hover:text-danger"
                onClick={() => onRemove(item)} aria-label={EN ? `Remove ${item.name}` : `Eliminar ${item.name}`}><Trash2 size={16} aria-hidden /></button>
            )}
          </div>
          <p className="ml-auto min-w-0 text-right leading-snug">
            {item.priceOld > item.price && ( // el espacio deja pasar el precio a otra línea si no caben juntos
              <><s className="mr-0.5 whitespace-nowrap text-[13px] text-subtle">{formatPrice(item.priceOld * item.quantity)}</s>{" "}</>
            )}
            <span className="whitespace-nowrap text-[15px] font-bold text-ink">{formatPrice(item.price * item.quantity)}</span>
            {item.quantity > 1 && <span className="block whitespace-nowrap text-[13px] text-subtle">{formatPrice(item.price)} {EN ? "each" : "c/u"}</span>}
          </p>
        </div>
        {atMax && <p className="mt-1.5 text-[13px] leading-snug text-subtle">{tiktok ? MAX_NOTE[EN ? 1 : 0] : item.tabLabel === "Tienda" ? t.cart.maxOne : item.orderData?.uid ? t.cart.onePerAccount : t.cart.onePerOrder}</p>}
      </div>
    </li>
  );
}
