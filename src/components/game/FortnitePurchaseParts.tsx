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
import { useState, type ReactNode } from "react";
import { Check, ChevronDown, Copy, Gift, Globe } from "lucide-react";
import { FORTNITE_BOTS } from "@/data/fortniteBots";
import PlatformIcon from "@/components/purchase/PlatformIcon";
import {
  AccessNotice as KitAccessNotice, ChoiceChips, InfoList, NoticeBox, PurchaseCrumbs, PurchaseHeader, PurchaseTabs,
} from "@/components/purchase/PurchaseKit";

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
export { PlatformIcon };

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
  return (
    <PurchaseTabs active={active} tabs={tabs.map((t) => ({
      ...t, href: fortniteTabHref(t.id), keepScroll: keepScroll && !FORTNITE_OWN_PAGES.includes(t.id),
    }))} />
  );
}

export function FortniteCrumbs({ EN, label }: { EN: boolean; label: string }) {
  return <PurchaseCrumbs EN={EN} game="Fortnite" href="/games/fortnite" label={label} />;
}

export const FortniteHeader = PurchaseHeader;
export { InfoList };

/** Cómo se envía el acceso a la cuenta (Epic o, en el Club vía Xbox, la de Xbox). */
export function AccessNotice({ viaChat, EN, account = "epic" }: { viaChat: boolean; EN: boolean; account?: "epic" | "xbox" }) {
  return <KitAccessNotice viaChat={viaChat} EN={EN} account={account === "xbox" ? "Xbox" : undefined} />;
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

// ── Región de la cuenta (dic 2026) ───────────────────────────
// Global: se compra en la región Turquía y sirve para cualquier cuenta. Ucrania: se compra en UAH desde la
// PC y solo sirve si la cuenta del cliente tiene región Ucrania (más barato). El carrito guarda la versión
// de Ucrania como "<slug>-ua" (ver uaSlug en lib/paymentProof).
export type FnRegion = "global" | "ua";

/** Precio en esa región (null = ese producto no se vende en esa región). */
export function regionPrice(p: { price: number; priceUA?: number }, region: FnRegion): number | null {
  return region === "ua" ? (p.priceUA ?? null) : p.price;
}

/** Precio tachado en esa región (en una oferta, cada región tiene el suyo). */
export function regionPriceOld(p: { priceOld: number; priceOldUA?: number }, region: FnRegion): number {
  return region === "ua" ? (p.priceOldUA ?? p.priceOld) : p.priceOld;
}

export const regionName = (region: FnRegion, EN: boolean) => (region === "ua" ? (EN ? "Ukraine" : "Ucrania") : "Global");

/** Bandera de Ucrania dibujada (los emojis de banderas no se ven en Windows). */
function UaFlag() {
  return (
    <span aria-hidden className="inline-flex flex-col w-[18px] h-[13px] rounded-[3px] overflow-hidden" style={{ boxShadow:"0 0 0 1px rgba(0,0,0,0.10)" }}>
      <span className="flex-1" style={{ background:"#0057B7" }} />
      <span className="flex-1" style={{ background:"#FFD700" }} />
    </span>
  );
}

export function RegionPicker({ EN, value, onChange }: { EN: boolean; value: FnRegion; onChange: (r: FnRegion) => void }) {
  const opts: { id: FnRegion; icon: ReactNode; text: string }[] = [
    { id: "global", icon: <Globe size={18} />, text: EN ? "Any account, from any country" : "Cualquier cuenta, de cualquier país" },
    { id: "ua", icon: <UaFlag />, text: EN ? "Only accounts with Ukraine region · cheaper" : "Solo cuentas con región Ucrania · más barato" },
  ];
  return (
    <fieldset className="mb-4">
      <legend className="block text-sm font-semibold mb-2" style={{ color:"var(--text)" }}>{EN ? "Your account's region" : "Región de tu cuenta"}</legend>
      <div className="grid grid-cols-2 gap-2">
        {opts.map((o) => {
          const active = value === o.id;
          return (
            <button key={o.id} type="button" aria-pressed={active} onClick={() => onChange(o.id)}
              className="px-3 py-2.5 rounded-xl flex items-start gap-2.5 text-left transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)]"
              style={{
                background: active ? "color-mix(in srgb, var(--primary) 8%, var(--card))" : "var(--bg)",
                border: `1.5px solid ${active ? "var(--primary)" : "var(--border)"}`,
              }}>
              <span className="mt-0.5 flex-shrink-0 flex" style={{ color: active ? "var(--primary)" : "var(--text-muted)" }}>{o.icon}</span>
              <span className="min-w-0">
                <span className="block text-sm font-bold" style={{ color: active ? "var(--primary)" : "var(--text)" }}>{regionName(o.id, EN)}</span>
                <span className="block text-xs leading-snug mt-0.5" style={{ color:"var(--text-muted)" }}>{o.text}</span>
              </span>
            </button>
          );
        })}
      </div>
      {value === "ua" && (
        <p className="text-xs mt-2 leading-relaxed px-3 py-2 rounded-lg"
          style={{ background:"color-mix(in srgb, #FFD700 16%, transparent)", border:"1px solid color-mix(in srgb, #D97706 35%, transparent)", color:"var(--text)" }}>
          {EN
            ? <>Only works if your Epic Games account has <b>Country/Region: Ukraine</b> (check it in your account settings). If it is from another country, choose <b>Global</b>.</>
            : <>Solo sirve si tu cuenta de Epic Games tiene <b>País/Región: Ucrania</b> (lo ves en la configuración de tu cuenta). Si es de otro país, elige <b>Global</b>.</>}
        </p>
      )}
    </fieldset>
  );
}

