// Invitación a la web automática (kidstoreperu.net) después de entregar regalos de la tienda, pavos, paquetes o Club de
// Fortnite. Datos en los que se basan los textos (comprobados el 22 dic 2026; si algo cambia, corrígelos también en
// admin/quickReplies.ts «done-net» y en el back: emails/templates.js → netInvite):
//  - regalos: las dos webs usan los MISMOS bots (KidStore0001 al 0030; del 0021 en adelante, desde el 27 dic 2026), así que quien recibió uno aquí no espera otra
//    vez las 48 h; mismo precio (S/ 1.30 por cada 100 pavos = 100 KidCoins) pagando con Yape, Plin o banco; con saldo
//    cargado llegan normalmente en 1 a 5 minutos, a cualquier hora;
//  - pavos y packs: van directo a su cuenta de Epic, que conecta con un código de un solo uso (sin contraseña ni 48 h).
//    Las cantidades y los precios NO son los mismos que aquí. Cada pack se puede tener una sola vez por cuenta;
//  - Club: 1 mes, cualquier región y sin Xbox. Si compra otro con uno activo, PIERDE EL NUEVO y no hay reembolso: por eso
//    siempre se le dice que espere a que termine el que acaba de recibir.
import type { ChatDeliveryState, ChatInfo, ChatMessage } from "./orderChat";
import type { NetInviteKind } from "./paymentProof";

/**
 * ¿Se le muestra? Solo cuando ya no le queda nada pendiente con este pedido: confirmó que lo recibió (o pasaron las
 * 48 h y no escribió nada tras la entrega), nunca hubo un problema (ni el equipo tuvo que reabrir el chat) y, si dejó
 * reseña, fue buena (4 o 5 estrellas). `codePending`: se activa el Club con un código; mientras no confirme, puede
 * no haberlo canjeado y no se le invita a comprar otro. Mismo criterio en el correo (back: lib/netInvite.js).
 */
export function showNetInvite({ invite, codePending = false, status, chat, delivery, messages }: {
  invite: NetInviteKind | null; codePending?: boolean; status: string; chat: ChatInfo; delivery: ChatDeliveryState; messages: Pick<ChatMessage, "from" | "kind" | "status">[];
}): boolean {
  if (!invite || status !== "delivered" || chat.state === "open") return false;
  if (messages.some((m) => m.kind === "status" && (m.status === "problem" || m.status === "chat_open"))) return false;
  if (!delivery.received) {
    if (codePending || chat.closed !== "timeout") return false;
    // Escribió después de la entrega sin confirmar: puede ser un reclamo («no me llegó»).
    const deliveredAt = messages.map((m) => m.kind === "status" && m.status === "delivered").lastIndexOf(true);
    if (messages.slice(deliveredAt + 1).some((m) => m.from === "customer" && m.kind !== "status")) return false;
  }
  return !delivery.review || delivery.review.rating >= 4;
}

interface NetInviteText { title: string; text: string; point: string; cta: string; note: string }

/** Página de kidstoreperu.net y nombre de la campaña (para sus estadísticas). */
export const NET_INVITE_LINK: Record<NetInviteKind, { path: string; campaign: string }> = {
  gift: { path: "/store", campaign: "pedido-entregado" },
  pavos: { path: "/pavos", campaign: "pedido-entregado-pavos" },
  packs: { path: "/packs", campaign: "pedido-entregado-packs" },
  club: { path: "/club", campaign: "pedido-entregado-club" },
};

export const NET_INVITE: Record<"ES" | "EN", Record<NetInviteKind, NetInviteText>> = {
  ES: {
    gift: {
      title: "Tu próximo regalo, en nuestra web automática",
      text: "En KidStorePeru.net eliges y un bot te lo envía solo, a cualquier hora: con saldo cargado, normalmente en 1 a 5 minutos. Pagando con Yape, Plin o banco peruano cuesta lo mismo que aquí.",
      point: "Si sigues siendo amigo del bot que te envió este regalo, no esperas las 48 h otra vez.",
      cta: "Ver la tienda de hoy",
      note: "Creas una cuenta gratis con tu mismo usuario de Epic y recargas KidCoins (1 KidCoin = 1 pavo). Ahí tampoco te pedimos la contraseña de Epic.",
    },
    pavos: {
      title: "Tus próximos pavos, en nuestra web automática",
      text: "En KidStorePeru.net, con saldo cargado, los compras a cualquier hora y llegan directo a tu cuenta de Epic. La conectas tú con un código de Epic: toma un par de minutos.",
      point: "No tienes que darnos tu contraseña.",
      cta: "Ver los pavos",
      note: "Creas una cuenta gratis y pagas con KidCoins, el saldo de esa web. Las cantidades y los precios pueden ser distintos a los de aquí.",
    },
    packs: {
      title: "Tu próximo paquete, en nuestra web automática",
      text: "En KidStorePeru.net, con saldo cargado, lo compras a cualquier hora y llega directo a tu cuenta de Epic. La conectas tú con un código de Epic: toma un par de minutos.",
      point: "No tienes que darnos tu contraseña.",
      cta: "Ver los paquetes",
      note: "Creas una cuenta gratis y pagas con KidCoins, el saldo de esa web. Los paquetes y los precios pueden ser distintos a los de aquí. Cada paquete se puede tener una sola vez por cuenta.",
    },
    club: {
      title: "Cuando termine tu Club, renuévalo tú mismo",
      text: "En KidStorePeru.net, nuestra web automática, con saldo cargado lo activas en tu cuenta de Epic a cualquier hora. La conectas tú con un código de Epic, sin darnos tu contraseña.",
      point: "Espera a que termine el que tienes ahora: si compras otro antes, pierdes el nuevo y no hay reembolso.",
      cta: "Ver el Club",
      note: "Funciona en cualquier región y sin Xbox. Creas una cuenta gratis y pagas con KidCoins, el saldo de esa web.",
    },
  },
  EN: {
    gift: {
      title: "Your next gift, on our automatic store",
      text: "On KidStorePeru.net you pick it and a bot sends it on its own, at any hour: with your balance loaded, usually in 1 to 5 minutes. Paying with Yape, Plin or a Peruvian bank, it costs the same as here.",
      point: "If you're still friends with the bot that sent this gift, you won't have to wait 48 h again.",
      cta: "See today's shop",
      note: "Create a free account with the same Epic username and top up KidCoins (1 KidCoin = 1 V-Buck). We don't ask for your Epic password there either.",
    },
    pavos: {
      title: "Your next V-Bucks, on our automatic store",
      text: "On KidStorePeru.net, once your balance is loaded, you can buy them at any hour and they go straight to your Epic account. You connect it yourself with a code from Epic: it takes a couple of minutes.",
      point: "You don't have to give us your password.",
      cta: "See V-Bucks",
      note: "Create a free account and pay with KidCoins, that store's balance. Amounts and prices may differ from the ones here.",
    },
    packs: {
      title: "Your next bundle, on our automatic store",
      text: "On KidStorePeru.net, once your balance is loaded, you can buy it at any hour and it goes straight to your Epic account. You connect it yourself with a code from Epic: it takes a couple of minutes.",
      point: "You don't have to give us your password.",
      cta: "See bundles",
      note: "Create a free account and pay with KidCoins, that store's balance. Bundles and prices may differ from the ones here. Each bundle can only be owned once per account.",
    },
    club: {
      title: "When your Crew ends, renew it yourself",
      text: "On KidStorePeru.net, our automatic store, once your balance is loaded you activate it on your Epic account at any hour. You connect it yourself with a code from Epic, without giving us your password.",
      point: "Wait until your current one ends: if you buy another before that, you lose the new one and there's no refund.",
      cta: "See the Crew",
      note: "Works in any region, no Xbox needed. Create a free account and pay with KidCoins, that store's balance.",
    },
  },
};
