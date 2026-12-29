"use client";
// Portada con sesión iniciada: el pedido que está en curso (o con mensajes sin leer) y «Comprar de nuevo» lo último que
// recibió, con los mismos datos. Si no hay nada de eso, no se muestra.
import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, MessageCircle, RotateCw } from "lucide-react";
import StatusPill from "@/components/orders/StatusPill";
import { ItemThumb } from "@/components/checkout/CartLine";
import { itemDetails } from "@/components/checkout/itemDetails";
import type { AgainLine, PastItem } from "@/components/purchase/again";
import { AgainLink, useBuyAgain } from "@/components/purchase/BuyAgain";
import { LinkIcon, LinkVeil } from "@/components/ui/LinkPending";
import { useAuth } from "@/context/AuthContext";
import { lineKey } from "@/context/CartContext";
import { usePreferences } from "@/context/PreferencesContext";
import { api, getToken } from "@/lib/api";
import { tiktokCoins } from "@/lib/tiktok";
import { setUnreadMessages } from "@/lib/unread";

interface MyOrder {
  orderId: number; status: string; createdAt: string; trackToken?: string | null; unread?: number;
  items: PastItem[]; guest?: boolean;
}
const RUNNING = new Set(["pending", "payment_review", "processing"]);
const RECENT_MS = 14 * 86_400_000; // un «pendiente» de hace meses ya no está en curso

export default function MyOrdersStrip({ EN }: { EN: boolean }) {
  const { user, expireSession } = useAuth();
  const { formatPrice } = usePreferences();
  const buyAgain = useBuyAgain(EN);
  const [data, setData] = useState<{ user: string; orders: MyOrder[]; at: number } | null>(null);
  const userId = String(user?.id ?? "");

  useEffect(() => {
    let live = true;
    const token = getToken();
    api<{ orders?: MyOrder[] }>("/orders/me").then(({ data: res, status }) => {
      if (!live) return;
      if (status === 401 && getToken() === token) expireSession(); // si no es el mismo, ya entró de nuevo
      if (!Array.isArray(res?.orders)) return;
      setData({ user: userId, orders: res.orders, at: Date.now() });
      setUnreadMessages(res.orders.reduce((n, o) => n + (Number(o.unread) || 0), 0));
    });
    return () => { live = false; };
  }, [userId, expireSession]);

  if (!data || data.user !== userId) return null;
  // Primero los que tienen mensajes sin leer: el aviso de la cabecera lleva a buscarlos aquí.
  const running = data.orders.filter((o) => (o.unread ?? 0) > 0 || (RUNNING.has(o.status) && data.at - Date.parse(o.createdAt) < RECENT_MS))
    .sort((a, b) => Number((b.unread ?? 0) > 0) - Number((a.unread ?? 0) > 0)).slice(0, 2);
  const again = new Map<string, Extract<AgainLine, { kind: "cart" | "page" }>>(); // el mismo producto para otra cuenta es otra línea
  for (const o of data.orders) {
    if (again.size >= 4) break;
    if (o.status !== "delivered" || o.guest) continue; // sin iniciar sesión, con este correo: pudo ser de otra persona
    for (const l of buyAgain.plan(o.items)) {
      if (l.kind !== "cart" && l.kind !== "page") continue;
      const key = l.kind === "cart" ? lineKey(l.line) : l.item.id;
      if (!again.has(key)) again.set(key, l);
    }
  }
  if (!running.length && !again.size) return null;
  const many = running.length > 1;
  const title = running.some((o) => !RUNNING.has(o.status)) ? (EN ? "Your orders" : "Tus pedidos") // un entregado con mensajes nuevos
    : EN ? (many ? "Your orders in progress" : "Your order in progress") : (many ? "Tus pedidos en curso" : "Tu pedido en curso");

  return (
    <section aria-label={EN ? "Your orders" : "Tus pedidos"} className="border-b border-line-soft">
      <div className={`mx-auto grid max-w-[1400px] gap-x-8 gap-y-6 px-4 py-6 lg:px-6 ${running.length && again.size ? "lg:grid-cols-2" : ""}`}>
        {running.length > 0 && (
          <div>
            <h2 className="mb-3 text-base font-semibold text-ink">{title}</h2>
            <div className="grid gap-2.5">
              {running.map((o) => {
                const unread = o.unread ?? 0;
                return (
                  <Link key={o.orderId} href={o.trackToken ? `/mi-pedido?c=${o.trackToken}` : "/profile?tab=pedidos"}
                    className="flex items-center gap-3 rounded-2xl border border-line bg-card p-3.5 transition-colors hover:border-primary">
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[15px] font-semibold text-ink">{o.items[0]?.name}{o.items.length > 1 ? (EN ? ` and ${o.items.length - 1} more` : ` y ${o.items.length - 1} más`) : ""}</span>
                      <span className="mt-1.5 flex flex-wrap items-center gap-2">
                        <StatusPill status={o.status} EN={EN} />
                        <span className="text-[13px] text-muted">#{o.orderId}</span>
                        {unread > 0 && (
                          <span className="pill bg-primary text-on-primary"><MessageCircle size={13} aria-hidden /> {unread} {EN ? (unread === 1 ? "new message" : "new messages") : (unread === 1 ? "mensaje nuevo" : "mensajes nuevos")}</span>
                        )}
                      </span>
                    </span>
                    <LinkIcon size={18} className="text-primary"><ArrowRight size={18} className="flex-shrink-0 text-subtle" aria-hidden /></LinkIcon>
                  </Link>
                );
              })}
            </div>
          </div>
        )}
        {again.size > 0 && (
          <div className="min-w-0">
            <h2 className="mb-3 flex items-center gap-2 text-base font-semibold text-ink"><RotateCw size={17} className="text-primary" aria-hidden /> {EN ? "Buy again" : "Comprar de nuevo"}</h2>
            <div className="relative -mx-4 flex gap-2.5 overflow-x-auto px-4 pb-1 [scrollbar-width:none] lg:mx-0 lg:flex-wrap lg:px-0 [&::-webkit-scrollbar]:hidden">
              {[...again].slice(0, 4).map(([key, l]) => {
                const many = l.kind === "cart" ? l.line.quantity : 1;
                const item = l.kind === "cart" ? l.line : { img: l.product.img, name: EN ? l.product.nameEN : l.product.name, price: l.price };
                const to = l.kind === "cart" ? itemDetails(l.line, EN)[0] : null; // a qué cuenta va
                const look = "flex w-[238px] flex-shrink-0 items-center gap-3 rounded-2xl border border-line bg-card p-2.5 pr-3.5 text-left transition-colors hover:border-primary";
                const inside = <>
                  <span className="relative flex-shrink-0 overflow-hidden rounded-[10px]"><ItemThumb item={item} size={56} />{l.kind === "page" && <LinkVeil size={18} />}</span>
                  <span className="min-w-0">
                    <span className="line-clamp-2 text-sm font-semibold leading-tight text-ink">{item.name}{many > 1 ? ` ×${many}` : ""}</span>
                    {to && <span className="mt-0.5 block truncate text-[13px] text-muted">{to.label} {to.value}</span>}
                    <span className="mt-0.5 block text-sm font-bold text-ink">{formatPrice(item.price * many, l.kind === "page" && tiktokCoins(l.product.slug) > 0)}</span>
                  </span>
                </>;
                return l.kind === "page" ? <AgainLink key={key} line={l} className={look}>{inside}</AgainLink>
                  : <button key={key} type="button" onClick={() => buyAgain.start([l])} className={look}>{inside}</button>;
              })}
            </div>
          </div>
        )}
      </div>
      {buyAgain.dialog}
    </section>
  );
}
