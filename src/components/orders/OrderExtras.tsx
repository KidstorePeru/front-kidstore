"use client";
import { type ReactNode, useId, useState } from "react";
import { Check, ChevronDown, Copy, UserPlus, type LucideIcon } from "lucide-react";
import { useAuthModal } from "@/components/auth/AuthModal";
import { copyText } from "./chat/CodeCards";

/** Bloque de datos: plegado en el celular (lo primero es el chat) y siempre abierto en la computadora. */
export function Fold({ icon: Icon, title, hint, children, startOpen = false }: { icon: LucideIcon; title: string; hint?: string; children: ReactNode; startOpen?: boolean }) {
  const id = useId();
  const [open, setOpen] = useState(startOpen);
  return (
    <section className="lg:p-5">
      <h2 className="text-[15px] font-bold leading-snug text-ink lg:text-base">
        <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-controls={id} className="flex min-h-14 w-full items-center gap-3 px-4 py-2.5 text-left lg:hidden">
          <Icon size={20} aria-hidden className="flex-shrink-0 text-primary" />
          <span className="min-w-0 flex-1">{title}{hint && <span className="block truncate text-[13px] font-semibold text-muted">{hint}</span>}</span>
          <ChevronDown size={19} aria-hidden className={`flex-shrink-0 text-subtle transition-transform duration-200 ${open ? "rotate-180" : ""}`} />
        </button>
        <span className="hidden items-center gap-2 lg:flex"><Icon size={18} aria-hidden className="flex-shrink-0 text-primary" /> {title}</span>
      </h2>
      <div id={id} className={`px-4 pb-4 pt-1 lg:block lg:p-0 lg:pt-3.5 ${open ? "" : "hidden"}`}>{children}</div>
    </section>
  );
}

/** Copia el enlace del pedido. Si el navegador no deja, lo muestra para copiarlo a mano. */
export function CopyLink({ token, EN, className = "btn-secondary" }: { token: string; EN: boolean; className?: string }) {
  const [copied, setCopied] = useState(false);
  const [manual, setManual] = useState("");
  async function copy() {
    const url = `${window.location.origin}/mi-pedido?c=${encodeURIComponent(token)}`;
    if (await copyText(url)) { setCopied(true); setTimeout(() => setCopied(false), 2500); } else setManual(url);
  }
  return (
    <>
      <button type="button" onClick={copy} className={`btn w-full ${className}`}>
        {copied ? <Check size={17} aria-hidden className="text-ok" /> : <Copy size={17} aria-hidden />}
        <span aria-live="polite">{copied ? (EN ? "Link copied" : "Enlace copiado") : (EN ? "Copy my order link" : "Copiar el enlace de mi pedido")}</span>
      </button>
      {manual && <input readOnly value={manual} onFocus={(e) => e.currentTarget.select()} autoFocus aria-label={EN ? "Order link" : "Enlace del pedido"} className="field text-[13px]" />}
    </>
  );
}

/** Invitado (sin cuenta): este enlace es su única llave al pedido y al chat. */
export function SaveLink({ token, EN, guest, chat }: { token: string; EN: boolean; guest: boolean; chat: boolean }) {
  const { openModal } = useAuthModal();
  return (
    <div className="space-y-3">
      <p className="text-sm leading-relaxed text-muted">
        {guest
          ? (EN ? `You bought without an account, so this link is your access to the order${chat ? " and the chat" : ""}. We also sent it to your email. If you lose it, request it again under "Track my order" at the bottom of the site.`
                : `Compraste sin cuenta, así que este enlace es tu acceso al pedido${chat ? " y al chat" : ""}. También te lo enviamos al correo. Si lo pierdes, pídelo de nuevo en «Seguir mi pedido», al final de la web.`)
          : (EN ? "Open your order from any device with this link. Don't share it: whoever has it can see your order."
                : "Con este enlace abres tu pedido desde cualquier aparato. No lo compartas: quien lo tenga puede ver tu pedido.")}
      </p>
      <CopyLink token={token} EN={EN} />
      {guest && <>
        <button type="button" onClick={() => openModal("register")} className="btn btn-ghost w-full"><UserPlus size={17} aria-hidden /> {EN ? "Create an account with the same email" : "Crear cuenta con el mismo correo"}</button>
        <p className="text-[13px] leading-snug text-subtle">{EN ? "With an account, all your orders show up in \"My orders\"." : "Con cuenta, todos tus pedidos aparecen en «Mis pedidos»."}</p>
      </>}
    </div>
  );
}
