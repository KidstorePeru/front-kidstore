"use client";
import { useId, useState } from "react";
import Link from "next/link";
import { ChevronRight, Loader2, Mail, MailCheck, MessageCircle, PackageSearch, UserRound } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { whatsappLink } from "@/config/site";
import { api } from "@/lib/api";

/**
 * Sin enlace (o con uno que no existe): el cliente pide que le reenviemos los enlaces de sus pedidos a su correo.
 * La respuesta es la misma exista o no el correo (no revela quién compró).
 */
export default function FindOrder({ EN, notFound }: { EN: boolean; notFound: boolean }) {
  const { user } = useAuth();
  const id = useId();
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState("");
  const [error, setError] = useState("");

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const to = email.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to)) { setError(EN ? "Enter a valid email, like you@email.com." : "Escribe un correo válido, como tucorreo@gmail.com."); return; }
    setBusy(true); setError("");
    const { data, error: err } = await api<{ success: boolean }>("/orders/track/resend", { method: "POST", body: JSON.stringify({ email: to, lang: EN ? "EN" : "ES" }) });
    setBusy(false);
    if (data?.success) setSent(to);
    else setError(err || (EN ? "Something went wrong. Try again." : "Algo salió mal. Inténtalo de nuevo."));
  }

  const row = "flex min-h-14 items-center gap-3 px-4 py-3 text-sm font-semibold text-ink transition-colors hover:bg-card-hover sm:px-5";
  return (
    <div className="mx-auto w-full max-w-[520px]">
      <div className="text-center">
        <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-primary-soft text-primary"><PackageSearch size={32} strokeWidth={1.8} aria-hidden /></span>
        <h1 className="mt-4 text-[26px] font-bold leading-tight text-ink sm:text-[32px]">
          {notFound ? (EN ? "We couldn't find this order" : "No encontramos este pedido") : (EN ? "Track your order" : "Sigue tu pedido")}
        </h1>
        <p className="mx-auto mt-2 max-w-[42ch] text-[15px] leading-relaxed text-muted">
          {notFound ? (EN ? "The link is incomplete or no longer valid. Enter the email you used to buy and we'll send you the right one." : "El enlace está incompleto o ya no vale. Escribe el correo con el que compraste y te enviamos el correcto.")
            : (EN ? "Enter the email you used to buy and we'll send you the link to each of your orders: status, chat and delivery." : "Escribe el correo con el que compraste y te enviamos el enlace de tus pedidos: estado, chat y entrega.")}
        </p>
      </div>

      <div className="panel mt-6 p-4 sm:p-5">
        {sent ? (
          <div role="status" className="flex flex-col items-center py-2 text-center">
            <span className="flex h-12 w-12 items-center justify-center rounded-full bg-ok-soft text-ok"><MailCheck size={24} aria-hidden /></span>
            <p className="mt-3 text-[17px] font-bold text-ink">{EN ? "Check your email" : "Revisa tu correo"}</p>
            <p className="mt-1 text-sm leading-relaxed text-muted [overflow-wrap:anywhere]">
              {EN ? <>If there are orders with <strong className="text-ink">{sent}</strong>, you&apos;ll get a message within a few minutes. Also check your Spam or Promotions folder.</>
                  : <>Si hay pedidos con <strong className="text-ink">{sent}</strong>, te llegará un mensaje en unos minutos. Revisa también la carpeta de Spam o Promociones.</>}
            </p>
            <button type="button" onClick={() => { setSent(""); setEmail(""); }} className="btn btn-ghost mt-3">{EN ? "Try another email" : "Probar con otro correo"}</button>
          </div>
        ) : (
          <form onSubmit={submit} noValidate>
            <label htmlFor={id} className="field-label">{EN ? "Email you used to buy" : "Correo con el que compraste"}</label>
            <input id={id} type="email" inputMode="email" autoComplete="email" autoCapitalize="none" spellCheck={false} maxLength={200} value={email}
              onChange={(e) => { setEmail(e.target.value); setError(""); }} placeholder={EN ? "you@email.com" : "tucorreo@gmail.com"}
              aria-invalid={!!error} aria-describedby={error ? `${id}-e` : undefined} className="field" />
            {error && <p id={`${id}-e`} role="alert" className="field-error">{error}</p>}
            <button type="submit" disabled={busy} className="btn btn-primary btn-lg mt-3.5 w-full">
              {busy ? <Loader2 size={18} aria-hidden className="animate-spin" /> : <Mail size={18} aria-hidden />} {EN ? "Email me my order links" : "Enviarme los enlaces"}
            </button>
          </form>
        )}
      </div>

      <div className="panel mt-3 divide-y divide-line overflow-hidden">
        {user && (
          <Link href="/profile?tab=pedidos" className={row}>
            <UserRound size={19} aria-hidden className="flex-shrink-0 text-primary" /> <span className="flex-1">{EN ? "See all my orders in my account" : "Ver todos mis pedidos en mi cuenta"}</span> <ChevronRight size={18} aria-hidden className="text-subtle" />
          </Link>
        )}
        <a href={whatsappLink(EN ? "Hi! I can't find my KidStore order." : "Hola! No encuentro mi pedido de KidStore.")} target="_blank" rel="noopener noreferrer" className={row}>
          <MessageCircle size={19} aria-hidden className="flex-shrink-0 text-ok" /> <span className="flex-1">{EN ? "Still can't find it? Message us on WhatsApp" : "¿Sigues sin encontrarlo? Escríbenos por WhatsApp"}</span> <ChevronRight size={18} aria-hidden className="text-subtle" />
        </a>
      </div>
    </div>
  );
}
