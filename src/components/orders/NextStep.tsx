"use client";
import type { ReactNode } from "react";
import {
  Ban, CircleCheck, CircleX, Clock, Gamepad2, Gift, ImagePlus, KeyRound, Loader2, Lock, MessageCircle, QrCode, ReceiptText, RotateCw, Undo2, UserPlus, type LucideIcon,
} from "lucide-react";
import { whatsappLink } from "@/config/site";
import { type OrderRefund, refundMoney } from "@/lib/orderChat";
import { type DeliveryKind, type DirectMode, accessGameName, codeLogin } from "@/lib/paymentProof";
import type { Tone } from "@/lib/tones";
import { type GiftForCustomer, giftTitle, mustAdd, tooLate } from "@/lib/giftCheck";
import { type AccessState, accountGame, accountLogin, accountProducts } from "./access";
import { CopyBox } from "./chat/CodeCards";
import StepCard, { OffHoursLine, TAGS, TextLink } from "./StepCard";
import type { NewProof } from "./useNewProof";

/** Enviar el acceso a la cuenta, mandar una imagen o pasar el Club a código. */
export type StepDo = "access" | "image" | "code";

export interface Step {
  icon: LucideIcon;
  tone: Tone;
  /** Le toca hacer algo a él. */
  turn: boolean;
  /** En vez de «No tienes que hacer nada». */
  tag?: string;
  title: string;
  text: string;
  action?: { label: string; icon: LucideIcon; do: StepDo; green?: boolean };
  link?: { label: string; do: StepDo };
  /** Depende de que el equipo atienda: fuera de horario se dice cuándo. */
  hours?: boolean;
  extra?: ReactNode;
  /** Debajo del botón. */
  below?: ReactNode;
}

/** En qué va el pedido y la única acción que toca ahora (el Club con código y lo entregado tienen su propia tarjeta). */
export function buildStep({ EN, isNew, closed, status, note, kind, mode, access, accessSent, canSendAccess, refund, refundShot, newProof, clubCode, clubSent, gifts, giftNode, bot }: {
  EN: boolean; isNew: boolean;
  /** Fuera del horario de atención: no se promete nada para «hoy». */
  closed: boolean; status: string; note: string | null; kind: DeliveryKind; mode: DirectMode | null; accessSent: boolean; canSendAccess: boolean;
  /** Cuentas que pide el pedido y cuáles faltan. */
  access: AccessState;
  refund: OrderRefund | null; newProof: boolean;
  /** La captura del reembolso está en el chat. */
  refundShot: boolean;
  /** Club de Fortnite Global: puede cambiar de opinión y activarlo él mismo con un código. */
  clubCode: boolean;
  /** El Club ya fue con un código: canjearlo le toca a él. */
  clubSent: boolean;
  /** Regalos de la tienda que salen solos (null = van a mano, como los pases) y cómo va cada uno (GiftCard). */
  gifts: GiftForCustomer[] | null; giftNode: ReactNode;
  /** Bot de Fortnite que se le propone agregar (data/fortniteBots.ts). */
  bot: string;
}): Step | null {
  const why = note ? `${EN ? "Reason:" : "Motivo:"} ${note}${/[.!?]$/.test(note) ? "" : "."} ` : "";

  if (status === "payment_review") {
    return { icon: ReceiptText, tone: "violet", turn: false, hours: true,
      title: isNew ? (EN ? "Done! We got your order and payment proof" : "¡Listo! Recibimos tu pedido y tu comprobante") : (EN ? "We're verifying your payment" : "Estamos verificando tu pago"),
      text: (EN ? "It usually takes a few minutes during business hours. We'll let you know here and by email. You can close this page"
                  : "Suele tomar unos minutos en horario de atención. Te avisamos aquí y por correo. Puedes cerrar esta página")
        + (isNew ? (EN ? ": we emailed you its link." : ": te enviamos su enlace al correo.") : ".")
        // TikTok: que ya sepa lo que viene (tiene que volver a esta página).
        + (mode !== "qr" ? "" : EN ? " Once it's confirmed, come back here with your phone at hand: you'll approve on TikTok that we sign in to load your coins. We never ask for your password."
          : " Cuando esté confirmado, vuelve aquí con tu celular a mano: aprobarás en TikTok que entremos a cargar tus monedas. Nunca te pedimos tu contraseña.") };
  }
  if (status === "processing" && kind === "gift" && gifts?.length) {
    const add = mustAdd(gifts), late = gifts.some(tooLate), turn = add || late, hands = late || gifts.some((g) => g.items.some((i) => i.state === "team"));
    const crew = clubSent ? (EN ? "Your Crew code is in the chat: you can redeem it now. " : "Tu código del Club está en el chat: ya puedes canjearlo. ") : "";
    return { icon: add ? UserPlus : Gift, tone: turn ? "warn" : "info", turn, hours: hands, extra: giftNode, title: giftTitle(gifts, EN),
      text: late ? (EN ? "Message us in the chat and we'll sort it out right there." : "Escríbenos por el chat y lo resolvemos ahí mismo.")
        : turn ? (crew || (EN ? "It's the only thing left. " : "Es lo único que falta. ")) + (EN ? "We'll let you know here and by email when your gift goes out." : "Te avisamos aquí y por correo cuando salga tu regalo.")
        : crew + (EN ? "We'll let you know here and by email when it goes out. You can close this page." : "Te avisamos aquí y por correo cuando salga. Puedes cerrar esta página.") };
  }
  if (status === "processing" && kind === "gift") {
    // Pases: regalo dentro del juego. Sin contraseña; el cliente agrega a un bot y Epic exige 48 h.
    return { icon: UserPlus, tone: "ok", turn: true, hours: true,
      title: EN ? "Add our bots as friends" : "Agrega a nuestros bots",
      text: EN ? `If you haven't yet, add ${bot}` + " and a few more from the \"Add Bots\" tab as friends in Fortnite: if one can't send it, another will. After 48 h of friendship (Epic's rule) we send you the gift. " + (closed ? "If you added us earlier, we'll send it as soon as we open." : "If you added us earlier, it's today.")
               : `Si aún no lo hiciste, agrega como amigo a ${bot}` + " y a varios más de la pestaña «Agregar Bots» en Fortnite: si uno no puede enviarlo, otro sí. Tras 48 h de amistad (regla de Epic) te enviamos el regalo. " + (closed ? "Si ya nos tenías agregados, te lo enviamos apenas abramos." : "Si ya nos tenías agregados, te llega hoy."),
      extra: <CopyBox value={bot} EN={EN} label={EN ? "Copy the bot's name" : "Copiar el nombre del bot"} /> };
  }
  if (status === "processing" && mode === "qr") {
    // Lo normal es su propia tarjeta (TiktokStep.tsx); esto se ve solo si el servidor aún no dice en qué va.
    return { icon: QrCode, tone: "primary", turn: false, hours: true,
      title: EN ? "Next: approve on TikTok" : "Lo que sigue: aprobar en TikTok",
      text: EN ? "This page will show you how. We never ask for your password. If nothing shows up in a few minutes, reload the page or message us in the chat."
               : "En esta página te saldrá cómo hacerlo. Nunca te pedimos tu contraseña. Si en unos minutos no aparece nada, recarga la página o escríbenos por el chat." };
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
  const send = { label: EN ? "Send access securely" : "Enviar acceso de forma segura", icon: Lock, do: "access", green: true } as const;
  if (status === "processing" && !accessSent && access.accounts.length > 1) {
    // Varias cuentas: le sigue tocando a él hasta que lleguen todas.
    const { accounts, open, left } = access, got = accounts.length - left;
    const next = open.length === 1 ? open[0] : null;
    return { icon: KeyRound, tone: "ok", turn: true, hours: true,
      title: next ? (EN ? `We still need the access for ${accountProducts(next, EN)}` : `Falta el acceso de ${accountProducts(next, EN)}`)
        : !got ? (EN ? "Send us the access to each account" : "Envíanos el acceso de cada cuenta")
        : left === 1 ? (EN ? "We still need the access to one account" : "Falta el acceso de una cuenta")
        : (EN ? `We still need ${left} accesses` : `Faltan ${left} accesos`),
      text: next ? codeLogin(next.game) ? (EN ? "We only need your Supercell ID email, no password. It's encrypted and deleted when we finish." : "Solo necesitamos el correo de tu Supercell ID, sin contraseña. Va cifrado y se borra al terminar.")
        : (EN ? `It's your ${accountLogin(next)} account. It's encrypted and deleted when we finish.` : `Es tu cuenta de ${accountLogin(next)}. Va cifrado y se borra al terminar.`)
        : (got ? (EN ? `We already have ${got} of ${accounts.length}. ` : `Ya tenemos ${got} de ${accounts.length}. `) : "")
          + (left === 1 ? (EN ? "It's encrypted and deleted when we finish." : "Va cifrado y se borra al terminar.")
            : (EN ? "Send them one at a time: they're encrypted and deleted when we finish." : "Envíalos uno por uno: van cifrados y se borran al terminar.")),
      // Si un acceso de antes no dice de qué producto es, no se sabe cuál falta: la lista va sin marcas.
      below: <Accounts EN={EN} access={access} sure={open.length === left} />,
      action: canSendAccess ? send : undefined };
  }
  if (status === "processing" && !accessSent) {
    const game = accessGameName(kind);
    return { icon: KeyRound, tone: "ok", turn: true, hours: true,
      title: game ? (EN ? `Send us your ${game} account access` : `Envíanos el acceso a tu cuenta de ${game}`)
        : (EN ? "Send us your account access" : "Envíanos el acceso a tu cuenta"),
      text: codeLogin(kind) ? (EN ? "We only need your Supercell ID email, no password. It's encrypted and deleted when we finish." : "Solo necesitamos el correo de tu Supercell ID, sin contraseña. Va cifrado y se borra al terminar.")
        : EN ? "We need it to load your order. It's encrypted and deleted when we finish." : "Lo necesitamos para cargar tu pedido. Va cifrado y se borra al terminar.",
      action: canSendAccess ? send : undefined,
      link: clubCode ? { label: EN ? "I'd rather activate it myself with a code" : "Mejor lo activo yo con un código", do: "code" } : undefined };
  }
  if (status === "processing") {
    const code = codeLogin(kind) || access.accounts.some((a) => codeLogin(a.game)); // el código llega siempre
    return { icon: Gamepad2, tone: "primary", turn: false, hours: true,
      tag: code && !closed ? (EN ? "Keep an eye on your email" : "Atento a tu correo") : undefined,
      title: closed ? (access.accounts.length > 1 ? (EN ? "We have the access to your accounts" : "Ya tenemos el acceso a tus cuentas") : (EN ? "We have your account access" : "Ya tenemos el acceso a tu cuenta")) : (EN ? "We're loading your order" : "Estamos cargando tu pedido"),
      text: (clubSent ? (EN ? "Your Crew code is in the chat: you can redeem it now. " : "Tu código del Club está en el chat: ya puedes canjearlo. ") : "")
        + (code ? (EN ? "Keep your email at hand: when we sign in, Supercell will send you a code. Type it in the chat as soon as you get it." : "Ten tu correo a mano: cuando entremos, Supercell te enviará un código. Escríbelo en el chat apenas te llegue.")
          : EN ? "Keep your email at hand: if you get a verification code, type it in the chat." : "Ten tu correo a mano: si te llega un código de verificación, escríbelo en el chat."),
      link: canSendAccess ? { label: access.accounts.length > 1 ? (EN ? "Send an access again" : "Volver a enviar un acceso") : (EN ? "Send the access again" : "Volver a enviar el acceso"), do: "access" } : undefined };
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

/** Las cuentas del pedido: cuál llegó y cuál falta. */
function Accounts({ EN, access, sure }: { EN: boolean; access: AccessState; sure: boolean }) {
  return (
    <ul className="divide-y divide-line border-y border-line" aria-label={EN ? "Accounts for this order" : "Cuentas de este pedido"}>
      {access.accounts.map((a) => {
        const got = sure && !access.open.includes(a);
        return (
          <li key={a.key} className="flex items-center gap-3 py-2">
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-semibold leading-snug text-ink [overflow-wrap:anywhere]">{accountProducts(a, EN)}</span>
              <span className="block text-[13px] text-muted">{accountGame(a)}</span>
            </span>
            {sure && (got
              ? <span className="flex flex-shrink-0 items-center gap-1 text-[13px] font-semibold text-ok"><CircleCheck size={16} aria-hidden /> {EN ? "Received" : "Recibido"}</span>
              : <span className="flex flex-shrink-0 items-center gap-1 text-[13px] font-semibold text-warn"><Clock size={16} aria-hidden /> {EN ? "Missing" : "Falta"}</span>)}
          </li>
        );
      })}
    </ul>
  );
}

/** Enviar la captura del pago: sale apenas la elige y aquí mismo se ve si está saliendo o si falló. */
function ProofAction({ EN, label, main, proof, onPick }: { EN: boolean; label: string; main: boolean; proof: NewProof; onPick: () => void }) {
  const { busy, error, failed } = proof;
  const sending = EN ? "Sending your screenshot…" : "Enviando tu captura…";
  return (
    <>
      <p role="status" className="sr-only">{busy ? sending : ""}</p>
      {error && !busy && (
        <div role="alert" className="flex items-center gap-3">
          {/* eslint-disable-next-line @next/next/no-img-element -- vista previa local (data URL) */}
          {failed?.preview && <img src={failed.preview} alt={EN ? "Your screenshot" : "Tu captura"} className="h-14 w-11 flex-shrink-0 rounded-lg border border-line object-cover object-top" />}
          <p className="min-w-0 flex-1 text-sm font-semibold leading-snug text-danger">{error}</p>
        </div>
      )}
      {busy ? <button type="button" disabled className="btn btn-secondary w-full disabled:opacity-100"><Loader2 size={17} aria-hidden className="animate-spin" /> {sending}</button>
        : failed ? (
          <>
            <button type="button" onClick={failed.retry} className="btn btn-primary w-full"><RotateCw size={17} aria-hidden /> {EN ? "Retry" : "Reintentar"}</button>
            <TextLink onClick={onPick}>{EN ? "Choose another screenshot" : "Elegir otra captura"}</TextLink>
          </>
        ) : main ? <button type="button" onClick={onPick} className="btn btn-primary w-full"><ImagePlus size={17} aria-hidden /> {label}</button>
        : <TextLink onClick={onPick}>{label}</TextLink>}
    </>
  );
}

export default function NextStep({ step, EN, proof, onDo, children }: { step: Step; EN: boolean; proof: NewProof; onDo: (what: StepDo) => void; children?: ReactNode }) {
  const Icon = step.action?.icon;
  const tag = step.turn ? TAGS.turn : TAGS.wait;
  const image = step.action?.do === "image" ? step.action : step.link?.do === "image" ? step.link : null;
  return (
    <StepCard icon={step.icon} tone={step.tone} tag={step.tag ?? (EN ? tag.en : tag.es)} title={step.title} text={step.text}>
      <>
        {step.extra}
        {image && <ProofAction EN={EN} label={image.label} main={image === step.action} proof={proof} onPick={() => onDo("image")} />}
        {step.action && Icon && !image && (
          <button type="button" onClick={() => onDo(step.action!.do)} className={`btn w-full ${step.action.green ? "btn-success" : "btn-primary"}`}><Icon size={17} aria-hidden /> {step.action.label}</button>
        )}
        {step.link && !image && <TextLink onClick={() => onDo(step.link!.do)}>{step.link.label}</TextLink>}
        {step.below}
        {step.hours && <OffHoursLine EN={EN} />}
        {children}
      </>
    </StepCard>
  );
}

/** Pedidos sin chat (hechos antes o por WhatsApp): lo mismo, pero se coordina por WhatsApp. */
export function NoChatStep({ EN, status, note, orderId, refund, qr }: { EN: boolean; status: string; note: string | null; orderId: number; refund: OrderRefund | null; /** TikTok: nunca se le piden códigos. */ qr: boolean }) {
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
        text={qr ? (EN ? "We'll message you on WhatsApp to arrange the delivery. We'll never ask for your password or any codes on WhatsApp." : "Te escribimos por WhatsApp para coordinar la entrega. Nunca te pediremos tu contraseña ni códigos por WhatsApp.")
          : EN ? "We'll message you on WhatsApp to access your account. Keep your phone at hand: you may receive a verification code we'll ask you for."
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
