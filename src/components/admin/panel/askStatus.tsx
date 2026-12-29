"use client";
// Preguntas antes de cambiar el estado de un pedido: un toque no basta para lo delicado.
import { autoConfirmNote } from "@/lib/autoOrders";
import { CLOSE_TIKTOK, CLOSED_TIKTOK, insideTiktok, isTiktok, SAW_MONEY } from "../chat/tiktok";
import { refunded, type StatusOpts } from "../chat/types";
import { WarningList } from "../chat/Warnings";
import { deliveryWarnings, hasDanger, paymentWarnings, type OrderWarning, type WarnContext } from "../priceCheck";
import { ask } from "./ask";
import { formatDate, money1 } from "./format";
import { nextLabel, paymentName, statusOf, STEP } from "./status";
import type { Order } from "./types";

const Doubts = ({ list }: { list: OrderWarning[] }) => list.length > 0 && (
  <section><h3 className="mb-2 text-sm font-bold text-ink">{hasDanger(list) ? "Esto no cuadra" : "Por revisar"}</h3><WarningList list={list} /></section>
);

/** Antes de confirmar un pago. Con algo rojo hay que marcar la casilla, igual que en el chat. `ctx`: la tienda y el tipo de
 *  cambio del día · `always`: pregunta aunque todo cuadre y no se vaya a comprar nada solo. En TikTok siempre hay que marcar
 *  que se vio el dinero: esas monedas no se pueden quitar después. */
export async function askPayment(o: Order, ctx: WarnContext, always = false): Promise<boolean> {
  const list = paymentWarnings(o, ctx), buys = autoConfirmNote(o), red = hasDanger(list), tiktok = isTiktok(o);
  if (!always && !list.length && !buys && !tiktok) return true;
  return !!(await ask({
    title: `${red ? "Revisa el pago" : "¿Confirmar el pago?"} · Pedido #${o.id}`, tone: red ? "danger" : "success", confirm: red ? "Confirmar de todos modos" : "Confirmar pago",
    check: tiktok ? `${SAW_MONEY}${red ? ", ya revisé lo que no cuadra y quiero confirmarlo igual" : ""}.` : red ? "Ya lo revisé con el cliente o con mi cuenta y quiero confirmarlo igual." : undefined, width: list.length ? 520 : undefined,
    body: (
      <>
        <p>Hazlo solo si ya viste <b className="text-ink">{money1(o.total, o.currency)}</b> en tu cuenta, por {paymentName(o.paymentMethod)}.{o.hasProof ? " La captura sola no basta: se puede editar." : ""}</p>
        <Doubts list={list} />
        {buys && <p className="whitespace-pre-line break-words rounded-xl bg-info-soft px-3.5 py-3 text-[13px] text-ink">{buys}</p>}
      </>
    ),
  }));
}

/** Pregunta antes de un cambio de estado delicado (un toque no basta). null = la persona se arrepintió.
 *  Al cancelar se puede escribir un motivo (opcional) que el cliente ve en el correo y en el chat. */
export async function askStatusChange(o: Order, to: string, ctx: WarnContext): Promise<Pick<StatusOpts, "note" | "tiktok"> | null> {
  // TikTok a medias: que no queden su sesión ni tu tarjeta. Si ya se marcó que se entró, hay que confirmarlo.
  const cut = o.status === "procesando" && isTiktok(o) && CLOSE_TIKTOK, entered = !!cut && insideTiktok(o), closed = entered ? `${CLOSED_TIKTOK}.` : undefined;
  const sent = entered ? { tiktok: { card: true, session: true } } : {};
  if (to === "cancelado") {
    const r = await ask({ title: `¿Cancelar el pedido #${o.id}?`, body: ["Al cliente le llega un aviso de que se canceló.", cut].filter(Boolean).join("\n\n"), tone: "danger", confirm: "Cancelar el pedido",
      check: closed, input: { label: "Motivo (opcional, el cliente lo verá)", max: 300 } });
    return r && { note: r.text || undefined, ...sent };
  }
  if (to === "entregado") {
    const list = deliveryWarnings(o, ctx), red = hasDanger(list), tiktok = isTiktok(o); // TikTok con captura se entrega en su chat; aquí, solo los de WhatsApp
    return (await ask({
      title: red ? `Revisa antes de entregar · Pedido #${o.id}` : `¿Marcar el pedido #${o.id} como Entregado?`, tone: red ? "danger" : "success", confirm: red ? "Marcar entregado de todos modos" : nextLabel(to),
      check: tiktok ? `Recargué la cuenta de TikTok de este pedido, quité mi tarjeta y cerré la sesión${red ? ", y ya revisé lo que no cuadra" : ""}.` : red ? "Ya lo revisé y quiero marcarlo entregado igual." : undefined, width: list.length ? 520 : undefined,
      body: <><p>Al cliente le llega un aviso de que ya lo tiene.</p><Doubts list={list} /></>,
    })) && (tiktok ? { tiktok: { account: true, card: true, session: true } } : {});
  }
  // Confirmar el pago puede comprar algo (también al volver atrás desde Cancelado).
  const buys = to === "procesando" ? autoConfirmNote(o) : "";
  const odd = to === "procesando" ? paymentWarnings(o, ctx).filter((w) => w.tone === "danger").map((w) => `• ${w.text}`) : [];
  if ((STEP[to] ?? 0) < (STEP[o.status] ?? 0)) {
    const back = o.status === "reembolsado" && `Ya le devolviste ${money1(refunded(o)?.amount ?? o.total, o.currency)}${o.refundedAt ? ` el ${formatDate(o.refundedAt)}` : ""}: sigue solo si te volvió a pagar.`;
    return (await ask({ title: `¿Regresar el pedido #${o.id} a «${statusOf(to).label}»?`, tone: "danger", confirm: "Sí, regresarlo",
      check: to === "procesando" && o.status !== "entregado" && isTiktok(o) ? `${SAW_MONEY}.` : closed,
      body: [back, `Ahora está en «${statusOf(o.status).label}». Los pedidos normalmente solo avanzan: hazlo solo para corregir un error.`, cut, odd.length > 0 && `Esto no cuadra:\n${odd.join("\n")}`, buys].filter(Boolean).join("\n\n") })) && sent;
  }
  if (to === "procesando") return (await askPayment(o, ctx, true)) ? {} : null;
  return {};
}
