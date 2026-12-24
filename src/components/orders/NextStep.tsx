"use client";
import type { ReactNode } from "react";
import {
  Ban, CircleX, Clock, Gamepad2, ImagePlus, KeyRound, Lock, MessageCircle, ReceiptText, Undo2, UserPlus, type LucideIcon,
} from "lucide-react";
import { whatsappLink } from "@/config/site";
import { type OrderRefund, refundMoney } from "@/lib/orderChat";
import { type DeliveryKind, type DirectMode, accessGameName } from "@/lib/paymentProof";
import type { Tone } from "@/lib/tones";
import { CopyBox } from "./chat/CodeCards";
import StepCard, { OffHoursLine, TAGS, TextLink } from "./StepCard";

/** Enviar el acceso a la cuenta, mandar una imagen o pasar el Club a código. */
export type StepDo = "access" | "image" | "code";

export interface Step {
  icon: LucideIcon;
  tone: Tone;
  /** Le toca hacer algo a él. */
  turn: boolean;
  title: string;
  text: string;
  action?: { label: string; icon: LucideIcon; do: StepDo; green?: boolean };
  link?: { label: string; do: StepDo };
  /** Depende de que el equipo atienda: fuera de horario se dice cuándo. */
  hours?: boolean;
  extra?: ReactNode;
}

/** En qué va el pedido y la única acción que toca ahora (el Club con código y lo entregado tienen su propia tarjeta). */
export function buildStep({ EN, isNew, closed, status, note, kind, mode, accessSent, canSendAccess, refund, refundShot, newProof, clubCode }: {
  EN: boolean; isNew: boolean;
  /** Fuera del horario de atención: no se promete nada para «hoy». */
  closed: boolean; status: string; note: string | null; kind: DeliveryKind; mode: DirectMode | null; accessSent: boolean; canSendAccess: boolean;
  refund: OrderRefund | null; newProof: boolean;
  /** La captura del reembolso está en el chat. */
  refundShot: boolean;
  /** Club de Fortnite Global: puede cambiar de opinión y activarlo él mismo con un código. */
  clubCode: boolean;
}): Step | null {
  const why = note ? `${EN ? "Reason:" : "Motivo:"} ${note}${/[.!?]$/.test(note) ? "" : "."} ` : "";

  if (status === "payment_review") {
    return { icon: ReceiptText, tone: "violet", turn: false, hours: true,
      title: isNew ? (EN ? "Done! We got your order and payment proof" : "¡Listo! Recibimos tu pedido y tu comprobante") : (EN ? "We're verifying your payment" : "Estamos verificando tu pago"),
      text: (EN ? "It usually takes a few minutes during business hours. We'll let you know here and by email. You can close this page"
                  : "Suele tomar unos minutos en horario de atención. Te avisamos aquí y por correo. Puedes cerrar esta página")
        + (isNew ? (EN ? ": we emailed you its link." : ": te enviamos su enlace al correo.") : ".") };
  }
  if (status === "processing" && kind === "gift") {
    // Pases: regalo dentro del juego. Sin contraseña; el cliente agrega a un bot y Epic exige 48 h.
    return { icon: UserPlus, tone: "ok", turn: true, hours: true,
      title: EN ? "Add one of our bots as a friend" : "Agrega a uno de nuestros bots",
      text: EN ? "If you haven't yet, add KIDSTORE0001 (or any bot from the \"Add Bots\" tab) as a friend in Fortnite. After 48 h of friendship (Epic's rule) we send you the gift. " + (closed ? "If you added us earlier, we'll send it as soon as we open." : "If you added us earlier, it's today.")
               : "Si aún no lo hiciste, agrega como amigo a KIDSTORE0001 (o a cualquier bot de la pestaña «Agregar Bots») en Fortnite. Tras 48 h de amistad (regla de Epic) te enviamos el regalo. " + (closed ? "Si ya nos tenías agregados, te lo enviamos apenas abramos." : "Si ya nos tenías agregados, te llega hoy."),
      extra: <CopyBox value="KIDSTORE0001" EN={EN} label={EN ? "Copy the bot's name" : "Copiar el nombre del bot"} /> };
  }
  if (status === "processing" && kind === "uid") {
    // Sin contraseña ni acceso (UID, ID de jugador, usuario, Gamepass o grupo de Roblox, código o servidor de Discord):
    // el cliente no tiene que hacer nada.
    return { icon: Gamepad2, tone: "primary", turn: false, hours: true,
      title: mode === "group" ? (EN ? "We're sending your Robux from the group" : "Estamos enviando tus Robux desde el grupo")
        : mode === "user" ? (EN ? "We're sending your Robux to your username" : "Estamos enviando los Robux a tu usuario")
        : mode === "pass" ? (EN ? "We're buying your Gamepass" : "Estamos comprando tu Gamepass")
        : mode === "key" ? (EN ? "We're getting your activation link ready" : "Estamos preparando tu link de activación")
        : mode === "server" ? (EN ? "We're boosting your server" : "Estamos aplicando las mejoras a tu servidor")
        : mode === "mixed" ? (EN ? "We're working on your order" : "Ya estamos con tu pedido")
        : (EN ? "We're loading your top-up to your ID" : "Estamos cargando tu recarga a tu ID"),
      text: mode === "key"
        ? (EN ? "We'll leave the link here to activate your Nitro: it's valid for 24 hours, so activate it as soon as you get it. You'll need an active payment method (Discord charges US$0.99 and refunds it right away)."
              : "Te dejamos aquí el link para activar tu Nitro: vale 24 horas, así que actívalo apenas lo recibas. Necesitarás un método de pago activo (Discord te cobra 0.99 US$ y te los reembolsa de inmediato).")
        : mode === "pass"
        ? (EN ? "Keep it on sale and don't change its price until we tell you. After the purchase, Roblox credits the Robux in about 5 days."
              : "Déjalo a la venta y no le cambies el precio hasta que te avisemos. Después de la compra, Roblox te acredita los Robux en unos 5 días.")
        : mode === "mixed"
        ? (EN ? "We don't need your password. What to know about each product is in our chat message."
              : "No necesitamos tu contraseña. Lo que debes saber de cada producto está en nuestro mensaje del chat.")
        : (EN ? "We don't need your password or any access. We'll let you know here when it's done."
              : "No necesitamos tu contraseña ni ningún acceso. Te avisamos aquí cuando esté listo.") };
  }
  if (status === "processing" && !accessSent) {
    const game = accessGameName(kind);
    return { icon: KeyRound, tone: "ok", turn: true, hours: true,
      title: game ? (EN ? `Send us your ${game} account access` : `Envíanos el acceso a tu cuenta de ${game}`)
        : kind === "multi" ? (EN ? "Send us the access to each account" : "Envíanos el acceso de cada cuenta")
        : (EN ? "Send us your account access" : "Envíanos el acceso a tu cuenta"),
      text: kind === "multi"
        ? (EN ? "One for each game in your order: send them one at a time. They're encrypted and deleted when we finish."
              : "Una por cada juego de tu pedido: envíalas una por una. Van cifradas y se borran al terminar.")
        : (EN ? "We need it to load your order. It's encrypted and deleted when we finish." : "Lo necesitamos para cargar tu pedido. Va cifrado y se borra al terminar."),
      action: canSendAccess ? { label: EN ? "Send access securely" : "Enviar acceso de forma segura", icon: Lock, do: "access", green: true } : undefined,
      link: clubCode ? { label: EN ? "I'd rather activate it myself with a code" : "Mejor lo activo yo con un código", do: "code" } : undefined };
  }
  if (status === "processing") {
    return { icon: Gamepad2, tone: "primary", turn: false, hours: true,
      title: closed ? (EN ? "We have your account access" : "Ya tenemos el acceso a tu cuenta") : (EN ? "We're loading your order" : "Estamos cargando tu pedido"),
      text: EN ? "Keep your email at hand: if you get a verification code, type it in the chat." : "Ten tu correo a mano: si te llega un código de verificación, escríbelo en el chat.",
      link: canSendAccess ? { label: kind === "multi" ? (EN ? "Send the access to another account" : "Enviar el acceso de otra cuenta") : (EN ? "Send the access again" : "Volver a enviar el acceso"), do: "access" } : undefined };
  }
  if (status === "rejected") {
    return newProof
      ? { icon: ReceiptText, tone: "violet", turn: false, hours: true,
          title: EN ? "We got your new screenshot" : "Recibimos tu nueva captura",
          text: EN ? "We're checking it. We'll let you know here and by email." : "La estamos revisando. Te avisamos aquí y por correo.",
          link: { label: EN ? "Send another one" : "Enviar otra", do: "image" } }
      : { icon: CircleX, tone: "danger", turn: true,
          title: EN ? "We couldn't confirm your payment" : "No pudimos confirmar tu pago",
          text: why + (EN ? "Send another screenshot showing the amount, date and transaction number." : "Envía otra captura donde se vean el monto, la fecha y el n.º de operación."),
          action: { label: EN ? "Send another screenshot" : "Enviar otra captura", icon: ImagePlus, do: "image" } };
  }
  if (status === "cancelled") {
    return { icon: Ban, tone: "gray", turn: false,
      title: EN ? "This order was cancelled" : "Este pedido fue cancelado", text: why + (EN ? "If you have questions, message us on WhatsApp." : "Si tienes dudas, escríbenos por WhatsApp.") };
  }
  if (status === "refunded") {
    const amount = refund ? refundMoney(refund) : "";
    return { icon: Undo2, tone: "pink", turn: false,
      title: EN ? `We refunded you${amount ? ` ${amount}` : ""}` : `Te devolvimos${amount ? ` ${amount}` : " tu dinero"}`,
      text: why + (refundShot ? (EN ? "The refund screenshot is in the chat. " : "La captura del reembolso está en el chat. ") : "")
        + (EN ? "Depending on your bank or app, it may take a few minutes to show up in your account." : "Según tu banco o app, puede tardar unos minutos en verse en tu cuenta.") };
  }
  return null;
}

export default function NextStep({ step, EN, onDo, children }: { step: Step; EN: boolean; onDo: (what: StepDo) => void; children?: ReactNode }) {
  const Icon = step.action?.icon;
  const tag = step.turn ? TAGS.turn : TAGS.wait;
  return (
    <StepCard icon={step.icon} tone={step.tone} tag={EN ? tag.en : tag.es} title={step.title} text={step.text}>
      <>
        {step.extra}
        {step.action && Icon && (
          <button type="button" onClick={() => onDo(step.action!.do)} className={`btn w-full ${step.action.green ? "btn-success" : "btn-primary"}`}><Icon size={17} aria-hidden /> {step.action.label}</button>
        )}
        {step.link && <TextLink onClick={() => onDo(step.link!.do)}>{step.link.label}</TextLink>}
        {step.hours && <OffHoursLine EN={EN} />}
        {children}
      </>
    </StepCard>
  );
}

/** Pedidos sin chat (hechos antes o por WhatsApp): lo mismo, pero se coordina por WhatsApp. */
export function NoChatStep({ EN, status, note, orderId, refund }: { EN: boolean; status: string; note: string | null; orderId: number; refund: OrderRefund | null }) {
  const why = note ? `${EN ? "Reason:" : "Motivo:"} ${note} ` : "";
  const amount = refund ? refundMoney(refund) : "";
  const wa = (text: string, label: string, primary = true) => (
    <a href={whatsappLink(text)} target="_blank" rel="noopener noreferrer" className={`btn w-full ${primary ? "btn-success" : "btn-secondary"}`}><MessageCircle size={17} aria-hidden /> {label}</a>
  );
  const about = EN ? `Hi! About my KidStore order #${orderId}.` : `Hola! Sobre mi pedido #${orderId} de KidStore.`;
  const turn = EN ? TAGS.turn.en : TAGS.turn.es, wait = EN ? TAGS.wait.en : TAGS.wait.es;

  switch (status) {
    case "payment_review":
      return <StepCard icon={ReceiptText} tone="violet" tag={wait} title={EN ? "We're verifying your payment" : "Estamos verificando tu pago"}
        text={EN ? "We're checking your payment proof. It usually takes a few minutes during business hours. We'll let you know here and by email." : "Estamos revisando tu comprobante. Suele tomar unos minutos en horario de atención. Te avisaremos aquí y por correo."}><OffHoursLine EN={EN} /></StepCard>;
    case "processing":
      return <StepCard icon={MessageCircle} tone="ok" tag={turn} title={EN ? "Payment confirmed!" : "¡Pago confirmado!"}
        text={EN ? "We'll message you on WhatsApp to access your account. Keep your phone at hand: you may receive a verification code we'll ask you for."
                 : "Te escribimos por WhatsApp para entrar a tu cuenta. Ten tu celular a mano: puede llegarte un código de verificación que te pediremos."}>
        {wa(EN ? `Hi! My order #${orderId} has the payment confirmed. I'm ready for the delivery.` : `Hola! Mi pedido #${orderId} ya tiene el pago confirmado. Estoy listo para la entrega.`,
          EN ? "Coordinate delivery on WhatsApp" : "Coordinar la entrega por WhatsApp")}
        <OffHoursLine EN={EN} />
      </StepCard>;
    case "delivered":
      return <StepCard icon={Gamepad2} tone="ok" tag={wait} title={EN ? "Your order was delivered" : "Tu pedido fue entregado"} text={EN ? "All set! Thanks for shopping at KidStore." : "¡Todo listo! Gracias por comprar en KidStore."} />;
    case "rejected":
    case "cancelled":
      return <StepCard icon={CircleX} tone="danger" tag={EN ? "Order stopped" : "Pedido detenido"}
        title={status === "rejected" ? (EN ? "We couldn't confirm your payment" : "No pudimos confirmar tu pago") : (EN ? "This order was cancelled" : "Este pedido fue cancelado")}
        text={why + (EN ? "If you think this is a mistake, message us on WhatsApp and we'll look into it." : "Si crees que es un error, escríbenos por WhatsApp y lo revisamos.")}>
        {wa(about, EN ? "Message us on WhatsApp" : "Escribir por WhatsApp", false)}
      </StepCard>;
    case "refunded":
      return <StepCard icon={Undo2} tone="pink" tag={wait} title={EN ? `We refunded you${amount ? ` ${amount}` : ""}` : `Te devolvimos${amount ? ` ${amount}` : " tu dinero"}`}
        text={why + (EN ? "Depending on your bank or app, it may take a few minutes to show up in your account." : "Según tu banco o app, puede tardar unos minutos en verse en tu cuenta.")} />;
    default:
      return <StepCard icon={Clock} tone="warn" tag={turn} title={EN ? "Send us your payment proof" : "Envíanos tu comprobante de pago"}
        text={EN ? `Send it to us on WhatsApp with your order number: #${orderId}.` : `Mándanoslo por WhatsApp con tu número de pedido: #${orderId}.`}>
        {wa(EN ? `Hi! Here is the payment proof for my KidStore order #${orderId}.` : `¡Hola! Te envío el comprobante de pago de mi pedido #${orderId} de KidStore.`, EN ? "Send it on WhatsApp" : "Enviarlo por WhatsApp")}
      </StepCard>;
  }
}
