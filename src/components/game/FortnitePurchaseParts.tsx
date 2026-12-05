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
//   getTabs / fortniteTabHref / PlatformIcon / ALL_PLATFORMS → datos y enlaces comunes.
import { useEffect, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { Check, ChevronDown, ChevronRight, Copy, Gift, Lock, MessageCircle } from "lucide-react";
import { FORTNITE_BOTS } from "@/data/fortniteBots";
import { ChoiceChips } from "@/components/purchase/PurchaseKit";

// ── Pestañas ─────────────────────────────────────────────────
/** Pestañas con página de compra propia (todo en una página, plantilla de compra). */
export const FORTNITE_OWN_PAGES = ["pavos", "paquetes", "pases"];

/** Enlace de cada pestaña: pavos, paquetes y pases tienen su propia página. */
export function fortniteTabHref(id: string): string {
  return FORTNITE_OWN_PAGES.includes(id) ? `/games/fortnite/${id}` : `/games/fortnite?tab=${id}`;
}

export function getTabs(lang: string, tabVisible: (id: string) => boolean) {
  return [
    { id:"tienda",   label: lang === "EN" ? "🛒 Shop"           : "🛒 Tienda"          },
    { id:"bots",     label: lang === "EN" ? "🤖 Add Bots"       : "🤖 Agregar Bots"    },
    { id:"pavos",    label: lang === "EN" ? "⬡ V-Bucks Top-Up"  : "⬡ Recarga de Pavos" },
    { id:"paquetes", label: lang === "EN" ? "📦 Bundles"         : "📦 Paquetes"         },
    { id:"pases",    label: lang === "EN" ? "🎫 Passes"          : "🎫 Pases"            },
  ].filter(t => tabVisible(t.id));
}

// ── Plataformas (con qué inicia sesión el cliente) ────────────
export function PlatformIcon({ id, size = 22 }: { id: string; size?: number }) {
  if (id === "epic") return (
    <svg viewBox="0 0 24 24" fill="currentColor" width={size} height={size}>
      <path d="M3 2h18v2H3zm0 18h18v2H3zM3 2v20h2V2zm16 0v20h2V2zM8 7h8v2H8zm0 4h8v2H8zm0 4h5v2H8z"/>
    </svg>
  );
  if (id === "xbox") return (
    <svg viewBox="0 0 24 24" fill="currentColor" width={size} height={size}>
      <path d="M4.102 5.384C2.795 6.99 2 9.05 2 11.3c0 3.117 1.538 5.876 3.903 7.575C7.25 16.454 9.8 13.587 12 11.3c2.2 2.287 4.75 5.154 6.097 7.575A9.93 9.93 0 0 0 22 11.3c0-2.25-.795-4.31-2.102-5.916 0 0-1.575-1.885-3.82.204C14.898 6.568 13.37 8.17 12 9.6c-1.37-1.43-2.899-3.032-4.078-4.012-2.245-2.09-3.82-.204-3.82-.204ZM12 2c-1.73 0-3.355.43-4.773 1.19C8.465 1.94 10.62 3.8 12 5.3c1.38-1.5 3.535-3.36 4.773-2.11A9.952 9.952 0 0 0 12 2Z"/>
    </svg>
  );
  if (id === "facebook") return (
    <svg viewBox="0 0 24 24" fill="currentColor" width={size} height={size}>
      <path d="M24 12.073C24 5.405 18.627 0 12 0S0 5.405 0 12.073C0 18.1 4.388 23.094 10.125 24v-8.437H7.078v-3.49h3.047V9.41c0-3.025 1.792-4.697 4.533-4.697 1.313 0 2.686.236 2.686.236v2.971H15.83c-1.491 0-1.956.93-1.956 1.885v2.268h3.328l-.532 3.49h-2.796V24C19.612 23.094 24 18.1 24 12.073Z"/>
    </svg>
  );
  if (id === "google") return (
    <svg viewBox="0 0 24 24" fill="currentColor" width={size} height={size}>
      <path d="M12.48 10.92v3.28h7.84c-.24 1.84-.853 3.187-1.787 4.133-1.147 1.147-2.933 2.4-6.053 2.4-4.827 0-8.6-3.893-8.6-8.72s3.773-8.72 8.6-8.72c2.6 0 4.507 1.027 5.907 2.347l2.307-2.307C18.747 1.44 16.133 0 12.48 0 5.867 0 .307 5.387.307 12s5.56 12 12.173 12c3.573 0 6.267-1.173 8.373-3.36 2.16-2.16 2.84-5.213 2.84-7.667 0-.76-.053-1.467-.173-2.053H12.48z"/>
    </svg>
  );
  if (id === "playstation") return (
    <svg viewBox="0 0 24 24" fill="currentColor" width={size} height={size}>
      <path d="M8.984 2.596v14.47l3.915 1.338V6.688c0-.676.3-1.15.78-.983.6.207.72.9.72 1.575v5.645c1.74.976 4.8.107 4.8-3.584 0-3.794-1.62-5.423-4.8-6.36-1.2-.366-3.315-.69-5.415-.385zM0 17.34l5.04 1.664V16.56L0 14.924v2.416zm5.04 1.664l4.575-1.49V16.08l-4.575 1.489v1.435z"/>
    </svg>
  );
  if (id === "steam") return (
    <svg viewBox="0 0 24 24" fill="currentColor" width={size} height={size}>
      <path d="M11.979 0C5.678 0 .511 4.86.022 11.037l6.432 2.658c.545-.371 1.203-.59 1.912-.59.063 0 .125.004.188.006l2.861-4.142V8.91c0-2.495 2.028-4.524 4.524-4.524 2.494 0 4.524 2.031 4.524 4.527s-2.03 4.525-4.524 4.525h-.105l-4.076 2.911c0 .052.004.105.004.159 0 1.875-1.515 3.396-3.39 3.396-1.635 0-3.016-1.173-3.331-2.727L.436 15.27C1.862 20.307 6.486 24 11.979 24c6.627 0 11.999-5.373 11.999-12S18.605 0 11.979 0z"/>
    </svg>
  );
  if (id === "apple") return (
    <svg viewBox="0 0 24 24" fill="currentColor" width={size} height={size}>
      <path d="M12.152 6.896c-.948 0-2.415-1.078-3.96-1.04-2.04.027-3.91 1.183-4.961 3.014-2.117 3.675-.54 9.103 1.519 12.09 1.013 1.454 2.208 3.09 3.792 3.039 1.52-.065 2.09-.987 3.935-.987 1.831 0 2.35.987 3.96.948 1.637-.026 2.676-1.48 3.676-2.948 1.156-1.688 1.636-3.325 1.662-3.415-.039-.013-3.182-1.221-3.22-4.857-.026-3.04 2.48-4.494 2.597-4.559-1.429-2.09-3.623-2.324-4.39-2.376-2-.156-3.675 1.09-4.61 1.09zM15.53 3.83c.843-1.012 1.4-2.427 1.245-3.83-1.207.052-2.662.805-3.532 1.818-.78.896-1.454 2.338-1.273 3.714 1.338.104 2.715-.688 3.559-1.701z"/>
    </svg>
  );
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" width={size} height={size}>
      <path d="M9 2C7.9 2 7 2.9 7 4v1H4C2.9 5 2 5.9 2 7v13c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V7c0-1.1-.9-2-2-2h-3V4c0-1.1-.9-2-2-2H9zm0 2h6v1H9V4zm-5 3h16v13H4V7zm3 2v2h2V9H7zm4 0v2h2V9h-2zm4 0v2h2V9h-2zM7 13v2h2v-2H7zm4 0v2h2v-2h-2zm4 0v2h2v-2h-2z"/>
    </svg>
  );
}

export const ALL_PLATFORMS = [
  { id:"epic", label:"Epic Games" }, { id:"xbox", label:"Xbox" },
  { id:"facebook", label:"Facebook" }, { id:"google", label:"Google" },
  { id:"playstation", label:"PlayStation" }, { id:"steam", label:"Steam" },
  { id:"apple", label:"Apple" }, { id:"lego", label:"LEGO" },
];

/** keepScroll: en la página principal (/games/fortnite) cambiar entre Tienda y Bots no sube la página. */
export function FortniteTabs({ tabs, active, keepScroll = false }: {
  tabs: { id: string; label: string }[]; active: string; keepScroll?: boolean;
}) {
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
          <Link key={tab.id} href={fortniteTabHref(tab.id)}
            scroll={keepScroll && !FORTNITE_OWN_PAGES.includes(tab.id) ? false : undefined}
            data-active={tab.id === active ? "" : undefined}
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
export function BotList({ EN, showAll = false }: { EN: boolean; showAll?: boolean }) {
  const [all, setAll] = useState(showAll);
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
              className="h-11 px-2.5 sm:px-3 rounded-xl flex items-center justify-between gap-1.5 text-[13px] sm:text-sm font-bold tracking-tight sm:tracking-normal transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)]"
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
