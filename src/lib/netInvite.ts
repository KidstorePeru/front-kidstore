// Invitación a la web automática (kidstoreperu.net) después de entregar un regalo de la tienda de Fortnite.
// Datos en los que se basan los textos (comprobados el 22 dic 2026; si algo cambia, corrígelos también en
// admin/quickReplies.ts «Otro regalo» y en el back: emails/templates.js → netInvite):
//  - las dos webs usan los MISMOS bots (KidStore0001 al 0020): quien recibió un regalo aquí no espera otra vez las 48 h;
//  - mismo precio: S/ 1.30 por cada 100 pavos (100 KidCoins) pagando con Yape, Plin o banco;
//  - con saldo cargado, el regalo llega normalmente en 1 a 5 minutos, a cualquier hora.
import type { ChatDeliveryState, ChatInfo, ChatMessage } from "./orderChat";

/**
 * ¿Se le muestra? Solo cuando ya no le queda nada pendiente con este pedido: confirmó que lo recibió (o pasaron las
 * 48 h y no escribió nada tras la entrega), nunca hubo un problema (ni el equipo tuvo que reabrir el chat) y, si dejó
 * reseña, fue buena (4 o 5 estrellas).
 */
export function showNetInvite({ shopGift, status, chat, delivery, messages }: {
  shopGift: boolean; status: string; chat: ChatInfo; delivery: ChatDeliveryState; messages: Pick<ChatMessage, "from" | "kind" | "status">[];
}): boolean {
  if (!shopGift || status !== "delivered" || chat.state === "open") return false;
  if (messages.some((m) => m.kind === "status" && (m.status === "problem" || m.status === "chat_open"))) return false;
  if (!delivery.received) {
    if (chat.closed !== "timeout") return false;
    // Escribió después de la entrega sin confirmar: puede ser un reclamo («no me llegó»).
    const deliveredAt = messages.map((m) => m.kind === "status" && m.status === "delivered").lastIndexOf(true);
    if (messages.slice(deliveredAt + 1).some((m) => m.from === "customer" && m.kind !== "status")) return false;
  }
  return !delivery.review || delivery.review.rating >= 4;
}

export const NET_INVITE = {
  ES: {
    title: "Tu próximo regalo, en nuestra web automática",
    text: "En KidStorePeru.net eliges y un bot te lo envía solo, a cualquier hora: con saldo cargado, normalmente en 1 a 5 minutos. Pagando con Yape, Plin o banco peruano cuesta lo mismo que aquí.",
    friend: "Si sigues siendo amigo del bot que te envió este regalo, no esperas las 48 h otra vez.",
    cta: "Ver la tienda de hoy",
    note: "Creas una cuenta gratis con tu mismo usuario de Epic y recargas KidCoins (1 KidCoin = 1 pavo). Ahí tampoco te pedimos la contraseña de Epic.",
  },
  EN: {
    title: "Your next gift, on our automatic store",
    text: "On KidStorePeru.net you pick it and a bot sends it on its own, at any hour: with your balance loaded, usually in 1 to 5 minutes. Paying with Yape, Plin or a Peruvian bank, it costs the same as here.",
    friend: "If you're still friends with the bot that sent this gift, you won't have to wait 48 h again.",
    cta: "See today's shop",
    note: "Create a free account with the same Epic username and top up KidCoins (1 KidCoin = 1 V-Buck). We don't ask for your Epic password there either.",
  },
};
