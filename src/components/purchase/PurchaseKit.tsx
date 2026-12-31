"use client";
// Piezas de la página de compra (plantilla para todos los productos; la página entera la arma PurchasePage.tsx):
//   Step         → recuadro numerado. Siempre los mismos: 1 Elige · 2 Tus datos · 3 Revisa y paga (OrderSummary).
//   OptionGrid   → opciones a elegir (con imagen: tarjetas, 2 por fila en el celular; sin imagen: casillas compactas).
//   AllAmounts   → «Ver todas las cantidades»: lista compacta y plegada, cuando son muchas para tarjetas grandes.
//   TextField    → campo con etiqueta, ayuda y error claros. HelpSteps → «¿Dónde lo encuentro?», plegable.
//   ChoiceChips  → elegir una opción entre varias (p. ej. con qué inicias sesión).
//   OrderSummary → resumen con total y botones (fijo al bajar en computadora).
//   MobileBuyBar → total y botón siempre visibles abajo en el celular.
//   HowItWorks   → los 3 pasos del pedido y las preguntas frecuentes, plegables.
//   PurchaseTabs → pestañas del juego.
//   NoticeBox / InfoList / AccessNotice → avisos de color y listas (requisitos, qué incluye, cómo se envía el acceso).
import { forwardRef, useEffect, useId, useRef, useState, type KeyboardEvent, type MouseEvent, type ReactNode } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  Check, CheckCircle2, ChevronDown, Heart, Loader2, Lock, MessageCircle, MousePointerClick, ShieldCheck, ShoppingCart, Zap,
  type LucideIcon,
} from "lucide-react";
import { usePreferences } from "@/context/PreferencesContext";
import { clubCodeOption, deliveryKind, needsAccess } from "@/lib/paymentProof";
import { PAYMENT_METHODS, SOLES_METHODS } from "@/config/payments";
import { toneBox, tone as toneStyle, type Tone } from "@/lib/tones";
import OffHoursNotice from "@/components/ui/OffHoursNotice";
import { MAX_TEXT, typed } from "./typed";

export const BADGE_CLASS: Record<string, string> = {
  "Popular":"badge-popular", "Oferta":"badge-oferta", "Mejor valor":"badge-valor", "Nuevo":"badge-nuevo",
};

const MIN_OFFER = 5; // con menos de 5 % no se tacha nada: «-1 %» quita más confianza de la que da
/** Rebaja que se enseña (la misma en la tarjeta y en el resumen), o null si es muy pequeña o no hay. */
export function offerOf(price: number | null, old: number | null): { pct: number; saving: number } | null {
  if (price == null || old == null || old <= price) return null;
  const pct = Math.round((1 - price / old) * 100);
  return pct >= MIN_OFFER ? { pct, saving: old - price } : null;
}

/** Precio en la moneda que eligió, o en soles si solo se cobra así (Monedas de TikTok), como en el carrito y en el pago. */
function usePriceText(onlySoles = false): (pen: number) => string {
  const { formatPrice } = usePreferences();
  return (pen) => formatPrice(pen, onlySoles);
}

/** Qué falta para comprar: decide el texto del botón (elegir → continuar → comprar). */
export type BuyState = "choose" | "data" | "ready";

const SCROLL_MT = "scroll-mt-32 lg:scroll-mt-44"; // alto de la cabecera + pestañas, que van fijas

// ── Paso numerado ────────────────────────────────────────────────────────────
export function StepNumber({ n }: { n: number }) {
  return (
    <span aria-hidden className="flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-full bg-primary text-sm font-bold text-on-primary">{n}</span>
  );
}

/** Error junto a lo que falta. */
export const StepError = ({ children }: { children: ReactNode }) => <p role="alert" className="field-error">{children}</p>;

export const Step = forwardRef<HTMLElement, {
  n: number; title: string; hint?: string; children: ReactNode;
  /** Ya está completo: sale un check a la derecha. */
  done?: boolean;
}>(
  function Step({ n, title, hint, done = false, children }, ref) {
    const { lang } = usePreferences();
    return (
      <section ref={ref} className={`panel p-4 sm:p-6 ${SCROLL_MT}`}>
        <header className="mb-4 flex items-center gap-3">
          <StepNumber n={n} />
          <div className="min-w-0 flex-1">
            <h2 className="text-[17px] font-bold leading-tight text-ink">
              <span className="sr-only">{lang === "EN" ? "Step" : "Paso"} {n}: </span>{title}
            </h2>
            {hint && <p className="mt-0.5 text-[13px] text-subtle">{hint}</p>}
          </div>
          {done && <CheckCircle2 size={20} className="flex-shrink-0 text-ok" role="img" aria-label={lang === "EN" ? "Done" : "Listo"} />}
        </header>
        {children}
      </section>
    );
  },
);

// ── Imagen del producto ──────────────────────────────────────────────────────
/** Cómo va la imagen en su recuadro: "contain" dibujo suelto (completo, sobre fondo oscuro); "cover" ilustración con
 *  lo importante al centro; "cover-top" portada alta con el logo arriba (pavos, Club, Rocket League); "poster" portada
 *  alta (3:4) con letras hasta abajo: entera, y con la etiqueta fuera para no tapar ninguna. */
export type ImgFit = "contain" | "cover" | "cover-top" | "poster";
const FIT_CLASS: Record<ImgFit, string> = {
  contain: "object-contain", cover: "object-cover", "cover-top": "object-cover object-top", poster: "object-contain",
};
// Todo lo de Discord dice «1 MONTH», «3 MONTHS»… en el arte: recortado, dos opciones se veían iguales.
const fitOf = (src: string | undefined, fit: ImgFit = "contain"): ImgFit => (src?.startsWith("/discord/") ? "poster" : fit);
// Muchos dibujos traen un margen transparente enorme y quedaban diminutos: se amplían (por carpeta) hasta llenar su
// recuadro (medido con todas las imágenes de cada juego, para no cortar ninguna).
const ZOOM: Record<string, number> = {
  "genshin-impact": 1.25, "honkai-star-rail": 1.7, "honor-of-kings": 1.6, "mobile-legends": 1.7, "pokemon-go": 1.25,
  "team-fight-tactics": 1.3, "wuthering-waves": 2, "zenless-zone-zero": 1.45, "wildrift": 1.1,
  "league-of-legends": 1.15,
  "/fortnite/club-v2.webp": 1.06, // trae un borde blanco
};

/** Foto del producto dentro de su recuadro (el recuadro va con `relative overflow-hidden`). */
function ProductImage({ src, fit = "contain", pad = "inset-2 sm:inset-2.5", size, className = "" }: {
  src: string; fit?: ImgFit; pad?: string; size: (zoom: number) => string; className?: string;
}) {
  // "poster": el 1 % tapa la línea que queda en el borde cuando el recuadro no mide píxeles enteros.
  const zoom = fit === "cover" ? 1 : fit === "poster" ? 1.01 : ZOOM[src] ?? ZOOM[src.split("/")[1]] ?? 1;
  return (
    <span className={`absolute block ${fit === "contain" ? pad : "inset-0"}`}
      style={zoom === 1 ? undefined : { transform: `scale(${zoom})`, transformOrigin: fit === "cover-top" ? "50% 25%" : undefined }}>
      <Image src={src} alt="" fill quality={90} sizes={size(zoom)} className={`${FIT_CLASS[fit]} ${className}`} />
    </span>
  );
}

// ── Opciones ─────────────────────────────────────────────────────────────────
export interface PurchaseOption {
  id: string; title: string; img?: string; price: number; priceOld: number; badge?: string; badgeLabel?: string;
  /** Línea corta debajo del nombre (qué incluye, región…). */
  subtitle?: string;
  /** Texto delante del precio, p. ej. "Desde". */
  pricePrefix?: string;
  imgFit?: ImgFit;
}

/** Lleva a lo que falta y deja el teclado en la primera opción del grupo sin elegir. */
export function goTo(el: HTMLElement | null, block: ScrollLogicalPosition) {
  if (!el) return;
  const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  el.scrollIntoView({ behavior: calm ? "auto" : "smooth", block });
  const group = [...el.querySelectorAll('[role="radiogroup"], fieldset')]
    .find((g) => g.querySelector('[role="radio"], [aria-pressed]') && !g.querySelector('[aria-checked="true"], [aria-pressed="true"]'));
  group?.querySelector<HTMLElement>('[role="radio"][tabindex="0"], [aria-pressed]')?.focus({ preventScroll: true });
}

/** Flechas del teclado dentro del grupo, como en cualquier lista de opciones. */
function arrowMove(e: KeyboardEvent<HTMLElement>) {
  const step = e.key === "ArrowRight" || e.key === "ArrowDown" ? 1 : e.key === "ArrowLeft" || e.key === "ArrowUp" ? -1 : 0;
  if (!step) return;
  const all = [...e.currentTarget.querySelectorAll<HTMLButtonElement>('[role="radio"]')];
  const next = all[(all.indexOf(e.target as HTMLButtonElement) + step + all.length) % all.length];
  if (!next) return;
  e.preventDefault();
  next.focus();
  next.click();
}

export function OptionGrid({ options, selected, onSelect, label, oneRow = false, onlySoles }: {
  options: PurchaseOption[]; selected: string | null; onSelect: (id: string) => void; label: string;
  /** En pantallas grandes, cinco tarjetas en una sola fila (en vez de tres y dos). */
  oneRow?: boolean;
  onlySoles?: boolean;
}) {
  const formatPrice = usePriceText(onlySoles);
  const n = options.length;
  const withImages = options.some((o) => o.img);
  const few = withImages && n <= 2;                                       // una o dos: tarjetas a lo ancho
  const lines = few || options.some((o) => o.title.length > 40);          // nombres muy largos: una por fila en el celular
  const three = n === 3 || n === 5 || n === 6 || n === 9;                 // sin tarjetas sueltas en la última fila
  const fits = options.map((o) => fitOf(o.img, o.imgFit));
  const poster = withImages && fits.includes("poster");
  const tall = withImages && fits.includes("cover-top");
  const cols = !withImages ? "grid-cols-2 sm:grid-cols-3 xl:grid-cols-4"
    : few ? "grid-cols-1 sm:grid-cols-2"
    : poster && n === 4 ? `${lines ? "grid-cols-1" : "grid-cols-2"} sm:grid-cols-4 lg:grid-cols-3 xl:grid-cols-4`
    : `${lines ? "grid-cols-1" : "grid-cols-2"} sm:grid-cols-3 ${oneRow ? "xl:grid-cols-5" : three ? "" : "xl:grid-cols-4"}`;
  const pic = poster ? (few ? "w-[104px] self-stretch min-h-[139px]" : lines ? "w-[104px] self-stretch min-h-[139px] sm:aspect-[3/4] sm:min-h-0 sm:w-full" : "w-full aspect-[3/4]")
    : few ? "w-[104px] self-stretch min-h-[104px]"
    : `${lines ? "w-[104px] self-stretch min-h-[104px] sm:min-h-0" : tall ? "w-full aspect-square" : "w-full h-[92px]"} sm:h-auto sm:w-full ${three && !tall && !oneRow ? "sm:aspect-[4/3]" : "sm:aspect-square"}`;
  const inGroup = options.some((o) => o.id === selected);
  // Los precios de una fila quedan a la misma altura aunque unos tengan rebaja y otros no.
  const reserve = !few && options.some((o) => offerOf(o.price, o.priceOld));

  return (
    <div role="radiogroup" aria-label={label} onKeyDown={arrowMove} className={`grid gap-2.5 sm:gap-3 ${cols}`}>
      {options.map((o, i) => {
        const active = o.id === selected;
        const off = offerOf(o.price, o.priceOld);
        const badge = o.badge && (
          <span className={`whitespace-nowrap rounded-md px-2 py-0.5 text-xs font-bold ${BADGE_CLASS[o.badge] ?? "badge-popular"}`}>{o.badgeLabel ?? o.badge}</span>
        );
        return (
          <button key={o.id} type="button" role="radio" aria-checked={active} onClick={() => onSelect(o.id)}
            tabIndex={active || (!inGroup && i === 0) ? 0 : -1}
            className={`group relative flex overflow-hidden rounded-xl text-left transition duration-150 ${
              few ? "flex-row" : lines ? "flex-row sm:flex-col" : "flex-col"} ${
              active ? "bg-primary-soft ring-2 ring-primary" : "bg-card ring-1 ring-line hover:bg-card-hover hover:ring-primary"}`}>
            {o.img && (
              <span className={`stage relative block flex-shrink-0 overflow-hidden ${pic}`}>
                <ProductImage src={o.img} fit={fits[i]} className="transition-transform duration-200 group-hover:scale-[1.04]"
                  size={(z) => few ? `${104 * z}px` : `(min-width: 1280px) ${(three ? 232 : 172) * z}px, (min-width: 640px) ${30 * z}vw, ${(tall || (poster && !lines) ? 172 : 104) * z}px`} />
                {badge && !poster && <span className="absolute bottom-1.5 left-1.5 flex">{badge}</span>}
              </span>
            )}
            <span className={`flex min-w-0 flex-1 flex-col p-2.5 sm:p-3.5 ${few ? "justify-center" : ""}`}>
              <span className={`text-sm font-bold leading-snug text-ink sm:text-[15px] ${!o.img || few ? "pr-6" : lines ? "max-sm:pr-6" : ""}`}>{o.title}</span>
              {o.subtitle && <span className="mt-0.5 text-[13px] leading-snug text-muted">{o.subtitle}</span>}
              {(!o.img || poster) && badge && <span className="mt-1.5 flex">{badge}</span>}
              <span className={`flex pt-1.5 ${few ? "flex-wrap items-baseline gap-x-2 gap-y-0.5"
                : lines ? "mt-auto flex-wrap items-baseline gap-x-2 gap-y-0.5 sm:flex-col sm:flex-nowrap" : "mt-auto flex-col gap-y-0.5"}`}>
                <span className="whitespace-nowrap text-[17px] font-bold leading-tight tabular-nums text-ink sm:text-xl">
                  {o.pricePrefix && <span className="mr-1 text-[13px] font-semibold text-muted">{o.pricePrefix}</span>}
                  {formatPrice(o.price)}
                </span>
                {(off || reserve) && (
                  <span className={`flex min-h-4 items-baseline gap-1.5 whitespace-nowrap text-xs tabular-nums sm:min-h-5 sm:text-[13px] ${off ? "" : lines ? "max-sm:hidden" : ""}`}>
                    {off && <>
                      <s className="text-subtle">{formatPrice(o.priceOld)}</s>
                      <span className="font-bold text-ok">−{off.pct} %</span>
                    </>}
                  </span>
                )}
              </span>
            </span>
            {active && (
              <span aria-hidden className={`absolute right-2 flex h-[22px] w-[22px] items-center justify-center rounded-full bg-primary text-on-primary shadow-soft ${
                !poster || few ? "top-2" : lines ? "top-2 sm:bottom-3 sm:top-auto" : "bottom-2 sm:bottom-3"}`}>
                <Check size={14} strokeWidth={3} />
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

// ── Todas las cantidades (plegado) ───────────────────────────────────────────
export function AllAmounts({ options, selected, onSelect, title, hint, open: initial }: {
  options: { id: string; label: string; name: string; price: number }[];
  selected: string | null; onSelect: (id: string) => void; title: string; hint: string; open: boolean;
}) {
  const { formatPrice } = usePreferences();
  const [open, setOpen] = useState(initial);
  return (
    <div className="mt-3 overflow-hidden rounded-xl ring-1 ring-line">
      <button type="button" onClick={() => setOpen(!open)} aria-expanded={open}
        className="flex w-full items-center justify-between gap-3 bg-page px-4 py-3 text-left text-ink transition-colors hover:bg-card-hover focus-visible:-outline-offset-2">
        <span>
          <span className="block text-sm font-bold">{title}</span>
          <span className="mt-0.5 block text-[13px] text-muted">{hint}</span>
        </span>
        <ChevronDown size={18} aria-hidden className={`flex-shrink-0 text-subtle transition-transform ${open ? "rotate-180" : ""}`} />
      </button>
      {/* Plegadas también están en la página: Google lee sus precios y no pulsa botones. */}
      <div hidden={!open} role="group" aria-label={title} className="grid grid-cols-3 gap-2 border-t border-line p-3 sm:grid-cols-5 lg:grid-cols-6">
        {options.map((o) => {
          const active = o.id === selected;
          return (
            <button key={o.id} type="button" aria-pressed={active} aria-label={`${o.name}, ${formatPrice(o.price)}`} onClick={() => onSelect(o.id)}
              className={`rounded-lg px-1.5 py-2.5 text-center transition-colors ${active ? "bg-primary-soft ring-2 ring-primary" : "bg-card ring-1 ring-line hover:ring-primary"}`}>
              <span className={`block text-[15px] font-bold leading-tight tabular-nums ${active ? "text-primary" : "text-ink"}`}>{o.label}</span>
              <span className="mt-0.5 block whitespace-nowrap text-xs tabular-nums text-muted">{formatPrice(o.price)}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

// ── Campo de texto ───────────────────────────────────────────────────────────
export function TextField({ id, label, value, onChange, placeholder, hint, error, autoComplete, numeric = false, maxLength = MAX_TEXT }: {
  id: string; label: string; value: string; onChange: (v: string) => void;
  placeholder?: string; hint?: ReactNode; error?: string; autoComplete?: string;
  /** Solo números: en el celular sale el teclado numérico. */
  numeric?: boolean; maxLength?: number;
}) {
  return (
    <div>
      <label htmlFor={id} className="field-label">{label}</label>
      <input id={id} type="text" value={value} placeholder={placeholder} autoComplete={autoComplete} spellCheck={false}
        autoCapitalize="none" inputMode={numeric ? "numeric" : undefined}
        aria-invalid={!!error} aria-describedby={hint || error ? `${id}-help` : undefined}
        maxLength={maxLength} onChange={(e) => onChange(typed(e.target.value))} className="field" />
      {error ? <p id={`${id}-help`} role="alert" className="field-error">{error}</p>
        : hint && <p id={`${id}-help`} className="field-help">{hint}</p>}
    </div>
  );
}

/** Ayuda plegable (pasos + imagen opcional): «¿Dónde encuentro mi ID?». */
export function HelpSteps({ title, steps, img }: { title: string; steps: string[]; img?: { src: string; w: number; h: number; alt: string } }) {
  return (
    <details className="group rounded-xl bg-page ring-1 ring-line">
      <summary className="flex min-h-11 list-none items-center justify-between gap-3 rounded-xl px-4 py-2.5 text-sm font-semibold text-primary [&::-webkit-details-marker]:hidden">
        {title}
        <ChevronDown size={16} aria-hidden className="flex-shrink-0 transition-transform group-open:rotate-180" />
      </summary>
      <div className="space-y-3 px-4 pb-4">
        <ol className="list-decimal space-y-1.5 pl-5 text-sm leading-relaxed text-muted">
          {steps.map((s) => <li key={s}>{s}</li>)}
        </ol>
        {img && (
          <Image src={img.src} alt={img.alt} width={img.w} height={img.h} sizes="(max-width: 1024px) 100vw, 640px"
            className="h-auto w-full rounded-lg ring-1 ring-line" />
        )}
      </div>
    </details>
  );
}

// ── Elegir una opción (chips) ────────────────────────────────────────────────
export function ChoiceChips({ label, options, value, onChange, error, hint }: {
  /** wide: ocupa dos casillas (nombres largos, p. ej. "Central de Entrenadores Pokémon"). */
  label: string; options: { id: string; label: string; icon?: ReactNode; wide?: boolean }[];
  value: string | null; onChange: (id: string) => void; error?: string;
  /** Ayuda para elegir bien, debajo de las opciones. */
  hint?: string;
}) {
  const hintId = useId();
  return (
    <fieldset aria-describedby={hint ? hintId : undefined}>
      <legend className="field-label">{label}</legend>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {options.map((o) => {
          const active = value === o.id;
          return (
            <button key={o.id} type="button" aria-pressed={active} onClick={() => onChange(o.id)}
              className={`flex min-h-12 items-center gap-2 rounded-xl px-3 py-2 text-left text-sm font-semibold leading-tight transition-colors ${o.wide ? "col-span-2" : ""} ${
                active ? "bg-primary-soft text-primary ring-2 ring-primary"
                  : `bg-card text-ink ring-1 hover:bg-card-hover hover:ring-primary ${error ? "ring-danger" : "ring-line-strong"}`}`}>
              {o.icon && <span aria-hidden className={`flex-shrink-0 ${active ? "text-primary" : "text-muted"}`}>{o.icon}</span>}
              <span className="min-w-0 flex-1">{o.label}</span>
              {active && <Check size={16} strokeWidth={3} aria-hidden className="flex-shrink-0" />}
            </button>
          );
        })}
      </div>
      {error && <StepError>{error}</StepError>}
      {hint && <p id={hintId} className="mt-2 text-[13px] leading-snug text-muted">{hint}</p>}
    </fieldset>
  );
}

// ── Resumen y botones ────────────────────────────────────────────────────────
const buyLabel = (state: BuyState, choose: string, EN: boolean) =>
  state === "choose" ? choose : state === "data" ? (EN ? "Continue" : "Continuar") : EN ? "Buy now" : "Comprar ahora";

// Paso 3. Sin nada elegido (price = null): invita a elegir y el botón lleva al paso 1.
// `accessSlugs`: slugs del carrito de lo elegido (o de todas las opciones si no hay nada elegido).
// Con ellos se sabe si la entrega va sin acceso a la cuenta (regalo, UID, grupo, código, enlace):
// "Sin contraseña"; si no, "Acceso cifrado" (el acceso se envía con el botón seguro del chat).
export function OrderSummary({ img, imgFit = "contain", title, rows, price, priceOld, state, inCart, added, wished, onBuy, onAdd, onWish, notice, checking = false, accessSlugs, onlySoles = false }: {
  img?: string; imgFit?: ImgFit;
  /** Lo elegido; sin nada elegido, qué falta («Elige una cantidad»). */
  title: string;
  rows: { label: string; value: string }[];
  price: number | null; priceOld: number | null; state: BuyState; inCart: boolean; added: boolean; wished: boolean;
  onBuy: () => void; onAdd: () => void; onWish: () => void; notice?: string | null;
  /** Se está comprobando el ID del jugador antes de seguir. */
  checking?: boolean;
  accessSlugs?: string[];
  /** Sin PayPal ni Binance (Monedas de TikTok). */
  onlySoles?: boolean;
}) {
  const { lang } = usePreferences(), formatPrice = usePriceText(onlySoles);
  const EN = lang === "EN";
  const noAccess = !!accessSlugs?.length && !needsAccess(deliveryKind(accessSlugs));
  // Club Global: lo activa él con un código o lo activamos con su cuenta (elige tras pagar).
  const clubCode = !!accessSlugs?.length && clubCodeOption(accessSlugs);
  const chosen = price != null;
  const off = offerOf(price, priceOld);
  const wishLabel = wished ? (EN ? "Remove from wishlist" : "Quitar de favoritos") : (EN ? "Add to wishlist" : "Guardar en favoritos");
  const trust: [LucideIcon, string][] = [
    [ShieldCheck, EN ? "Secure payment" : "Pago seguro"],
    [Lock, noAccess ? (EN ? "No password" : "Sin contraseña") : clubCode ? (EN ? "Code or access" : "Código o acceso") : (EN ? "Encrypted access" : "Acceso cifrado")],
    [MessageCircle, EN ? "WhatsApp help" : "Ayuda por WhatsApp"],
  ];
  return (
    <aside className="panel p-4 sm:p-5" aria-label={EN ? "Your order" : "Tu pedido"}>
      <header className="flex items-center gap-3">
        <StepNumber n={3} />
        <h2 className="flex-1 text-[17px] font-bold leading-tight text-ink">
          <span className="sr-only">{EN ? "Step 3: " : "Paso 3: "}</span>{EN ? "Review and pay" : "Revisa y paga"}
        </h2>
        {chosen && (
          <button type="button" onClick={onWish} aria-pressed={wished} aria-label={wishLabel} title={wishLabel}
            className={`btn btn-icon -my-2 -mr-1.5 ${wished ? "text-danger" : "btn-ghost"}`}>
            <Heart size={20} fill={wished ? "currentColor" : "none"} aria-hidden />
          </button>
        )}
      </header>

      {chosen ? (
        <div className="mt-4 flex items-center gap-3.5">
          {img && (
            <span className={`stage relative flex-shrink-0 overflow-hidden ${fitOf(img, imgFit) === "poster" ? "h-[84px] w-[63px] rounded-lg" : "h-16 w-16 rounded-xl"}`}>
              <ProductImage src={img} fit={fitOf(img, imgFit)} pad="inset-1" size={(z) => `${64 * z}px`} />
            </span>
          )}
          <p className="min-w-0 flex-1 break-words text-[15px] font-bold leading-snug text-ink">{title}</p>
        </div>
      ) : (
        <p className="mt-4 flex items-center gap-3 rounded-xl border border-dashed border-line-strong px-4 py-4 text-sm leading-snug text-muted">
          <MousePointerClick size={20} aria-hidden className="flex-shrink-0 text-primary" />
          {EN ? `${title} and you'll see the total here.` : `${title} y aquí verás el total.`}
        </p>
      )}

      {(rows.length > 0 || off) && (
        <dl className="mt-4 space-y-2 border-t border-line-soft pt-4 text-sm">
          {rows.map((r) => (
            <div key={r.label} className="flex justify-between gap-4">
              <dt className="text-muted">{r.label}</dt>
              <dd className="text-right font-semibold text-ink">{r.value}</dd>
            </div>
          ))}
          {off && (
            <div className="flex justify-between gap-4">
              <dt className="text-muted">{EN ? "You save" : "Ahorras"}</dt>
              <dd className="font-bold tabular-nums text-ok">{formatPrice(off.saving)}</dd>
            </div>
          )}
        </dl>
      )}

      {price != null && (
        <div className="mt-4 flex items-end justify-between gap-3 border-t border-line-soft pt-4">
          <span className="pb-0.5 text-sm font-semibold text-ink">Total</span>
          <span className="flex flex-wrap items-baseline justify-end gap-x-2 text-right tabular-nums">
            {off && priceOld != null && <s className="text-[13px] text-subtle">{formatPrice(priceOld)}</s>}
            <span className="text-[28px] font-bold leading-none text-ink">{formatPrice(price)}</span>
          </span>
        </div>
      )}

      <div className="mt-4 space-y-2.5">
        {notice && (
          <p role="alert" className="rounded-xl px-3.5 py-2.5 text-[13px] font-semibold leading-snug" style={toneBox("danger")}>{notice}</p>
        )}
        <button type="button" onClick={onBuy} disabled={checking} aria-busy={checking} className="btn btn-primary btn-lg w-full">
          {checking ? <><Loader2 size={18} aria-hidden className="animate-spin" /> {EN ? "Checking…" : "Comprobando…"}</>
            : <>{state === "ready" && <Zap size={18} aria-hidden />} {buyLabel(state, title, EN)}</>}
        </button>
        {chosen && (
          <button type="button" onClick={onAdd} disabled={checking} className="btn btn-secondary w-full">
            {added || inCart ? <Check size={17} aria-hidden className="text-ok" /> : <ShoppingCart size={17} aria-hidden />}
            <span aria-live="polite">{added ? (EN ? "Added to cart" : "¡Agregado al carrito!") : inCart ? (EN ? "In your cart" : "Ya está en tu carrito") : (EN ? "Add to cart" : "Agregar al carrito")}</span>
          </button>
        )}
        {/* Debajo: sale cuando la página ya se ve (depende de la hora del cliente) y encima bajaba el botón. */}
        <OffHoursNotice variant="compact" />
      </div>

      <ul className="mt-4 grid grid-cols-3 gap-2 text-center text-xs leading-tight text-muted">
        {trust.map(([Icon, text]) => (
          <li key={text} className="flex flex-col items-center gap-1.5"><Icon size={18} aria-hidden className="text-ok" />{text}</li>
        ))}
      </ul>
      <ul className="mt-4 flex justify-center gap-1.5 border-t border-line-soft pt-4" aria-label={EN ? "Payment methods" : "Formas de pago"}>
        {(onlySoles ? SOLES_METHODS : PAYMENT_METHODS).map((m) => (
          <li key={m.id}><Image src={m.logo} alt={m.name} title={m.name} width={30} height={30} className="h-[30px] w-[30px] rounded-lg object-cover ring-1 ring-line-soft" /></li>
        ))}
      </ul>
    </aside>
  );
}

// ── Barra inferior en el celular ─────────────────────────────────────────────
/** Va DESPUÉS del pie: deja debajo su mismo alto libre, para que no tape los últimos enlaces (Libro de Reclamaciones…). */
export function MobileBuyBar({ title, price, state, onBuy, checking = false, onlySoles }: {
  title: string; price: number | null; state: BuyState; onBuy: () => void; checking?: boolean; onlySoles?: boolean;
}) {
  const { lang } = usePreferences(), formatPrice = usePriceText(onlySoles);
  const EN = lang === "EN";
  const bottom = "pb-[max(12px,env(safe-area-inset-bottom))]";
  return (
    <>
      <div aria-hidden className={`lg:hidden ${bottom}`}><div className="h-[62px]" /></div>
      <div data-buybar className={`fixed inset-x-0 bottom-0 z-40 flex items-center gap-3 border-t border-line bg-surface px-4 pt-3 shadow-float lg:hidden ${bottom}`}>
        <div className="flex min-h-[50px] min-w-0 flex-1 flex-col justify-center">
          {price == null ? <p className="text-[15px] font-bold leading-tight text-ink">{title}</p> : <>
            <p className="truncate text-[13px] text-muted">{title}</p>
            <p className="text-xl font-bold leading-tight tabular-nums text-ink">{formatPrice(price)}</p>
          </>}
        </div>
        <button type="button" onClick={onBuy} disabled={checking} aria-busy={checking} className="btn btn-primary btn-lg flex-shrink-0">
          {checking ? <><Loader2 size={18} aria-hidden className="animate-spin" /> {EN ? "Checking…" : "Comprobando…"}</>
            : state === "choose" ? (EN ? "See options" : "Ver opciones")
            : state === "data" ? (EN ? "Continue" : "Continuar") : <><Zap size={18} aria-hidden /> {EN ? "Buy" : "Comprar"}</>}
        </button>
      </div>
    </>
  );
}

// ── Cómo funciona + preguntas ────────────────────────────────────────────────
export function HowItWorks({ steps, faqs }: { steps: { title: string; text: string }[]; faqs: { q: string; a: ReactNode }[] }) {
  const { lang } = usePreferences();
  return (
    <section className="panel p-4 sm:p-6">
      <h2 className="text-[17px] font-bold text-ink">{lang === "EN" ? "How it works" : "¿Cómo funciona?"}</h2>
      <ol className="mt-4 grid gap-5 sm:grid-cols-3 sm:gap-6">
        {steps.map((s, i) => (
          <li key={s.title} className="flex gap-3 sm:block">
            <span aria-hidden className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-full bg-primary-soft text-sm font-bold text-primary">{i + 1}</span>
            <div className="min-w-0 sm:mt-3">
              <h3 className="text-[15px] font-bold leading-tight text-ink">{s.title}</h3>
              <p className="mt-1 text-sm leading-relaxed text-muted">{s.text}</p>
            </div>
          </li>
        ))}
      </ol>
      <div className="mt-5 divide-y divide-line-soft border-t border-line-soft">
        {faqs.map((f) => (
          <details key={f.q} className="group">
            <summary className="flex min-h-12 list-none items-center justify-between gap-3 py-3 text-[15px] font-semibold leading-snug text-ink transition-colors hover:text-primary [&::-webkit-details-marker]:hidden">
              {f.q}
              <ChevronDown size={18} aria-hidden className="flex-shrink-0 text-subtle transition-transform group-open:rotate-180" />
            </summary>
            <div className="pb-4 text-sm leading-relaxed text-muted">{f.a}</div>
          </details>
        ))}
      </div>
    </section>
  );
}

// ── Pestañas del juego (fijas arriba) ────────────────────────────────────────
export interface PurchaseTab { id: string; label: string; href: string; icon?: LucideIcon; samePage?: boolean }

/** samePage: cambia al momento, sin volver a pedir la página al servidor (Next avisa a useSearchParams). */
function switchHere(e: MouseEvent<HTMLAnchorElement>, href: string) {
  if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  e.preventDefault();
  window.history.pushState(null, "", href);
  window.scrollTo({ top: 0, behavior: "instant" });
}

export function PurchaseTabs({ tabs, active }: { tabs: PurchaseTab[]; active: string }) {
  const { lang } = usePreferences();
  // En el celular no caben todas: se desplaza la barra para que se vea la activa, y el borde se difumina donde hay más.
  const barRef = useRef<HTMLDivElement>(null);
  const [edge, setEdge] = useState({ left: false, right: false });
  useEffect(() => {
    const bar = barRef.current;
    if (!bar) return;
    const tab = bar.querySelector<HTMLElement>("[aria-current]");
    if (tab && bar.scrollWidth > bar.clientWidth) bar.scrollLeft = tab.offsetLeft - (bar.clientWidth - tab.offsetWidth) / 2;
    const measure = () => {
      const left = bar.scrollLeft > 4, right = bar.scrollLeft + bar.clientWidth < bar.scrollWidth - 4;
      setEdge((e) => (e.left === left && e.right === right ? e : { left, right }));
    };
    measure();
    bar.addEventListener("scroll", measure, { passive: true });
    const size = new ResizeObserver(measure);
    size.observe(bar);
    return () => { bar.removeEventListener("scroll", measure); size.disconnect(); };
  }, [active, tabs.length, lang]);
  const mask = edge.left || edge.right
    ? `linear-gradient(to right, ${edge.left ? "transparent, #000 28px" : "#000"}, ${edge.right ? "#000 calc(100% - 28px), transparent" : "#000"})` : undefined;
  return (
    <nav aria-label={lang === "EN" ? "Sections" : "Secciones"} className="sticky top-[66px] z-30 w-full border-b border-line bg-surface lg:top-[107px]">
      <div ref={barRef} className="relative mx-auto flex max-w-[1200px] overflow-x-auto px-2 [scrollbar-width:none] sm:px-4 lg:px-8 [&::-webkit-scrollbar]:hidden"
        style={{ maskImage: mask, WebkitMaskImage: mask }}>
        {/* Centradas cuando caben; si no, se desplazan (justify-center cortaría la primera). */}
        <span className="flex-1" aria-hidden />
        {tabs.map(({ id, label, href, icon: Icon, samePage }) => {
          const on = id === active;
          return (
            <Link key={id} href={href} aria-current={on ? "page" : undefined}
              onClick={samePage ? (e) => switchHere(e, href) : undefined}
              className={`relative flex h-[52px] flex-shrink-0 items-center gap-2 whitespace-nowrap px-3.5 text-sm transition-colors focus-visible:-outline-offset-2 sm:px-5 ${on ? "font-bold text-primary" : "font-semibold text-muted hover:text-ink"}`}>
              {Icon && <Icon size={17} aria-hidden />}
              {label}
              {on && <span aria-hidden className="absolute inset-x-3 bottom-0 h-[3px] rounded-t-full bg-primary" />}
            </Link>
          );
        })}
        <span className="flex-1" aria-hidden />
      </div>
    </nav>
  );
}

// ── Aviso de color con ícono ─────────────────────────────────────────────────
export function NoticeBox({ tone, icon, title, children }: { tone: Tone; icon: ReactNode; title: string; children: ReactNode }) {
  return (
    <div className="flex items-start gap-3 rounded-xl p-3.5 sm:p-4" style={toneBox(tone)}>
      <span aria-hidden className="mt-0.5 flex-shrink-0">{icon}</span>
      <div className="min-w-0 text-sm leading-relaxed">
        <p className="font-bold text-ink">{title}</p>
        <div className="mt-0.5 text-muted">{children}</div>
      </div>
    </div>
  );
}

/** Cómo se envía el acceso a la cuenta. Con el chat del pedido encendido: botón seguro; si no, WhatsApp. */
export function AccessNotice({ viaChat, EN, account, byCode = false }: {
  viaChat: boolean; EN: boolean; account?: string;
  /** Se entra con su correo y un código, sin contraseña (Supercell ID). */
  byCode?: boolean;
}) {
  if (byCode) {
    return (
      <NoticeBox tone="ok" icon={viaChat ? <Lock size={19} /> : <MessageCircle size={19} />}
        title={EN ? `We need to access your ${account} account` : `Necesitamos acceder a tu cuenta de ${account}`}>
        {viaChat
          ? (EN ? "After paying and uploading your screenshot, your order chat opens: send us your Supercell ID email there with the secure button. When we sign in, you'll get a code at that email: send it to us in the same chat. No password needed."
                : "Después de pagar y subir la captura se abre el chat de tu pedido: ahí nos envías el correo de tu Supercell ID con el botón seguro. Cuando entremos, te llegará un código a ese correo: nos lo pasas por el mismo chat. No hace falta ninguna contraseña.")
          : (EN ? "After paying, we'll ask you on WhatsApp for your Supercell ID email and the code you receive. No password needed."
                : "Después de pagar te pedimos por WhatsApp el correo de tu Supercell ID y el código que te llegue. No hace falta ninguna contraseña.")}
      </NoticeBox>
    );
  }
  if (viaChat) {
    return (
      <NoticeBox tone="ok" icon={<Lock size={19} />}
        title={EN ? `Your ${account ? `${account} ` : ""}account access, sent securely` : `El acceso a tu cuenta${account ? ` de ${account}` : ""}, de forma segura`}>
        {EN
          ? "Don't type it here. After paying and uploading your payment screenshot, your order chat opens: send us the access there with the secure button (it's encrypted and deleted when we finish). If you get a verification code, send it in the same chat."
          : "No lo escribas aquí. Después de pagar y subir la captura del pago se abre el chat de tu pedido: ahí nos envías el acceso con el botón seguro (va cifrado y se borra al terminar). Si te llega un código de verificación, lo mandas por el mismo chat."}
      </NoticeBox>
    );
  }
  return (
    <NoticeBox tone="ok" icon={<MessageCircle size={19} />}
      title={EN ? "Your details are sent on WhatsApp" : "Tus datos se envían por WhatsApp"}>
      {EN
        ? `After paying, we'll ask for your ${account ? `${account} ` : ""}account access on WhatsApp. Many accounts have two-step verification, so we'll ask you for the code you receive. Never type your password on the website.`
        : `Después de pagar te pedimos el acceso a tu cuenta${account ? ` de ${account}` : ""} por WhatsApp. Muchas cuentas tienen verificación en dos pasos, así que te pediremos el código que te llegue. Nunca escribas tu contraseña en la web.`}
    </NoticeBox>
  );
}

// ── Lista con viñetas (requisitos, qué incluye) ──────────────────────────────
export function InfoList({ title, items, tone = "neutral" }: { title: string; items: ReactNode[]; tone?: "neutral" | "warn" }) {
  const warn = tone === "warn";
  return (
    <div className={`rounded-xl p-3.5 sm:p-4 ${warn ? "" : "bg-page ring-1 ring-line"}`} style={warn ? toneBox("warn") : undefined}>
      <p className="text-sm font-bold" style={warn ? { color: toneStyle("warn").color } : undefined}>{title}</p>
      <ul className="mt-2 space-y-1.5">
        {items.map((it, i) => (
          <li key={i} className="flex gap-2.5 text-sm leading-snug text-muted">
            <span aria-hidden className={`mt-[7px] h-1.5 w-1.5 flex-shrink-0 rounded-full ${warn ? "bg-warn" : "bg-primary"}`} />
            <span className="min-w-0">{it}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
