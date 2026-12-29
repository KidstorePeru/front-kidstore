"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { CircleAlert, Info } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { useAuthModal } from "@/components/auth/AuthModal";
import { useCart } from "@/context/CartContext";
import { usePreferences } from "@/context/PreferencesContext";
import { useT } from "@/i18n";
import type { Contact } from "@/lib/checkoutDraft";
import { dateLabel } from "@/lib/serviceHours";
import { useServiceHours } from "@/lib/useServiceHours";
import { emailHint, validEmail } from "./emailHint";
import { hasDetails } from "./itemDetails";
import { methodHint, methodsFor, PAYMENT_INFO, paysInUsd, type PaymentId } from "./payment";
import { hasTiktok } from "./tiktokCart";

export type Field = keyof Contact;
export const FORM_ID = "form-compra";
export const fieldId = (f: Field) => `compra-${f}`;

/** Campos que faltan o están mal, en el orden en que se ven. */
export function contactErrors(c: Contact): Field[] {
  const bad: Field[] = [];
  if (!c.name.trim()) bad.push("name");
  if (!validEmail(c.email)) bad.push("email");
  if (c.phone.replace(/\D/g, "").length < 6) bad.push("phone");
  return bad;
}

/** «Completa tu correo y tu teléfono»: el aviso que sale junto al botón. */
export function errorSummary(bad: Field[], EN: boolean): string {
  const names: Record<Field, string> = EN
    ? { name: "your name", email: "your email", phone: "your phone" }
    : { name: "tu nombre", email: "tu correo", phone: "tu teléfono" };
  const list = bad.map((f) => names[f]);
  const text = list.length > 1 ? `${list.slice(0, -1).join(", ")} ${EN ? "and" : "y"} ${list.at(-1)}` : list[0];
  return EN ? `Check ${text} to continue.` : `Revisa ${text} para continuar.`;
}

export default function CheckoutForm({ contact, onContact, bad, method, onMethod, proofRequired, onSubmit }: {
  contact: Contact;
  onContact: (field: Field, value: string) => void;
  /** Campos con error tras pulsar el botón. */
  bad: Field[];
  method: PaymentId;
  onMethod: (m: PaymentId) => void;
  /** Pedido con comprobante obligatorio: la captura se sube aquí, no por WhatsApp. */
  proofRequired: boolean;
  onSubmit: () => void;
}) {
  const { user, loading: authLoading } = useAuth();
  const { openModal } = useAuthModal();
  const { items } = useCart();
  const { currency, setCurrency, lang } = usePreferences();
  const t = useT();
  const EN = lang === "EN";
  const guest = !user && !authLoading;
  const onlySoles = hasTiktok(items);
  const [emailDone, setEmailDone] = useState(false); // la sugerencia sale al terminar de escribir, no a media palabra
  const hint = emailDone ? emailHint(contact.email) : null;

  // Por qué falla cada campo (vacío o mal escrito).
  const why = (f: Field) => {
    if (!contact[f].trim()) return { name: EN ? "Write your name." : "Escribe tu nombre.", email: EN ? "Write your email." : "Escribe tu correo.", phone: EN ? "Write your phone." : "Escribe tu teléfono." }[f];
    if (f === "email") return EN ? "Check it (e.g. name@gmail.com)." : "Revísalo (ej. nombre@gmail.com).";
    return EN ? "At least 6 digits." : "Mínimo 6 dígitos.";
  };

  const field = (f: Field, label: string, props: React.InputHTMLAttributes<HTMLInputElement>, help?: React.ReactNode) => {
    const error = bad.includes(f), id = fieldId(f);
    return (
      <div className="min-w-0">
        <label htmlFor={id} className="field-label">{label}</label>
        <input
          id={id} name={f} className="field scroll-mt-32" required
          value={contact[f]} onChange={(e) => onContact(f, e.target.value)}
          aria-invalid={error || undefined}
          aria-describedby={[error && `${id}-error`, help && `${id}-ayuda`].filter(Boolean).join(" ") || undefined}
          {...props}
        />
        {error && <p id={`${id}-error`} className="field-error">{why(f)}</p>}
        {help && <div id={`${id}-ayuda`} className="field-help leading-relaxed">{help}</div>}
      </div>
    );
  };

  return (
    <form id={FORM_ID} noValidate onSubmit={(e) => { e.preventDefault(); onSubmit(); }} className="space-y-5">
      <section className="panel p-5 sm:p-6" aria-labelledby="titulo-datos">
        <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
          <h2 id="titulo-datos" className="text-lg font-bold text-ink">{EN ? "Your details" : "Tus datos"}</h2>
          {guest && (
            <p className="text-sm text-muted">
              {EN ? "Have an account? " : "¿Tienes cuenta? "}
              <button type="button" onClick={() => openModal("login")} className="-my-2 py-2 font-bold text-primary underline underline-offset-2">
                {EN ? "Sign in" : "Inicia sesión"}
              </button>
            </p>
          )}
        </div>
        <p className="mt-1 text-sm leading-relaxed text-muted">
          {user ? t.checkout.prefilledNote
            : guest ? (EN ? "With an account you keep all your orders together, but you can buy without one." : "Con tu cuenta tienes todos tus pedidos juntos, pero puedes comprar sin ella.")
            : "\u00A0"}
        </p>
        <div className="mt-5 grid gap-5 sm:grid-cols-2">
          <div className="sm:col-span-2">{field("name", t.checkout.name, { type: "text", autoComplete: "name", autoCapitalize: "words", placeholder: t.checkout.namePlaceholder, enterKeyHint: "next" })}</div>
          {field("email", t.checkout.email, {
            type: "email", autoComplete: "email", inputMode: "email", autoCapitalize: "none", autoCorrect: "off", spellCheck: false,
            placeholder: t.checkout.emailPlaceholder, enterKeyHint: "next", onFocus: () => setEmailDone(false), onBlur: () => setEmailDone(true),
          }, (
            <>
              {hint && (
                <button type="button" onClick={() => { onContact("email", hint); setEmailDone(false); }}
                  className="mb-1.5 flex w-full items-start gap-2 rounded-[10px] bg-warn-soft px-3 py-2.5 text-left text-sm text-ink">
                  <CircleAlert size={18} className="mt-px flex-shrink-0 text-warn" aria-hidden />
                  <span className="min-w-0 [overflow-wrap:anywhere]">
                    {EN ? "Did you mean " : "¿Quisiste decir "}<b>{hint}</b>{EN ? "? Tap to fix it." : "? Toca para corregirlo."}
                  </span>
                </button>
              )}
              {/* El chat solo existe en los pedidos con captura (interruptor del panel); el seguimiento, en todos. */}
              {EN ? `We'll send you the link to track your order${proofRequired ? " and chat with us" : ""}: make sure it's spelled right.`
                  : `Ahí te llega el enlace para seguir tu pedido${proofRequired ? " y chatear con nosotros" : ""}: revisa que esté bien escrito.`}
            </>
          ))}
          {field("phone", t.checkout.phone, { type: "tel", autoComplete: "tel", inputMode: "tel", placeholder: "+51 999 999 999", enterKeyHint: "done" },
            EN ? "Only to contact you about this order." : "Solo para escribirte sobre este pedido.")}
        </div>
      </section>

      <section className="panel p-5 sm:p-6">
        <fieldset>
          <legend className="float-left font-readex text-lg font-bold tracking-tight text-ink">{EN ? "How do you want to pay?" : "¿Cómo quieres pagar?"}</legend>
          <div className="clear-both grid auto-cols-fr grid-flow-col gap-2.5 pt-4 sm:gap-3">
            {methodsFor(currency, onlySoles).map((id) => {
              const active = id === method, info = PAYMENT_INFO[id];
              return (
                <label key={id} className={`relative flex cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border-2 px-1 py-4 text-center sm:px-2 transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-primary ${
                  active ? "border-primary bg-primary-soft" : "border-line bg-card hover:border-line-strong hover:bg-card-hover"}`}>
                  <input type="radio" name="metodo-pago" value={id} checked={active} onChange={() => onMethod(id)} className="sr-only" />
                  <span className="flex h-11 items-center justify-center">
                    {info.logos.map((src, i) => (
                      <Image key={src} src={src} alt="" width={44} height={44}
                        className={`rounded-[10px] object-cover ${info.logos.length > 1 ? `h-8 w-8 ring-2 sm:h-10 sm:w-10 ${active ? "ring-primary-soft" : "ring-card"} ${i ? "-ml-2" : ""}` : "h-11 w-11"}`} />
                    ))}
                  </span>
                  <span className="text-[13px] font-bold leading-tight text-ink sm:text-sm">{id === "transferencia" ? (EN ? "Transfer" : "Transferencia") : info.label}</span>
                </label>
              );
            })}
          </div>
        </fieldset>
        <p className="mt-4 text-sm leading-relaxed text-muted" aria-live="polite">{methodHint(method, proofRequired, t, EN)}</p>
        {paysInUsd(method) && (
          <p className="mt-1 text-sm leading-relaxed text-muted">{EN ? "The total you see already includes those charges." : "El total que ves ya incluye esos cargos."}</p>
        )}
        {onlySoles ? <p className="mt-1 text-sm leading-relaxed text-muted">{EN ? "TikTok Coins are paid in soles only." : "Las Monedas de TikTok se pagan solo en soles."}</p>
        : <button type="button" onClick={() => setCurrency(currency === "USD" ? "PEN" : "USD")}
          className="-mb-2 mt-1 min-h-11 text-left text-sm font-semibold text-primary underline-offset-2 hover:underline">
          {currency === "USD"
            ? (EN ? "Pay in soles with Yape, Plin or transfer" : "Pagar en soles con Yape, Plin o transferencia")
            : (EN ? "Pay in dollars with PayPal or Binance" : "Pagar en dólares con PayPal o Binance")}
        </button>}
      </section>

      {items.some(hasDetails) && (
        <div className="flex gap-3 rounded-2xl bg-info-soft p-4 text-sm leading-relaxed text-ink">
          <Info size={18} className="mt-0.5 flex-shrink-0 text-info" aria-hidden />
          <p>
            <strong>{EN ? "Check your details before paying. " : "Revisa tus datos antes de pagar. "}</strong>
            {t.checkout.gameDataNote}
          </p>
        </div>
      )}
    </form>
  );
}

/** Junto al botón de pagar. En otra pestaña: así no se va de la compra. */
export function LegalNote({ className = "" }: { className?: string }) {
  const { lang } = usePreferences();
  const EN = lang === "EN";
  const rest = useServiceHours()?.rest;
  const link = "font-semibold text-primary underline underline-offset-2";
  return (
    <p className={`text-[13px] leading-relaxed text-muted ${className}`}>
      {EN ? "By placing your order you accept our " : "Al hacer tu pedido aceptas nuestros "}
      <Link href="/terms" target="_blank" className={link}>{EN ? "Terms and Conditions" : "Términos y Condiciones"}</Link>
      {EN ? " and our " : " y nuestra "}
      <Link href="/refunds" target="_blank" className={link}>{EN ? "Refund Policy" : "Política de Reembolsos"}</Link>{rest ? (EN ? `, and that we'll handle it from ${dateLabel(rest.to, true)}` : `, y que lo atenderemos desde el ${dateLabel(rest.to, false)}`) : ""}{rest && !EN ? "" : "."}
    </p>
  );
}

