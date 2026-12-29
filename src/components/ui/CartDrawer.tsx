"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { ArrowRight, Loader2 } from "lucide-react";
import Dialog from "@/components/ui/Dialog";
import CartLine from "@/components/checkout/CartLine";
import { EmptyCart, RemovedNotice, useCartUndo, useLineProblem } from "@/components/checkout/CartNotices";
import { money } from "@/components/checkout/payment";
import { hasTiktok } from "@/components/checkout/tiktokCart";
import { PAYMENT_METHODS, SOLES_METHODS } from "@/config/payments";
import { lineKey, useCart } from "@/context/CartContext";
import { usePreferences } from "@/context/PreferencesContext";
import { useT } from "@/i18n";

interface CartDrawerProps {
  open: boolean;
  onClose: () => void;
}

export default function CartDrawer({ open, onClose }: CartDrawerProps) {
  const { totalItems } = useCart();
  const { lang } = usePreferences();
  const t = useT();
  const pathname = usePathname();
  const close = useRef(onClose);
  useEffect(() => { close.current = onClose; });
  // Al llegar a otra página, el cajón ya no hace falta.
  useEffect(() => { close.current(); }, [pathname]);

  return (
    <Dialog
      open={open} onClose={onClose} variant="drawer" width={440} closeOnBack
      title={t.cart.title} closeLabel={lang === "EN" ? "Close cart" : "Cerrar carrito"}
      header={
        <p className="flex items-center gap-2.5 text-base font-bold text-ink">
          {t.cart.title}
          {totalItems > 0 && <span className="pill bg-primary-soft text-primary">{totalItems}</span>}
        </p>
      }
      bodyClassName="p-0"
    >
      <CartContent onClose={onClose} />
    </Dialog>
  );
}

function CartContent({ onClose }: { onClose: () => void }) {
  const { items, totalItems, totalPrice, updateQty } = useCart();
  const { formatPrice, lang } = usePreferences();
  const t = useT();
  const EN = lang === "EN";
  const router = useRouter();
  const pathname = usePathname();
  const { remove, clear, bar } = useCartUndo();
  const problem = useLineProblem();
  const onlySoles = hasTiktok(items);
  const [going, setGoing] = useState<string | null>(null);

  // El cajón ocupa un paso del historial (el botón «atrás» lo cierra). La página nueva toma ese paso: si se cerrara y se
  // navegara a la vez, el navegador podría volver atrás y dejar al cliente donde estaba.
  function go(e: React.MouseEvent<HTMLAnchorElement>, href: string) {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    e.preventDefault();
    if (href === pathname) { onClose(); return; }
    setGoing(href);
    router.replace(href);
  }

  return (
    <div className="flex h-full flex-col">
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pb-4">
        <RemovedNotice className="mt-4" />
        {items.length === 0 ? (
          <div className="flex min-h-full flex-col justify-center py-8"><EmptyCart onGo={go} /></div>
        ) : (
          <>
            <div className="flex items-center justify-between pt-3">
              <p className="text-sm text-muted">{totalItems} {totalItems === 1 ? t.cart.items : t.cart.itemsPlural}</p>
              <button type="button" onClick={clear} className="btn btn-ghost btn-sm -mr-3 min-h-10">{t.cart.clear}</button>
            </div>
            <ul className="divide-y divide-line-soft">
              {items.map((item) => (
                <CartLine key={lineKey(item)} item={item} problem={problem(item)} onQty={updateQty} onRemove={remove} />
              ))}
            </ul>
          </>
        )}
      </div>

      <div className="flex-shrink-0">
        <div className="px-4 pb-3 empty:hidden [&:not(:has([data-theme]))]:hidden">{bar}</div>
        {items.length > 0 && (
          <div className="border-t border-line bg-surface px-5 pt-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
            <div className="flex items-end justify-between gap-3">
              <div>
                <p className="text-[15px] font-bold text-ink">{t.cart.total}</p>
                <p className="text-[13px] text-subtle">{EN ? "Digital delivery, no shipping cost" : "Entrega digital, sin costo de envío"}</p>
              </div>
              <p className="whitespace-nowrap font-readex text-2xl font-bold tracking-tight text-ink" aria-live="polite">{onlySoles ? money(totalPrice, false) : formatPrice(totalPrice)}</p>
            </div>
            <Link href="/checkout" onClick={(e) => go(e, "/checkout")} aria-disabled={going === "/checkout"} className="btn btn-primary btn-lg mt-4 w-full">
              {going === "/checkout" ? <Loader2 size={18} className="animate-spin" aria-hidden /> : null}
              {t.cart.checkout}
              {going === "/checkout" ? null : <ArrowRight size={18} aria-hidden />}
            </Link>
            <button type="button" onClick={onClose} className="btn btn-ghost mt-1 w-full">{t.cart.keepShopping}</button>
            <ul className="mt-2 flex items-center justify-center gap-2">
              {(onlySoles ? SOLES_METHODS : PAYMENT_METHODS).map((m) => (
                <li key={m.id}><Image src={m.logo} alt={m.name} width={24} height={24} className="h-6 w-6 rounded-md object-cover" /></li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </div>
  );
}
