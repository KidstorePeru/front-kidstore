"use client";
// Piezas comunes de las páginas de compra de Fortnite (pavos, paquetes y pases), hechas con la
// plantilla de compra (components/purchase):
//   FORTNITE / getTabs / fortniteTabHref → nombre, pestañas y enlaces de Fortnite.
//   AccessNotice       → cómo se envía el acceso a la cuenta (chat seguro o WhatsApp).
//   GiftNotice         → pases: van como regalo (el cliente agrega un bot; 48 h; sin contraseña).
//   BotList            → IDs de nuestros bots para copiar.
//   PlatformChips      → con qué inicias sesión en Fortnite.
//   RegionPicker       → región de la cuenta (Global o Ucrania).
import { useState, type ReactNode } from "react";
import { Bot, Check, ChevronDown, Coins, Copy, Gift, Globe2, Package, ShoppingBag, Ticket } from "lucide-react";
import { FORTNITE_BOTS } from "@/data/fortniteBots";
import { toneBox } from "@/lib/tones";
import PlatformIcon from "@/components/purchase/PlatformIcon";
import { useCopied } from "@/components/purchase/useCopied";
import { AccessNotice as KitAccessNotice, ChoiceChips, InfoList, NoticeBox, type PurchaseTab } from "@/components/purchase/PurchaseKit";

export const FORTNITE = { slug: "fortnite", name: "Fortnite" };

// ── Pestañas ─────────────────────────────────────────────────
/** Pestañas con página de compra propia (todo en una página, plantilla de compra). */
export const FORTNITE_OWN_PAGES = ["pavos", "paquetes", "pases"];

/** Enlace de cada pestaña: pavos, paquetes y pases tienen su propia página. */
export function fortniteTabHref(id: string): string {
  return FORTNITE_OWN_PAGES.includes(id) ? `/games/fortnite/${id}` : `/games/fortnite?tab=${id}`;
}

/** main: en la página principal (/games/fortnite), Tienda y Bots cambian al momento sin salir de ella. */
export function getTabs(lang: string, tabVisible: (id: string) => boolean, main = false): PurchaseTab[] {
  const EN = lang === "EN";
  return [
    { id:"tienda",   icon: ShoppingBag, label: EN ? "Shop"           : "Tienda"           },
    { id:"bots",     icon: Bot,         label: EN ? "Add Bots"       : "Agregar Bots"     },
    { id:"pavos",    icon: Coins,       label: EN ? "V-Bucks Top-Up" : "Recarga de Pavos" },
    { id:"paquetes", icon: Package,     label: EN ? "Bundles"        : "Paquetes"         },
    { id:"pases",    icon: Ticket,      label: EN ? "Passes"         : "Pases"            },
  ].filter((t) => tabVisible(t.id))
    .map((t) => ({ ...t, href: fortniteTabHref(t.id), samePage: main && !FORTNITE_OWN_PAGES.includes(t.id) }));
}

// ── Plataformas (con qué inicia sesión el cliente) ────────────
export { PlatformIcon };

export const ALL_PLATFORMS = [
  { id:"epic", label:"Epic Games" }, { id:"xbox", label:"Xbox" },
  { id:"facebook", label:"Facebook" }, { id:"google", label:"Google" },
  { id:"playstation", label:"PlayStation" }, { id:"steam", label:"Steam" },
  { id:"apple", label:"Apple" }, { id:"lego", label:"LEGO" },
];

export { InfoList };

/** Cómo se envía el acceso a la cuenta (Epic o, en el Club vía Xbox, la de Xbox). */
export function AccessNotice({ viaChat, EN, account = "epic" }: { viaChat: boolean; EN: boolean; account?: "epic" | "xbox" }) {
  return <KitAccessNotice viaChat={viaChat} EN={EN} account={account === "xbox" ? "Xbox" : undefined} />;
}

/** Pases: se entregan como regalo dentro de Fortnite (no se pide contraseña). */
export function GiftNotice({ viaChat, EN }: { viaChat: boolean; EN: boolean }) {
  return (
    <NoticeBox tone="info" icon={<Gift size={19} />}
      title={EN ? "Sent as a gift — we don't need your password" : "Llega como regalo: no necesitamos tu contraseña"}>
      <p>
        {EN
          ? "Epic Games requires 48 hours of friendship before sending gifts. If you added one of our bots more than 48 h ago, we send it as soon as we confirm your payment; if not, add one now (the 48 h start when you add it)."
          : "Epic Games exige 48 horas de amistad antes de enviar regalos. Si agregaste a uno de nuestros bots hace más de 48 h, te lo enviamos apenas confirmemos tu pago; si no, agrégalo ya (las 48 h empiezan a contar desde que lo agregas)."}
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
/** Al copiar un Epic ID: se dice al lector de pantalla y, si el navegador no deja, a todos. */
export function CopyStatus({ copied, failed, EN }: { copied: string | null; failed: string | null; EN: boolean }) {
  return (
    <p role="status" className={failed ? "mt-2 text-[13px] font-semibold text-ink" : "sr-only"}>
      {copied ? (EN ? `${copied} copied` : `${copied} copiado`)
        : failed ? (EN ? <>Couldn&apos;t copy it. Type it as is: <b className="select-all">{failed}</b></> : <>No se pudo copiar. Escríbelo tal cual: <b className="select-all">{failed}</b></>) : null}
    </p>
  );
}

export function BotList({ EN, showAll = false }: { EN: boolean; showAll?: boolean }) {
  const [all, setAll] = useState(showAll);
  const { copied, failed, copy } = useCopied();
  const list = all ? FORTNITE_BOTS : FORTNITE_BOTS.slice(0, 6);
  return (
    <div>
      <p className="text-[15px] font-bold text-ink">
        {EN ? "Add any of these Epic IDs as a friend" : "Agrega como amigo a cualquiera de estos Epic ID"}
      </p>
      <p className="mb-3 mt-0.5 text-[13px] leading-snug text-subtle">
        {EN ? "From Fortnite or the Epic Games app: Friends → Add friend. One works, but add several: each one sends just 5 gifts every 24 hours."
            : "Desde Fortnite o la app de Epic Games: Amigos → Agregar amigo. Con uno basta, pero agrega varios: cada uno envía solo 5 regalos cada 24 horas."}
      </p>
      <div className="grid grid-cols-1 gap-2 min-[360px]:grid-cols-2 sm:grid-cols-3">
        {list.map((id) => {
          const ok = copied === id;
          return (
            <button key={id} type="button" onClick={() => copy(id)}
              aria-label={EN ? `Copy ${id}` : `Copiar ${id}`}
              className={`flex h-12 items-center justify-between gap-1.5 rounded-xl px-3 text-[13px] font-bold tracking-tight transition-colors sm:text-sm sm:tracking-normal ${ok ? "bg-ok-soft text-ok ring-2 ring-ok" : "bg-card text-ink ring-1 ring-line-strong hover:bg-card-hover hover:ring-primary"}`}>
              <span className="truncate">{id}</span>
              <span className="flex-shrink-0" aria-hidden>{ok ? <Check size={16} strokeWidth={3} /> : <Copy size={15} className="text-muted" />}</span>
            </button>
          );
        })}
      </div>
      <CopyStatus copied={copied} failed={failed} EN={EN} />
      {!all && (
        <button type="button" onClick={() => setAll(true)} className="btn btn-ghost btn-sm mt-2 text-primary">
          {EN ? `See all ${FORTNITE_BOTS.length} bots` : `Ver los ${FORTNITE_BOTS.length} bots`} <ChevronDown size={15} aria-hidden />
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
    { id: "global", icon: <Globe2 size={18} />, text: EN ? "Any account, from any country" : "Cualquier cuenta, de cualquier país" },
    { id: "ua", icon: <UaFlag />, text: EN ? "Only accounts with Ukraine region · cheaper" : "Solo cuentas con región Ucrania · más barato" },
  ];
  return (
    <fieldset className="mb-4">
      <legend className="field-label">{EN ? "Your account's region" : "Región de tu cuenta"}</legend>
      <div className="grid grid-cols-2 gap-2">
        {opts.map((o) => {
          const active = value === o.id;
          return (
            <button key={o.id} type="button" aria-pressed={active} onClick={() => onChange(o.id)}
              className={`flex items-start gap-2.5 rounded-xl px-3 py-2.5 text-left transition-colors ${active ? "bg-primary-soft ring-2 ring-primary" : "bg-card ring-1 ring-line-strong hover:bg-card-hover hover:ring-primary"}`}>
              <span className={`mt-0.5 flex flex-shrink-0 ${active ? "text-primary" : "text-muted"}`}>{o.icon}</span>
              <span className="min-w-0">
                <span className={`block text-sm font-bold ${active ? "text-primary" : "text-ink"}`}>{regionName(o.id, EN)}</span>
                <span className="mt-0.5 block text-[13px] leading-snug text-muted">{o.text}</span>
              </span>
            </button>
          );
        })}
      </div>
      {value === "ua" && (
        <p className="mt-2 rounded-xl px-3.5 py-2.5 text-[13px] leading-relaxed" style={{ ...toneBox("warn"), color:"var(--text)" }}>
          {EN
            ? <>Only works if your Epic Games account has <b>Country/Region: Ukraine</b> (check it in your account settings). If it is from another country, choose <b>Global</b>.</>
            : <>Solo sirve si tu cuenta de Epic Games tiene <b>País/Región: Ucrania</b> (lo ves en la configuración de tu cuenta). Si es de otro país, elige <b>Global</b>.</>}
        </p>
      )}
    </fieldset>
  );
}

