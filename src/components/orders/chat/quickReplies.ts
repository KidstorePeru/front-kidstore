import type { ClubState } from "@/lib/club";
import { CLUB_CODE_PRODUCT, type DeliveryKind, type DirectMode, idNameOf, needsAccess } from "@/lib/paymentProof";

/** Respuesta rápida del cliente. Si termina en «: », le falta un dato: se pone en la caja para completarla. */
export interface QuickReply { label: string; text: string }

const q = (label: string, text: string): QuickReply => ({ label, text });
export const needsMore = (r: QuickReply) => r.text.endsWith(": ");

/** Preguntas de cada paso, para no tener que escribirlas. */
export function customerReplies({ EN, status, kind, mode, accessSent, club, problem, newProof, reason, slugs, auto = false, codeBox = false }: {
  EN: boolean; status: string; kind: DeliveryKind; mode: DirectMode | null; accessSent: boolean; club: ClubState | null; problem: boolean; newProof: boolean;
  /** Rechazado: ya se le dijo el motivo. */
  reason: boolean; slugs: string[];
  /** Su regalo de Fortnite sale solo: «ya agregué la cuenta» se comprueba con el botón de su tarjeta. */
  auto?: boolean;
  /** TikTok: tiene a la vista la casilla de su código. */
  codeBox?: boolean;
}): QuickReply[] {
  // Con varios productos no se sabe de cuál habla: pregunta general.
  const id = idNameOf(slugs[0]), one = slugs.length === 1;
  const wrong = mode === "qr" || (one && (mode === "user" || mode === "group"))
    ? (EN ? q("I got my username wrong", "I got my username wrong. The right one is: ") : q("Me equivoqué de usuario", "Me equivoqué de usuario. El correcto es: "))
    : one && mode === "uid" ? (EN ? q("I got my ID wrong", "I got my ID wrong. The right one is: ") : q(`Me equivoqué de ${id}`, `Me equivoqué de ${id}. El correcto es: `))
    : kind === "gift" ? (EN ? q("I got my username wrong", "I got my Epic username wrong. The right one is: ") : q("Me equivoqué de usuario", "Me equivoqué de usuario de Epic. El correcto es: "))
    : (EN ? q("I made a mistake", "I made a mistake in my order: ") : q("Me equivoqué en un dato", "Me equivoqué en un dato de mi pedido: "));
  const soon = EN ? q("How long will it take?", "Hi! How long will my order take?") : q("¿Cuánto falta?", "Hola, ¿cuánto falta para mi pedido?");

  const other = EN ? q("Someone else paid", "The payment was made by another person. Their name is: ") : q("Pagó otra persona", "El pago lo hizo otra persona. Su nombre es: ");

  const badCode = EN ? q("My code doesn't work", "I can't redeem my code. This is what I see: ") : q("Mi código no funciona", "No puedo canjear mi código. Me sale esto: ");

  switch (status) {
    case "payment_review":
      return [soon, wrong, other];
    case "processing":
      if (club?.option && club.choice !== "access" && !accessSent) {
        return club.codeSent
          ? [badCode,
             EN ? q("I already redeemed it", "I already redeemed my code, thanks!") : q("Ya lo canjeé", "Ya canjeé mi código, ¡gracias!")]
          : [EN ? q("When do I get my code?", "When will I get my code?") : q("¿Cuándo llega mi código?", "¿Cuándo me llega mi código?")];
      }
      if (kind === "gift" && auto) return [soon, wrong];
      if (kind === "gift") {
        return [EN ? q("I already added the bot", "I already added the bot. My Epic username is: ") : q("Ya agregué al bot", "Ya agregué al bot. Mi usuario de Epic es: "), soon, wrong];
      }
      if (needsAccess(kind)) {
        return accessSent
          ? [EN ? q("I got a code", "My verification code is: ") : q("Me llegó un código", "Mi código de verificación es: "), soon]
          : [EN ? q("Why do you need my account?", "Why do you need my account to load the order?") : q("¿Por qué piden mi cuenta?", "¿Por qué necesitan mi cuenta para cargar el pedido?"), soon, wrong];
      }
      // TikTok: aprueba desde su app. Nunca se le ofrece mandar un código: con la casilla a la vista, solo decir que no le llegó.
      if (mode === "qr" && codeBox) return [
        EN ? q("I didn't get the code", "I didn't get the TikTok code.") : q("No me llegó el código", "No me llegó el código de TikTok."),
        wrong, soon];
      if (mode === "qr" && !accessSent) return [
        EN ? q("TikTok didn't open", "TikTok didn't open when I tapped the button. This is what I see: ") : q("No se abrió TikTok", "No se abrió TikTok al tocar el botón. Me sale esto: "),
        EN ? q("I couldn't approve", "I couldn't approve on TikTok. This is what I see: ") : q("No pude aprobar", "No pude aprobar en TikTok. Me sale esto: "),
        wrong, soon];
      return [soon, wrong];
    case "rejected":
      return newProof ? [soon] : [
        ...(reason ? [] : [EN ? q("Why wasn't it confirmed?", "Why couldn't you confirm my payment?") : q("¿Por qué no se confirmó?", "¿Por qué no pudieron confirmar mi pago?")]),
        EN ? q("Give the transaction number", "The transaction number is: ") : q("Dar el n.º de operación", "El número de operación es: "), other];
    case "delivered":
      // Club con código: el pedido ya está entregado, pero lo canjea él.
      if (club?.byCode && slugs.every((s) => s === CLUB_CODE_PRODUCT)) return [badCode];
      return problem
        ? [EN ? q("I didn't get it", "I haven't received my order. My username is: ") : q("No me llegó", "No me llegó mi pedido. Mi usuario es: "),
           EN ? q("Something is missing", "Part of my order is missing: ") : q("Me falta algo", "Me falta una parte del pedido: ")]
        : [];
    case "refunded":
      return [EN ? q("I don't see the money", "I still don't see the refund in my account. When does it arrive?") : q("Aún no veo el dinero", "Aún no veo el reembolso en mi cuenta. ¿Cuándo llega?")];
    default:
      return [];
  }
}
