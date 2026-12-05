"use client";
// Piezas comunes de las páginas de compra de Fortnite (pavos, paquetes y pases), hechas con la
// plantilla de compra (components/purchase/PurchaseKit):
//   FortniteTabs       → pestañas de Fortnite (fijas arriba).
//   FortniteCrumbs     → Inicio › Fortnite › <pestaña>.
//   FortniteHeader     → título y una línea de lo más importante.
//   AccessNotice       → cómo se envía el acceso a la cuenta (chat seguro o WhatsApp).
//   GiftNotice         → pases: van como regalo (el cliente agrega un bot; 48 h; sin contraseña).
//   BotList            → IDs de nuestros bots para copiar.
//   PlatformChips      → con qué inicias sesión en Fortnite.
import { useEffect, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { Check, ChevronDown, ChevronRight, Copy, Gift, Lock, MessageCircle } from "lucide-react";
import { FORTNITE_BOTS } from "@/data/fortniteBots";
import { ALL_PLATFORMS, PlatformIcon, fortniteTabHref } from "@/components/game/FortniteProductClient";
import { ChoiceChips } from "@/components/purchase/PurchaseKit";

export function FortniteTabs({ tabs, active }: { tabs: { id: string; label: string }[]; active: string }) {
  // En el celular no caben todas: se desplaza la barra para que se vea la pestaña activa.
  const barRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const bar = barRef.current;
    const tab = bar?.querySelector<HTMLElement>("[data-active]");
    if (bar && tab && bar.scrollWidth > bar.clientWidth) {
      bar.scrollLeft = tab.offsetLeft - (bar.clientWidth - tab.offsetWidth) / 2;
    }
  }, [active]);
  return (
    <div className="sticky top-[66px] md:top-[107px] z-30 w-full"
      style={{ background:"var(--navbar-bg)", backdropFilter:"blur(16px)", WebkitBackdropFilter:"blur(16px)", borderBottom:"1px solid var(--border)" }}>
      <div ref={barRef} className="relative max-w-[1200px] mx-auto px-4 lg:px-8 flex overflow-x-auto" style={{ scrollbarWidth:"none" }}>
        {/* Centradas cuando caben; si no, se desplazan (justify-center cortaría la primera). */}
        <span className="flex-1" aria-hidden />
        {tabs.map((tab) => (
          <Link key={tab.id} href={fortniteTabHref(tab.id)} data-active={tab.id === active ? "" : undefined}
            className="flex-shrink-0 px-5 py-4 text-sm font-semibold relative whitespace-nowrap"
            style={{ color: tab.id === active ? "var(--primary)" : "var(--text-muted)" }}>
            {tab.label}
            {tab.id === active && <span className="absolute bottom-0 left-3 right-3 h-[2px] rounded-full" style={{ background:"var(--primary)" }} />}
          </Link>
        ))}
        <span className="flex-1" aria-hidden />
      </div>
    </div>
  );
}

export function FortniteCrumbs({ EN, label }: { EN: boolean; label: string }) {
  return (
    <nav aria-label="breadcrumb" className="flex items-center gap-1.5 text-xs mb-4 flex-wrap" style={{ color:"var(--text-subtle)" }}>
      <Link href="/" className="hover:underline">{EN ? "Home" : "Inicio"}</Link><ChevronRight size={12} />
      <Link href="/games/fortnite" className="hover:underline">Fortnite</Link><ChevronRight size={12} />
      <span style={{ color:"var(--text-muted)" }}>{label}</span>
    </nav>
  );
}

export function FortniteHeader({ title, line }: { title: string; line: string }) {
  return (
    <header className="mb-6">
      <h1 className="text-2xl sm:text-3xl font-extrabold" style={{ color:"var(--text)" }}>{title}</h1>
      <p className="text-sm mt-1" style={{ color:"var(--text-muted)" }}>{line}</p>
    </header>
  );
}

function NoticeBox({ color, icon, title, children }: { color: string; icon: ReactNode; title: string; children: ReactNode }) {
  return (
    <div className="mt-5 flex items-start gap-3 rounded-xl p-4"
      style={{ background:`color-mix(in srgb, ${color} 9%, transparent)`, border:`1px solid color-mix(in srgb, ${color} 45%, transparent)` }}>
      <span className="w-9 h-9 rounded-full flex items-center justify-center flex-shrink-0" style={{ background:color, color:"#fff" }}>{icon}</span>
      <div className="text-sm leading-relaxed" style={{ color:"var(--text)" }}>
        <p className="font-bold">{title}</p>
        <div className="mt-0.5" style={{ color:"var(--text-muted)" }}>{children}</div>
      </div>
    </div>
  );
}

/** Cómo se envía el acceso a la cuenta. Con el chat del pedido encendido: botón seguro; si no, WhatsApp. */
export function AccessNotice({ viaChat, EN, account = "epic" }: { viaChat: boolean; EN: boolean; account?: "epic" | "xbox" }) {
  const xbox = account === "xbox";
  if (viaChat) {
    return (
      <NoticeBox color="#059669" icon={<Lock size={17} />}
        title={EN ? (xbox ? "Your Xbox account access, sent securely" : "Your account access, sent securely")
                  : (xbox ? "El acceso a tu cuenta de Xbox, de forma segura" : "El acceso a tu cuenta, de forma segura")}>
        {EN
          ? "Don't type it here. After paying and uploading your payment screenshot, your order chat opens: send us the access there with the secure button (it's encrypted and deleted when we finish). If you get a verification code, send it in the same chat."
          : "No lo escribas aquí. Después de pagar y subir la captura del pago se abre el chat de tu pedido: ahí nos envías el acceso con el botón seguro (va cifrado y se borra al terminar). Si te llega un código de verificación, lo mandas por el mismo chat."}
      </NoticeBox>
    );
  }
  return (
    <NoticeBox color="#25D366" icon={<MessageCircle size={18} />}
      title={EN ? "Your details are sent on WhatsApp" : "Tus datos se envían por WhatsApp"}>
      {EN
        ? `After paying, we'll ask for your ${xbox ? "Xbox " : ""}account access on WhatsApp. Many accounts have two-step verification, so we'll ask you for the code you receive. Never type your password on the website.`
        : `Después de pagar te pedimos el acceso a tu cuenta${xbox ? " de Xbox" : ""} por WhatsApp. Muchas cuentas tienen verificación en dos pasos, así que te pediremos el código que te llegue. Nunca escribas tu contraseña en la web.`}
    </NoticeBox>
  );
}

/** Pases: se entregan como regalo dentro de Fortnite (no se pide contraseña). */
export function GiftNotice({ viaChat, EN }: { viaChat: boolean; EN: boolean }) {
  return (
    <NoticeBox color="#2563EB" icon={<Gift size={17} />}
      title={EN ? "Sent as a gift — we don't need your password" : "Llega como regalo: no necesitamos tu contraseña"}>
      <p>
        {EN
          ? "Epic Games requires 48 hours of friendship before sending gifts. If you added one of our bots more than 48 h ago, delivery is immediate; if not, add one now (the 48 h start when you add it)."
          : "Epic Games exige 48 horas de amistad antes de enviar regalos. Si agregaste a uno de nuestros bots hace más de 48 h, la entrega es inmediata; si no, agrégalo ya (las 48 h empiezan a contar desde que lo agregas)."}
      </p>
      <p className="mt-1">
        {EN
          ? `You'll follow every step ${viaChat ? "in your order chat" : "on WhatsApp"}.`
          : `Te avisamos de cada paso ${viaChat ? "en el chat de tu pedido" : "por WhatsApp"}.`}
      </p>
    </NoticeBox>
  );
}

/** IDs de nuestros bots en Epic Games para copiar (se muestran 6; el resto, al tocar "Ver todos"). */
export function BotList({ EN }: { EN: boolean }) {
  const [all, setAll] = useState(false);
  const [copied, setCopied] = useState<string | null>(null);
  const list = all ? FORTNITE_BOTS : FORTNITE_BOTS.slice(0, 6);
  function copy(id: string) {
    navigator.clipboard?.writeText(id).catch(() => {});
    setCopied(id);
    setTimeout(() => setCopied((c) => (c === id ? null : c)), 2000);
  }
  return (
    <div>
      <p className="text-sm font-semibold mb-1" style={{ color:"var(--text)" }}>
        {EN ? "Add any of these Epic IDs as a friend" : "Agrega como amigo a cualquiera de estos Epic ID"}
      </p>
      <p className="text-xs mb-3" style={{ color:"var(--text-subtle)" }}>
        {EN ? "From Fortnite or the Epic Games app: Friends → Add friend. Just one is enough."
            : "Desde Fortnite o la app de Epic Games: Amigos → Agregar amigo. Basta con uno."}
      </p>
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
        {list.map((id) => {
          const ok = copied === id;
          return (
            <button key={id} type="button" onClick={() => copy(id)}
              aria-label={EN ? `Copy ${id}` : `Copiar ${id}`}
              className="h-11 px-3 rounded-xl flex items-center justify-between gap-2 text-sm font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)]"
              style={{ background:"var(--bg)", border:`1.5px solid ${ok ? "#059669" : "var(--border)"}`, color:"var(--text)" }}>
              <span className="truncate">{id}</span>
              <span className="flex items-center gap-1 text-xs font-semibold flex-shrink-0" style={{ color: ok ? "#059669" : "var(--text-muted)" }}>
                {ok ? <><Check size={14} />{EN ? "Copied" : "Copiado"}</> : <Copy size={14} />}
              </span>
            </button>
          );
        })}
      </div>
      {!all && (
        <button type="button" onClick={() => setAll(true)}
          className="mt-2 text-sm font-semibold inline-flex items-center gap-1 hover:underline" style={{ color:"var(--primary)" }}>
          {EN ? `See all ${FORTNITE_BOTS.length} bots` : `Ver los ${FORTNITE_BOTS.length} bots`} <ChevronDown size={15} />
        </button>
      )}
    </div>
  );
}

export function PlatformChips({ EN, value, onChange, error, only }: {
  EN: boolean; value: string | null; onChange: (id: string) => void; error?: boolean; only?: string[];
}) {
  const list = only ? ALL_PLATFORMS.filter((pl) => only.includes(pl.id)) : ALL_PLATFORMS;
  return (
    <ChoiceChips
      label={EN ? "How do you sign in to Fortnite?" : "¿Con qué inicias sesión en Fortnite?"}
      value={value} onChange={onChange}
      error={error ? (EN ? "Choose one option" : "Elige una opción") : undefined}
      options={list.map((pl) => ({ id: pl.id, label: pl.label, icon: <PlatformIcon id={pl.id} size={18} /> }))}
    />
  );
}

/** Lista con viñetas para los recuadros de "qué incluye" / "requisitos". */
export function InfoList({ title, items, tone = "neutral" }: { title: string; items: ReactNode[]; tone?: "neutral" | "warn" }) {
  const warn = tone === "warn";
  return (
    <div className="rounded-xl p-4" style={{
      background: warn ? "rgba(245,158,11,0.07)" : "var(--bg)",
      border: `1px solid ${warn ? "rgba(245,158,11,0.35)" : "var(--border)"}`,
    }}>
      <p className="text-sm font-bold mb-2" style={{ color: warn ? "#B45309" : "var(--text)" }}>{title}</p>
      <ul className="space-y-1.5">
        {items.map((it, i) => (
          <li key={i} className="text-sm flex gap-2 leading-snug" style={{ color:"var(--text-muted)" }}>
            <span aria-hidden style={{ color: warn ? "#B45309" : "var(--primary)" }}>•</span><span>{it}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
