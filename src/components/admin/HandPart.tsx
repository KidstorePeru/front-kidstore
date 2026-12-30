"use client";
// Dentro de la caja de lo automático: lo que ese mismo pedido lleva a mano. «Ya lo entregué» lo marca sin tocar lo que sale solo
// (y «Deshacer», si fue por error).
import { useState } from "react";
import { CheckCheck, Loader2, PackageCheck } from "lucide-react";
import type { ChatOrder } from "@/components/admin/AdminChat";
import { partsOf } from "@/lib/autoOrders";
import { clubGoesByCode } from "@/lib/club";
import { CLUB_CODE_PRODUCT, deliveryKind, needsAccess } from "@/lib/paymentProof";
import { undoHandOver } from "./handOver";
import { ask } from "./panel/ask";

type Item = ChatOrder["items"][number];

/** `items`: los del pedido, con el nombre del catálogo · `lead`: «No sale solo, va a mano» · `onHand`: abre la entrega (sin él no hay botón). */
export default function HandPart({ order, items, lead, onHand }: { order: ChatOrder; items: ChatOrder["items"]; lead: string; onHand?: () => void }) {
  const [busy, setBusy] = useState<number | null>(null), [error, setError] = useState("");
  const left = partsOf({ auto: order.auto, items }).flatMap((p) => (p.state === "hand" ? [p.item] : [])), done = items.filter((i) => i.done && i.itemId != null);
  if (!left.length && !done.length) return null;
  const names = (list: ChatOrder["items"]) => list.map((i) => `${i.name}${i.quantity > 1 ? ` ×${i.quantity}` : ""}`).join(", ");
  // El Club con código se marca solo al enviárselo: su botón es otro.
  const crew = clubGoesByCode(items.map((i) => i.slug ?? ""), order.clubChoice), byCode = crew && left.every((i) => i.slug === CLUB_CODE_PRODUCT);
  // Y si ya lo tiene, eso no se deshace.
  const sent = (i: Item) => i.slug === CLUB_CODE_PRODUCT && !!order.clubCodeSent && order.clubChoice !== "access";
  const row = "flex flex-wrap items-center gap-x-3 gap-y-2", btn = "btn btn-sm min-h-10 px-3 lg:min-h-9";

  async function undo(item: Item) {
    const access = needsAccess(deliveryKind([item.slug ?? ""]));
    if (!(await ask({ title: `¿Deshacer la entrega de ${names([item])}?`, confirm: "Sí, deshacer",
      body: `Vuelve a quedar por entregar y se lo decimos al cliente por el chat. Las capturas que ya le llegaron no se borran.${access ? " Si te había enviado el acceso a su cuenta, se borró al marcarlo: se lo pedimos otra vez." : ""}` }))) return;
    setBusy(item.itemId!); setError("");
    const r = await undoHandOver(order.dbId, [item.itemId!]);
    setBusy(null);
    if (r.error) setError(r.error);
  }
  return (
    <>
      {left.length > 0 && (
        <div className={row}>
          <p className="min-w-0 break-words">{lead}: <b className="text-ink">{names(left)}</b>.</p>
          {onHand && !byCode && <button type="button" onClick={onHand} className={`${btn} btn-success`}><PackageCheck size={16} aria-hidden /> Ya lo entregué</button>}
        </div>
      )}
      {done.map((i) => (
        <div key={i.itemId} className={row}>
          <p className="flex min-w-0 items-start gap-1.5"><CheckCheck size={16} aria-hidden className="mt-px flex-shrink-0 text-ok" /><span className="min-w-0 break-words">Ya entregaste: <b className="text-ink">{names([i])}</b>.</span></p>
          {!sent(i) && <button type="button" disabled={busy !== null} onClick={() => void undo(i)} aria-label={`Deshacer la entrega de ${names([i])}`} className={`${btn} btn-ghost`}>{busy === i.itemId && <Loader2 size={14} className="animate-spin" aria-hidden />} Deshacer</button>}
        </div>
      ))}
      {error && <p role="alert" className="font-semibold text-danger">{error}</p>}
    </>
  );
}
