"use client";

import { useEffect, useRef, useState } from "react";
import { ChevronDown, Lock } from "lucide-react";
import { type CartItem, lineKey, useCart } from "@/context/CartContext";
import { usePreferences } from "@/context/PreferencesContext";
import { useT } from "@/i18n";
import CartLine, { ItemThumb } from "./CartLine";
import { detailsLine } from "./itemDetails";
import { money, payLines, paysInUsd, payTotal, type PaymentId } from "./payment";

interface SummaryProps {
  method: PaymentId;
  problem: (item: CartItem) => string;
  onRemove: (item: CartItem) => void;
}

function Lines({ problem, onRemove }: Omit<SummaryProps, "method">) {
  const { items, updateQty } = useCart();
  return (
    <ul className="divide-y divide-line-soft">
      {items.map((item) => (
        <CartLine key={lineKey(item)} item={item} problem={problem(item)} onQty={updateQty} onRemove={onRemove} />
      ))}
    </ul>
  );
}

/** Subtotal, comisiones del método y total. */
export function Totals({ method }: { method: PaymentId }) {
  const { rates, ratesReady, ratesLive, lang } = usePreferences();
  const { totalPrice } = useCart();
  const t = useT();
  const usd = paysInUsd(method);
  const b = payLines(totalPrice, method, rates);
  const rows: [string, string][] = [
    [t.checkout.subtotal, money(b.subtotal, usd)],
    [t.checkout.digitalShipping, t.checkout.free],
  ];
  // Recargo por pagar en dólares con PayPal: ya estaba en el total; ahora se ve en su línea.
  if (b.surcharge > 0) rows.push([lang === "EN" ? "USD payment surcharge" : "Recargo por pago en dólares", `+ ${money(b.surcharge, true)}`]);
  if (method === "paypal") rows.push([t.checkout.feePaypal, `+ ${money(b.feePercent, true)}`], [t.checkout.feePaypalFixed, `+ ${money(b.feeFixed, true)}`]);
  if (method === "binance") rows.push([t.checkout.feeBinance, `+ ${money(b.feePercent, true)}`]);
  return (
    <dl className="space-y-2 text-sm">
      {rows.map(([label, value]) => (
        <div key={label} className="flex justify-between gap-4 text-muted">
          <dt>{label}</dt>
          <dd className={`whitespace-nowrap ${value === t.checkout.free ? "font-semibold text-ok" : "text-ink"}`}>{value}</dd>
        </div>
      ))}
      <div className="flex items-baseline justify-between gap-4 border-t border-line pt-3">
        <dt className="text-[15px] font-bold text-ink">{t.checkout.total}</dt>
        <dd className="whitespace-nowrap font-readex text-xl font-bold tracking-tight text-ink">{money(b.total, usd)}</dd>
      </div>
      {usd && ratesReady && !ratesLive && (
        <div className="rounded-xl bg-warn-soft px-3 py-2 text-[13px] leading-snug text-ink">
          <dt className="sr-only">{lang === "EN" ? "Exchange rate" : "Tipo de cambio"}</dt>
          <dd>{lang === "EN" ? `We couldn't check today's exchange rate, so we're using S/ ${(1 / rates.USD).toFixed(2)} per dollar. You pay the total shown here.`
            : `No pudimos consultar el tipo de cambio de hoy: usamos S/ ${(1 / rates.USD).toFixed(2)} por dólar. Pagas el total que ves aquí.`}</dd>
        </div>
      )}
    </dl>
  );
}

export function SslNote() {
  const t = useT();
  return (
    <p className="flex items-center justify-center gap-1.5 text-center text-[13px] text-subtle">
      <Lock size={14} className="flex-shrink-0" aria-hidden /> {t.checkout.sslNote}
    </p>
  );
}

/** Celular: arriba y plegable. Plegado también se ven los ID, que es lo que hay que revisar antes de pagar. */
export function MobileSummary({ method, problem, onRemove, className = "" }: SummaryProps & { className?: string }) {
  const { rates, lang } = usePreferences();
  const { items, totalItems, totalPrice } = useCart();
  const t = useT();
  const EN = lang === "EN";
  const blocked = items.some((i) => problem(i));
  // Con uno o dos productos entra completo en la pantalla; lo no disponible hay que verlo para quitarlo.
  const [picked, setPicked] = useState<boolean | null>(null);
  const open = picked ?? (items.length <= 1 || blocked);
  const total = money(payTotal(totalPrice, method, rates), paysInUsd(method));

  return (
    <section className={`panel overflow-hidden ${className}`} aria-label={t.checkout.orderSummary}>
      <h2>
        <button type="button" onClick={() => setPicked(!open)} aria-expanded={open} aria-controls="resumen-compra"
          className="flex min-h-14 w-full items-center gap-3 px-4 py-3 text-left">
          <span className="min-w-0 flex-1 text-[15px] font-bold text-ink">
            {totalItems} {totalItems === 1 ? t.checkout.product : t.checkout.productsPlural}
            <span className="block font-manrope text-[13px] font-medium text-subtle">
              {open ? (EN ? "Hide details" : "Ocultar detalle") : (EN ? "View or edit" : "Ver o cambiar")}
            </span>
          </span>
          <span className="whitespace-nowrap text-lg font-bold text-ink">{total}</span>
          <ChevronDown size={20} className={`flex-shrink-0 text-muted transition-transform duration-200 ${open ? "rotate-180" : ""}`} aria-hidden />
        </button>
      </h2>
      <div id="resumen-compra" className="border-t border-line-soft px-4">
        {open ? (
          <>
            <Lines problem={problem} onRemove={onRemove} />
            <div className="border-t border-line-soft py-4"><Totals method={method} /></div>
          </>
        ) : (
          <ul className="space-y-2.5 py-3">
            {items.map((item) => (
              <li key={lineKey(item)} className="flex items-center gap-2.5 text-[13px]">
                <ItemThumb item={item} size={36} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-semibold text-ink">{item.name}{item.quantity > 1 && ` × ${item.quantity}`}</span>
                  <span className="block truncate text-muted">{detailsLine(item, EN)}</span>
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}

// Sombra al pie de la lista mientras quedan productos por ver.
const MORE_BELOW: React.CSSProperties = {
  background: "linear-gradient(var(--card), var(--card)) bottom / 100% 20px no-repeat local, linear-gradient(to top, var(--border), transparent) bottom / 100% 12px no-repeat scroll",
};

/** Computadora: columna fija a la derecha, con el botón de pagar siempre a la vista. */
export function DesktopSummary({ method, problem, onRemove, children }: SummaryProps & { children: React.ReactNode }) {
  const { items, totalItems } = useCart();
  const t = useT();
  const list = useRef<HTMLDivElement>(null);
  const bad = items.find((i) => problem(i)), badKey = bad && lineKey(bad);
  // Lo que impide pagar tiene que verse, con su basurero: la lista baja sola hasta el final de esa línea.
  useEffect(() => {
    const box = list.current, line = badKey && box?.querySelector("[data-problem]");
    if (box && line) box.scrollTop += line.getBoundingClientRect().bottom - box.getBoundingClientRect().bottom;
  }, [badKey]);
  return (
    <section className="panel flex max-h-[max(440px,calc(100dvh-300px))] flex-col" aria-label={t.checkout.orderSummary}>
      <h2 className="flex flex-shrink-0 items-center justify-between gap-3 border-b border-line-soft px-5 py-4 text-base font-bold text-ink">
        {t.checkout.orderSummary}
        <span className="pill bg-primary-soft font-manrope text-primary">
          {totalItems} {totalItems === 1 ? t.checkout.product : t.checkout.productsPlural}
        </span>
      </h2>
      <div ref={list} className="min-h-[120px] flex-1 overflow-y-auto overscroll-contain px-5" style={MORE_BELOW}><Lines problem={problem} onRemove={onRemove} /></div>
      <div className="flex-shrink-0 space-y-4 border-t border-line-soft p-5">
        <Totals method={method} />
        {children}
      </div>
    </section>
  );
}
