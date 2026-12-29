"use client";
// «Comprar de nuevo» (dic 2026): la misma compra con los datos que ya dio, sin escribirlos otra vez. Antes de ir a pagar se
// enseña a qué cuenta va cada cosa y el precio de hoy. Las reglas están en again.ts.
import { type MouseEvent, type ReactNode, useCallback, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, Loader2, RotateCw } from "lucide-react";
import { ItemData, ItemThumb } from "@/components/checkout/CartLine";
import { regionLabel } from "@/components/checkout/itemDetails";
import Dialog from "@/components/ui/Dialog";
import { LinkIcon } from "@/components/ui/LinkPending";
import { useCart } from "@/context/CartContext";
import { usePreferences } from "@/context/PreferencesContext";
import { useVisibility } from "@/context/VisibilityContext";
import { useFortniteClock } from "@/hooks/useFortniteClock";
import { gameNameOf } from "@/lib/cartVisibility";
import { tiktokCoins } from "@/lib/tiktok";
import { type AgainLine, canBuyAgain, keepAgain, type PastItem, planAgain } from "./again";

type ToPage = Extract<AgainLine, { kind: "page" }>;
/** Con Ctrl, Mayús u otro botón del ratón se abre en otra pestaña: lo hace el navegador. */
const elsewhere = (e: MouseEvent) => e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0;

/** `plan`: qué se puede volver a comprar hoy · `start`: abre la ventana · `dialog`: va una vez en la página. */
export function useBuyAgain(EN: boolean) {
  const { overrides } = useVisibility();
  useFortniteClock(); // al empezar o terminar una oferta se vuelve a calcular
  const [shown, setShown] = useState<{ lines: AgainLine[]; n: number }>({ lines: [], n: 0 });
  const [open, setOpen] = useState(false);
  const plan = useCallback((items: PastItem[]) => planAgain(items, { EN, overrides }), [EN, overrides]);
  const start = (lines: AgainLine[]) => { setShown((s) => ({ lines, n: s.n + 1 })); setOpen(true); };
  return { plan, start, dialog: <AgainDialog key={shown.n} EN={EN} lines={shown.lines} open={open} onClose={() => setOpen(false)} /> };
}

/** Lo que solo necesita pasar por su página: un enlace que llega con los datos puestos. */
export function AgainLink({ line, className, children }: { line: ToPage; className: string; children: ReactNode }) {
  return <Link href={line.href} onClick={(e) => { if (!elsewhere(e)) keepAgain(line.href, line.data); }} className={className}>{children}</Link>;
}

/** Botón para un pedido entregado; no sale si de ese pedido ya no se vende nada. `order`: su número, donde hay varios. */
export function BuyAgainButton({ items, again, EN, order, className }: {
  items: PastItem[]; again: ReturnType<typeof useBuyAgain>; EN: boolean; order?: number | string; className: string;
}) {
  const lines = again.plan(items), [one] = lines;
  if (!canBuyAgain(lines)) return null;
  const text = <>{EN ? "Buy again" : "Comprar de nuevo"}{order != null && <span className="sr-only">{EN ? `: order ${order}` : `: pedido ${order}`}</span>}</>;
  return lines.length === 1 && one.kind === "page" // hay que mirar algo antes: se abre su página
    ? <AgainLink line={one} className={`btn ${className}`}><LinkIcon size={17}><RotateCw size={17} aria-hidden /></LinkIcon> {text}</AgainLink>
    : <button type="button" onClick={() => again.start(lines)} className={`btn ${className}`}><RotateCw size={17} aria-hidden /> {text}</button>;
}

function AgainDialog({ EN, lines, open, onClose }: { EN: boolean; lines: AgainLine[]; open: boolean; onClose: () => void }) {
  const { items: inCart, addLines } = useCart();
  const { formatPrice } = usePreferences();
  const router = useRouter();
  const [going, setGoing] = useState<string | null>(null);
  const ready = lines.filter((l) => l.kind === "cart"), rest = lines.filter((l) => l.kind !== "cart");
  const total = ready.reduce((n, { line }) => n + line.price * line.quantity, 0);

  // La ventana se queda, con su señal, hasta que llega la página nueva: si se cerrara antes, parecería que no pasó nada y un
  // segundo toque caería en lo que está detrás. La página toma su paso del historial, como en el carrito (CartDrawer).
  function leave(id: string, href: string) {
    setGoing(id);
    router.replace(href);
  }
  function pay() {
    if (going) return;
    addLines(ready.map((l) => l.line));
    leave("pay", "/checkout");
  }
  const LINK = "-my-2 inline-flex min-h-11 items-center gap-1.5 text-[13px] font-bold text-primary underline underline-offset-2";
  /** Enlace a otra página desde la ventana; si es la de un producto, se abre con los datos puestos. */
  const go = (id: string, href: string, text: string, name: string, before?: () => void) => (
    <Link href={href} aria-disabled={!!going} className={LINK} onClick={(e) => {
      if (elsewhere(e)) return;
      e.preventDefault();
      if (going) return;
      before?.();
      leave(id, href);
    }}>
      {text}{name && <span className="sr-only">: {name}</span>}{going === id && <Loader2 size={14} className="animate-spin" aria-hidden />}
    </Link>
  );
  // Brawl Stars no guarda nada que revisar: su correo se pide después de pagar.
  const withData = ready.some((l) => l.line.orderData);
  const alone = withData && (ready.some((l) => l.line.quantity > 1) || ready.length > 1);

  return (
    <Dialog open={open} onClose={onClose} title={EN ? "Buy again" : "Comprar de nuevo"} width={480} closeOnBack closeLabel={EN ? "Close" : "Cerrar"}
      footer={ready.length > 0 && <>
        <p className="flex items-baseline justify-between gap-3 text-sm text-muted">
          {EN ? "Total at today's prices" : "Total con los precios de hoy"} <strong className="whitespace-nowrap text-xl font-bold text-ink">{formatPrice(total)}</strong>
        </p>
        <button type="button" onClick={pay} aria-disabled={!!going} className="btn btn-primary mt-3 w-full">
          {going === "pay" && <Loader2 size={18} className="animate-spin" aria-hidden />}
          {EN ? "Continue to payment" : "Continuar al pago"}
          {going !== "pay" && <ArrowRight size={18} aria-hidden />}
        </button>
        {inCart.length > 0 && !going && <p className="mt-2.5 text-center text-[13px] leading-snug text-muted">{EN ? "It's added to what you already have in your cart." : "Se agrega a lo que ya tienes en tu carrito."}</p>}
      </>}>
      {ready.length > 0 && <>
        <p className="text-[15px] leading-relaxed text-muted">{withData ? (EN ? "We'll use the same details as last time. Check that they're still right." : "Usaremos los mismos datos de la vez pasada. Revisa que sigan siendo los correctos.")
          : (EN ? "After you pay, we'll ask you for access to your account." : "Después de pagar te pedimos el acceso a tu cuenta.")}</p>
        <ul className="divide-y divide-line">
          {ready.map((l, i) => (
            <Row key={i} img={l.line.img} name={`${l.line.name}${l.line.quantity > 1 ? ` ×${l.line.quantity}` : ""}`} price={formatPrice(l.line.price * l.line.quantity)}
              where={[gameNameOf(l.line), regionLabel(l.line, EN)].filter(Boolean).join(" · ")}>
              <ItemData item={l.line} EN={EN} className="mt-1" />
              {l.line.orderData && go(`${i}`, l.href, EN ? "Change my details" : "Cambiar mis datos", l.line.name, () => keepAgain(l.href, l.data))}
            </Row>
          ))}
        </ul>
        {alone && <p className="text-[13px] leading-snug text-subtle">{EN ? "If you change a product's details, you buy it separately from its page, one at a time." : "Si cambias los datos de un producto, se compra aparte, desde su página y de uno en uno."}</p>}
      </>}
      {rest.length > 0 && <>
        {ready.length > 0 && <h3 className="mt-4 border-t border-line pt-4 text-[15px] font-bold text-ink">{EN ? "Not included" : "No van incluidos"}</h3>}
        <ul className="divide-y divide-line">
          {rest.map((l, i) => l.kind === "page" ? (
            <Row key={i} img={l.product.img} name={EN ? l.product.nameEN : l.product.name} price={formatPrice(l.price, tiktokCoins(l.product.slug) > 0)} where={gameNameOf({ slug: l.item.id, tabLabel: "" })}>
              {go(`r${i}`, l.href, EN ? "Buy it from its page" : "Comprarlo desde su página", EN ? l.product.nameEN : l.product.name, () => keepAgain(l.href, l.data))}
            </Row>
          ) : (
            <Row key={i} img={l.item.image ?? ""} name={l.item.name} where={l.kind === "gone" ? (EN ? "No longer for sale" : "Ya no está a la venta")
              : (EN ? "The Fortnite shop changes every day" : "La tienda de Fortnite cambia cada día")}>
              {l.kind === "shop" && go(`r${i}`, l.href, EN ? "See today's shop" : "Ver la tienda de hoy", "")}
            </Row>
          ))}
        </ul>
      </>}
    </Dialog>
  );
}

function Row({ img, name, price, where, children }: { img: string; name: string; price?: string; where: string; children?: ReactNode }) {
  return (
    <li className="flex gap-3 py-4 last:pb-0">
      <ItemThumb item={{ img }} size={56} />
      <div className="min-w-0 flex-1">
        <div className="flex items-start justify-between gap-3">
          <p className="min-w-0 text-sm font-bold leading-snug text-ink [overflow-wrap:anywhere]">{name}</p>
          {price && <span className="flex-shrink-0 whitespace-nowrap text-[15px] font-bold text-ink">{price}</span>}
        </div>
        {where && <p className="mt-0.5 text-[13px] text-subtle">{where}</p>}
        {children}
      </div>
    </li>
  );
}
