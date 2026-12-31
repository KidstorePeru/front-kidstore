"use client";
import Link from "next/link";
import { ArrowRight, MessageCircle, PackageSearch, UserPlus } from "lucide-react";
import { LinkIcon } from "@/components/ui/LinkPending";
import { whatsappLink } from "@/config/site";
import { hoursText, hourText, openingLabel } from "@/lib/serviceHours";
import { useServiceHours } from "@/lib/useServiceHours";

/** «Abierto ahora» o cuándo abrimos, con el horario real. */
export function OpenNow({ EN, className = "" }: { EN: boolean; className?: string }) {
  const hours = useServiceHours();
  if (!hours) return null;
  return (
    <span className={`inline-flex items-center gap-2 text-[13px] font-bold ${hours.open ? "text-ok" : "text-warn"} ${className}`}>
      <span aria-hidden className="h-2 w-2 flex-shrink-0 rounded-full bg-current" />
      {hours.open ? (EN ? "Open now" : "Abierto ahora") + (hours.soon ? (EN ? ` · today until ${hourText(hours.soon.from, true)}` : ` · hoy hasta las ${hourText(hours.soon.from, false)}`) : "") : (EN ? `Closed now · we open ${openingLabel(hours.next, true)}` : `Cerrado ahora · abrimos ${openingLabel(hours.next, false)}`)}
    </span>
  );
}

export default function HelpBand({ EN, loggedIn }: { EN: boolean; loggedIn: boolean }) {
  return (
    <div className="mx-auto max-w-[1400px] px-4 pb-14 lg:px-6 lg:pb-20">
      <section className="season-section season-grid grid gap-4 lg:grid-cols-2" aria-label={EN ? "Your order and help" : "Tu pedido y ayuda"}>
        <div className="panel flex flex-col p-5 sm:p-7">
          <h2 className="text-lg font-semibold text-ink sm:text-xl">
            {loggedIn ? (EN ? "Your orders and chats, in one place" : "Tus pedidos y chats, en un solo lugar") : (EN ? "Already ordered?" : "¿Ya hiciste un pedido?")}
          </h2>
          <p className="mt-1.5 max-w-[520px] text-[15px] leading-relaxed text-muted">
            {loggedIn
              ? (EN ? "Check the status of each order and talk to us from your profile." : "Revisa el estado de cada pedido y escríbenos desde tu perfil.")
              : (EN ? "Use the link we emailed you, or ask for it again with your email. With an account, all your orders are saved."
                    : "Usa el enlace que te enviamos al correo, o pídelo de nuevo con tu correo. Con una cuenta, todos tus pedidos quedan guardados.")}
          </p>
          <div className="mt-auto flex flex-wrap gap-3 pt-5">
            {loggedIn ? (
              <Link href="/profile?tab=pedidos" className="btn btn-primary">{EN ? "My orders" : "Mis pedidos"} <LinkIcon size={17}><ArrowRight size={17} aria-hidden /></LinkIcon></Link>
            ) : (
              <>
                <Link href="/mi-pedido" className="btn btn-primary"><LinkIcon size={18}><PackageSearch size={18} aria-hidden /></LinkIcon> {EN ? "Track my order" : "Seguir mi pedido"}</Link>
                <Link href="/register" className="btn btn-secondary"><LinkIcon size={18}><UserPlus size={18} aria-hidden /></LinkIcon> {EN ? "Create account" : "Crear cuenta"}</Link>
              </>
            )}
          </div>
        </div>
        <div className="panel flex flex-col p-5 sm:p-7">
          <h2 className="text-lg font-semibold text-ink sm:text-xl">{EN ? "Need a hand?" : "¿Necesitas ayuda?"}</h2>
          <p className="mt-1.5 text-[15px] leading-relaxed text-muted">
            {EN ? "Write to us before, during or after your purchase." : "Escríbenos antes, durante o después de tu compra."}
          </p>
          <div className="mt-3 min-h-[42px]">
            <OpenNow EN={EN} />
            <p className="mt-1 text-[13px] text-subtle">{hoursText(EN)}</p>
          </div>
          <div className="mt-auto flex flex-wrap gap-3 pt-5">
            <a href={whatsappLink()} target="_blank" rel="noopener noreferrer" className="btn btn-secondary"><MessageCircle size={18} aria-hidden /> {EN ? "Message us on WhatsApp" : "Escríbenos por WhatsApp"}</a>
            <Link href="/faq" className="btn btn-ghost">{EN ? "Common questions" : "Preguntas frecuentes"}</Link>
          </div>
        </div>
      </section>
    </div>
  );
}
