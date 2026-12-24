"use client";
// Pedido registrado cuando el comprobante va por WhatsApp (interruptor apagado en el panel). Con la captura subida en la
// web no se pasa por aquí: se abre la página del pedido.
import { useEffect, useRef } from "react";
import Link from "next/link";
import { ArrowRight, CircleCheckBig, MessageCircle } from "lucide-react";
import { lineKey } from "@/context/CartContext";
import { usePreferences } from "@/context/PreferencesContext";
import { useT } from "@/i18n";
import { whatsappLink } from "@/config/site";
import type { Paying } from "@/lib/checkoutDraft";
import { trackPath } from "@/lib/paymentProof";
import { ItemData, ItemThumb } from "./CartLine";
import CopyButton from "./CopyButton";
import { methodLabel, money, paysInUsd, type PaymentId } from "./payment";
import { whatsappOrderText } from "./whatsappOrder";

export default function OrderSuccess({ order, token }: { order: Paying; token?: string }) {
  const { formatPrice, lang } = usePreferences();
  const t = useT();
  const EN = lang === "EN";
  const method = order.method as PaymentId;
  const title = useRef<HTMLHeadingElement>(null);
  useEffect(() => { window.scrollTo({ top: 0, behavior: "instant" }); title.current?.focus({ preventScroll: true }); }, []);

  const next = EN
    ? ["Send us your receipt on WhatsApp: your order details are already written.", "We verify your payment.", "We deliver your top-up and let you know."]
    : ["Envíanos tu comprobante por WhatsApp: los datos de tu pedido ya van escritos.", "Verificamos tu pago.", "Hacemos tu recarga y te avisamos."];

  return (
    <div className="mx-auto max-w-[640px] px-4 py-10 sm:py-14">
      <div className="text-center">
        <span className="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-ok-soft text-ok"><CircleCheckBig size={40} aria-hidden /></span>
        <h1 ref={title} tabIndex={-1} className="mt-5 text-3xl font-bold tracking-tight text-ink">{t.checkout.thankYou}</h1>
        <p className="mt-2 text-[15px] leading-relaxed text-muted">
          {EN ? "We saved your order. There's one step left: your payment receipt." : "Ya guardamos tu pedido. Falta un paso: tu comprobante de pago."}
        </p>
      </div>

      <section className="panel mt-8 p-5 sm:p-6">
        <h2 className="text-lg font-bold text-ink">{EN ? "What happens now" : "Qué pasa ahora"}</h2>
        <ol className="mt-4 space-y-3">
          {next.map((text, i) => (
            <li key={text} className="flex gap-3 text-[15px] leading-relaxed text-ink">
              <span className="flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-full bg-primary-soft text-[13px] font-bold text-primary">{i + 1}</span>
              <span className="pt-0.5">{text}</span>
            </li>
          ))}
        </ol>
        <a href={whatsappLink(whatsappOrderText(order, EN))} target="_blank" rel="noopener noreferrer" className="btn btn-success btn-lg mt-5 w-full px-3 text-[15px]">
          <MessageCircle size={19} aria-hidden /> {t.checkout.sendReceipt}
        </a>
        {token && <a href={trackPath(token)} className="btn btn-secondary mt-3 w-full">{EN ? "See my order" : "Ver mi pedido"}</a>}
      </section>

      <section className="panel mt-4 p-5 sm:p-6">
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[13px] text-subtle">{EN ? "Order number" : "Número de pedido"}</p>
            <p id="numero-pedido" className="select-all text-lg font-bold text-ink">{order.number}</p>
          </div>
          <CopyButton text={order.number} target="numero-pedido" name={EN ? "Order number" : "Número de pedido"} EN={EN} />
        </div>
        <ul className="mt-3 divide-y divide-line-soft border-t border-line-soft">
          {order.items.map((item) => (
            <li key={lineKey(item)} className="flex gap-3 py-3.5">
              <ItemThumb item={item} size={48} />
              <div className="min-w-0 flex-1">
                <p className="text-sm font-bold leading-snug text-ink">{item.name}{item.quantity > 1 && ` × ${item.quantity}`}</p>
                <ItemData item={item} EN={EN} className="mt-0.5" />
              </div>
              <span className="whitespace-nowrap text-sm font-bold text-ink">{formatPrice(item.price * item.quantity)}</span>
            </li>
          ))}
        </ul>
        <dl className="space-y-2 border-t border-line pt-4 text-sm">
          <div className="flex justify-between gap-4"><dt className="text-muted">{t.checkout.paymentMethod}</dt><dd className="font-semibold text-ink">{methodLabel(method, EN)}</dd></div>
          <div className="flex justify-between gap-4"><dt className="text-muted">{t.checkout.status}</dt><dd className="font-semibold text-warn">{t.checkout.pending}</dd></div>
          <div className="flex items-baseline justify-between gap-4"><dt className="text-[15px] font-bold text-ink">Total</dt><dd className="font-readex text-xl font-bold text-ink">{money(order.total, paysInUsd(method))}</dd></div>
        </dl>
      </section>

      <Link href="/games" className="btn btn-ghost mt-4 w-full">{t.checkout.backToShop} <ArrowRight size={18} aria-hidden /></Link>
    </div>
  );
}
