"use client";
import { Clock, Loader2, Lock, Ticket, type LucideIcon } from "lucide-react";
import { ClubCodes, clubReady } from "./chat/CodeCards";
import StepCard, { OffHoursLine, TAGS, TextLink } from "./StepCard";

/**
 * Club de Fortnite Global, tras verificar el pago: el cliente elige cómo activarlo. Con el código, espera a que se lo
 * enviemos en el chat y luego lo canjea en kidstoreperu.net (nuestra otra web).
 */
export default function ClubStep({ EN, choice, codes, units, busy, error, canSendAccess, onChoose }: {
  EN: boolean; choice: "code" | "access" | null; /** Los que ya le enviamos. */ codes: string[]; /** Clubs del pedido: un código por cada uno. */ units: number; busy: boolean; error: string; canSendAccess: boolean;
  onChoose: (c: "code" | "access") => void;
}) {
  const err = error && <p role="alert" className="text-[13px] font-semibold text-danger">{error}</p>;

  // Ya tiene su código: lo canjea en la otra web (a cualquier hora: aquí no se habla del horario).
  if (codes.length) {
    return (
      <StepCard icon={Ticket} tone="ok" tag={EN ? TAGS.turn.en : TAGS.turn.es} title={clubReady(EN, codes.length)}
        text={EN ? "Tap the button and follow the steps on kidstoreperu.net. It's valid until it's activated. Don't share it."
                 : "Toca el botón y sigue los pasos en kidstoreperu.net. Vale hasta que se active. No lo compartas."}>
        <ClubCodes codes={codes} EN={EN} />
        {codes.length < units && <p className="text-[13px] text-muted">{EN ? `You bought ${units} Crews: the rest of your codes will arrive in this chat.` : `Compraste ${units} Clubs: lo que falta te llega por este chat.`}</p>}
        <p className="text-[13px] text-muted">{EN ? "Any problem redeeming it? Write to us in the chat." : "¿Algún problema al canjearlo? Escríbenos en el chat."}</p>
      </StepCard>
    );
  }

  // Eligió el código: todavía no lo tiene (que no parezca que ya está aquí).
  if (choice === "code") {
    return (
      <StepCard icon={Clock} tone="primary" tag={EN ? TAGS.wait.en : TAGS.wait.es} title={EN ? "We're getting your code ready" : "Estamos preparando tu código"}
        text={EN ? "It will arrive in this chat, with a button to redeem it, and we'll let you know by email. You don't need to give us your account."
                 : "Te llegará por este chat, con un botón para canjearlo, y te avisaremos por correo. No necesitas darnos tu cuenta."}>
        <OffHoursLine EN={EN} />
        {canSendAccess && <TextLink onClick={() => onChoose("access")} disabled={busy}>{EN ? "I'd rather you activate it with my account" : "Mejor actívenlo ustedes con mi cuenta"}</TextLink>}
        {err}
      </StepCard>
    );
  }

  const option = (c: "code" | "access", Icon: LucideIcon, title: string, text: string) => (
    <button type="button" onClick={() => onChoose(c)} disabled={busy || (c === "access" && !canSendAccess)}
      className="flex w-full items-start gap-3 rounded-xl border border-line bg-page p-3 text-left transition-colors hover:border-primary hover:bg-card-hover disabled:opacity-55">
      <span className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-lg bg-primary-soft text-primary">
        {busy && c === "code" ? <Loader2 size={18} aria-hidden className="animate-spin" /> : <Icon size={18} aria-hidden />}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-[15px] font-bold leading-snug text-ink">{title}</span>
        <span className="mt-0.5 block text-[13px] leading-snug text-muted">{text}</span>
      </span>
    </button>
  );
  return (
    <StepCard icon={Ticket} tone="ok" tag={EN ? TAGS.turn.en : TAGS.turn.es} title={EN ? "Choose how to activate your Fortnite Crew" : "Elige cómo activar tu Club de Fortnite"}
      text={EN ? "Your payment is confirmed. Pick one option:" : "Tu pago ya está confirmado. Elige una opción:"}>
      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-1">
        {option("code", Ticket, EN ? "I'll activate it myself" : "Lo activo yo mismo",
          EN ? "We send you a code here and you redeem it at kidstoreperu.net. You don't give us your account."
             : "Te enviamos un código aquí y lo canjeas en kidstoreperu.net. No nos das tu cuenta.")}
        {option("access", Lock, EN ? "You activate it for me" : "Actívenlo ustedes",
          EN ? "You choose how you sign in (Epic Games, Xbox, Google…) and send us your email and password securely: encrypted, deleted when we finish."
             : "Eliges con qué inicias sesión (Epic Games, Xbox, Google…) y nos envías tu correo y contraseña de forma segura: va cifrado y se borra al terminar.")}
      </div>
      {err}
    </StepCard>
  );
}
