// Qué hay que saber para entregar este pedido, según lo que lleva y el paso en que va.
import { CheckCheck, Hourglass, KeyRound, Link2, MonitorCheck, PackageCheck, QrCode, Star, Ticket, Undo2, Users, Zap } from "lucide-react";
import { autoIsGift, autoReadyText, autoStage, autoValid, isGiftRow, isStuck, noTimeLeft, ownerTurn, undone } from "@/lib/autoOrders";
import { refundMoney } from "@/lib/orderChat";
import { CLUB_CODE_PRODUCT, directModes, fnRegion } from "@/lib/paymentProof";
import { differentAccounts, limaDateTime, twoAccounts } from "../orderFields";
import type { NoteInfo } from "./bits";
import { isTiktok } from "./tiktok";
import { type ChatOrder, type LiveState, UNPAID } from "./types";

export const hasClub = (o: ChatOrder, live: LiveState) => !!live.club || undone(o.items).some((i) => i.slug === CLUB_CODE_PRODUCT);
/** Prueba de Discord Nitro: se entrega con un link de activación (se pega al marcar Entregado). */
export const isLinkOrder = (o: Pick<ChatOrder, "items">) => directModes(undone(o.items).map((i) => i.slug ?? "")).includes("key");

/** `access`: ver fortniteAccess en what.ts. */
export function orderNotes(o: ChatOrder, status: string, live: LiveState, linkSent: boolean, access = false): NoteInfo[] {
  const out: NoteInfo[] = [], unpaid = UNPAID.includes(status), { club, after } = live;

  if (status === "reembolsado") {
    const what = `Reembolsado${live.refund ? ` ${refundMoney(live.refund)}` : ""}${live.refund?.at ? ` el ${limaDateTime(live.refund.at)}` : ""}`;
    out.push({ id: "refund", tone: "pink", Icon: Undo2, text: `${what.replace(/\.$/, "")}.${live.note ? ` Motivo: ${live.note}` : ""}` });
  }
  if (undone(o.items).some((i) => fnRegion(i.slug) === "ua")) {
    out.push({ id: "ua", tone: "warn", Icon: MonitorCheck, act: status === "procesando",
      text: `Región Ucrania: se compra en grivnas (UAH) desde la PC, en su cuenta con región Ucrania.${undone(o.items).some((i) => fnRegion(i.slug) === "global") ? " Ojo: este pedido también lleva productos de Región Global, mira la etiqueta de cada uno." : ""}` });
  }
  if (differentAccounts(o.items)) {
    const two = twoAccounts(o.items);
    out.push({ id: "accounts", tone: two ? "warn" : "info", Icon: Users, act: two && !["entregado", "reembolsado", "cancelado"].includes(status),
      text: two ? "Productos para cuentas distintas: mira los datos de cada uno." : "Cada producto lleva sus propios datos: están junto a cada uno." });
  }

  // Club de Fortnite Global: el cliente elige activarlo con un código (se lo pegas aquí) o con su cuenta.
  if (hasClub(o, live)) {
    if (unpaid) out.push({ id: "club", tone: "gray", Icon: Ticket, text: "Club Global: al confirmar el pago, el cliente elige si lo activa él con un código o si te da su cuenta." });
    else if (status === "procesando") {
      const note: Omit<NoteInfo, "id"> = (
        club?.codeSent && club.choice === "access" ? { tone: "danger" as const, Icon: Ticket, text: "Le enviaste un código y ahora pide que lo actives tú con su cuenta. Anula primero el código en kidstoreperu.net: si no, el Club se cobra dos veces." }
        : club?.codeSent ? { tone: "ok" as const, Icon: CheckCheck, text: "Código del Club enviado: el cliente lo canjea en kidstoreperu.net. Cuando no le falte nada más, márcalo Entregado." }
        : club?.choice === "code" ? { tone: "warn" as const, Icon: Ticket, text: `Eligió activarlo él mismo: envíale el código (o pega el mensaje en la caja del chat)${o.items.every((i) => i.slug === CLUB_CODE_PRODUCT) ? " y el pedido queda Entregado" : ""}.` }
        : access ? { tone: "warn" as const, Icon: KeyRound, text: "Ya mandó su acceso: ábrelo en el chat y actívalo." }
        : club?.choice === "access" ? { tone: "info" as const, Icon: KeyRound, text: "Eligió que lo actives tú con su cuenta: espera su acceso (botón seguro)." }
        : club?.option ? { tone: "gray" as const, Icon: Hourglass, text: "Club Global: el cliente aún no elige (código o su cuenta). Si te lo pide, envíale el código igual." }
        : { tone: "info" as const, Icon: KeyRound, text: "Lleva el Club Global junto a otros productos de su cuenta: se activa con su acceso (o envíale un código si lo pide)." }
      );
      out.push({ id: "club", ...note, act: note.tone === "warn" || note.tone === "danger" });
    }
  }

  // Con el pago confirmado, el paso y sus botones están en su barra (TiktokBar.tsx).
  if (unpaid && isTiktok(o)) out.push({ id: "tiktok", tone: "info", Icon: QrCode, text: "Monedas de TikTok: mira primero el dinero en tu banco o Yape. Al confirmar, el cliente toca «Estoy listo» y tú le mandas el QR desde aquí." });

  if (isLinkOrder(o)) {
    if (linkSent) out.push({ id: "link", tone: "ok", Icon: CheckCheck, text: "Link de activación enviado: el cliente lo ve con el botón «Activar mi Nitro» y los pasos." });
    else if (status === "procesando") out.push({ id: "link", tone: "warn", Icon: Link2, act: true, text: "Prueba de Nitro: pega el link de activación en «Marcar entregado» (o solo el link en la caja del chat)." });
    else if (status === "verificar" || status === "pendiente") out.push({ id: "link", tone: "gray", Icon: Link2, text: "Prueba de Nitro: no se entra a su cuenta. Al confirmar el pago le llegan los pasos; el link lo pegas al entregar." });
  }

  if (status === "entregado") {
    const r = after.review, ask = live.reviewAsk;
    const day = (iso: string) => new Date(iso).toLocaleDateString("es-PE", { timeZone: "America/Lima", day: "numeric", month: "short" });
    // El recordatorio sale solo (una vez): se dice para no pedírsela a mano el mismo día.
    const later = after.noReview ? " · no quiso dejar reseña" : ask?.sent ? ` · se la recordamos el ${day(ask.sent)}` : ask?.at && !live.chat.problem ? ` · se la recordaremos el ${day(ask.at)}` : "";
    out.push(r ? {
      id: "review", tone: "gray", Icon: Star,
      text: <>Reseña de <b className="text-ink">{r.rating} de 5</b>{r.comment ? <>: «{r.comment}»</> : null} · {r.status === "approved" ? "publicada" : r.status === "hidden" ? "oculta" : r.status === "pending" ? "retenida: revísala en Reseñas" : "privada (no aceptó publicarla)"}</>,
    } : {
      id: "review", tone: "gray", Icon: after.received ? PackageCheck : Hourglass,
      text: (after.received ? `El cliente confirmó que lo recibió${after.noReview ? "" : " · aún sin reseña"}` : live.chat.closed ? "El cliente no confirmó la recepción · sin reseña" : live.chat.problem ? "El cliente avisó de un problema: aún no confirma que lo recibió" : "Esperando que el cliente confirme que lo recibió") + later,
    });
  }
  return out;
}

/** Las recargas y los regalos automáticos en una línea (celular; en pantallas anchas se ve la caja completa). */
export function autoNote(o: ChatOrder, status: string, now: number): NoteInfo | null {
  const stage = autoStage({ ...o, status }, now);
  if (stage && autoIsGift(o, now)) {
    const mine = o.auto?.find(ownerTurn);
    if (stage === "stuck" && mine && !o.giftOff && !o.auto?.some((r) => isStuck(r) || noTimeLeft(r, now))) return { id: "auto", act: true, Icon: Zap, tone: "warn", text: `Te toca ${mine.gift!.owner}: el regalo sale solo, no lo envíes a mano.` };
    return { id: "auto", act: true, Icon: Zap, tone: stage === "stuck" || stage === "slow" ? "warn" : "info",
      text: stage === "stuck" ? "Un regalo no salió solo: toca para ver por qué." : stage === "waiting" ? "El regalo espera las 48 h de Fortnite y sale solo: no lo envíes a mano."
        : stage === "slow" ? "El regalo está tardando: toca para ver por qué. No lo envíes a mano todavía." : "El regalo se está enviando solo: no lo envíes a mano." };
  }
  if (stage) {
    return { id: "auto", act: true, Icon: Zap, tone: stage === "running" ? "info" : "warn", text: stage === "stuck" ? "Una recarga no salió sola: toca para ver por qué." : `${stage === "slow" ? "La recarga está tardando" : "Se está recargando sola"}: no la hagas a mano.` };
  }
  if (!UNPAID.includes(status) || !o.autoReady || o.deliveredAt || o.refundedAt) return null;
  const n = autoValid(o), gift = !!o.autoTargets?.length && o.autoTargets.every(isGiftRow);
  return n ? { id: "auto", act: true, Icon: Zap, tone: "info", text: `Al confirmar el pago, ${autoReadyText(n, o.items.length, gift)}.` }
    : { id: "auto", act: true, Icon: Zap, tone: "warn", text: gift ? "No se enviará solo: toca para revisar el usuario del cliente." : "No se comprará sola: toca para revisar el dato del cliente." };
}
