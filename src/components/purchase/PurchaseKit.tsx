"use client";
// Piezas de la página de compra (plantilla para todos los productos):
//   Step         → recuadro numerado ("1. Elige la cantidad", "2. Tus datos").
//   OptionGrid   → opciones a elegir (con imagen: filas en el celular y tarjetas en pantallas
//                  grandes; sin imagen: tarjetas compactas de 2 en 2 / 4 en 4).
//   AllAmounts   → «Ver todas las cantidades»: lista compacta y plegada, cuando son muchas para tarjetas grandes.
//   TextField    → campo con etiqueta, ayuda y error claros.
//   ChoiceChips  → elegir una opción entre varias (p. ej. con qué inicias sesión).
//   OrderSummary → resumen con total y botones (fijo al bajar en computadora).
//   MobileBuyBar → total y "Comprar" siempre visibles abajo en el celular.
//   HowItWorks   → los 3 pasos del pedido y las preguntas frecuentes, plegables.
//   PurchaseTabs / PurchaseCrumbs / PurchaseHeader → pestañas del juego, migas y título.
//   NoticeBox / InfoList → avisos de color y listas (requisitos, qué incluye).
//   AccessNotice → "tus datos se envían por WhatsApp" (o por el chat seguro del pedido).
import { forwardRef, useEffect, useRef, useState, type ReactNode } from "react";
import Image from "next/image";
import Link from "next/link";
import { Check, ChevronDown, ChevronRight, Heart, Loader2, Lock, MessageCircle, Shield, ShoppingCart, Zap } from "lucide-react";
import { usePreferences } from "@/context/PreferencesContext";
import { clubCodeOption, deliveryKind, needsAccess } from "@/lib/paymentProof";
import OffHoursNotice from "@/components/ui/OffHoursNotice";

export const BADGE_CLASS: Record<string, string> = {
  "Popular":"badge-popular", "Oferta":"badge-oferta", "Mejor valor":"badge-valor", "Nuevo":"badge-nuevo",
};

const discount = (price: number, old: number) => (old > price ? Math.round((1 - price / old) * 100) : 0);

// ── Paso numerado ────────────────────────────────────────────────────────────
export const Step = forwardRef<HTMLElement, { n: number; title: string; hint?: string; children: ReactNode }>(
  function Step({ n, title, hint, children }, ref) {
    return (
      <section ref={ref} className="rounded-2xl p-4 sm:p-6 scroll-mt-40"
        style={{ background:"var(--card)", border:"1px solid var(--border)" }}>
        <header className="flex items-center gap-3 mb-4">
          <span className="w-7 h-7 rounded-full flex items-center justify-center text-sm font-bold flex-shrink-0"
            style={{ background:"var(--primary)", color:"var(--on-primary)" }}>{n}</span>
          <div>
            <h2 className="text-base font-bold leading-tight" style={{ color:"var(--text)" }}>{title}</h2>
            {hint && <p className="text-xs mt-0.5" style={{ color:"var(--text-subtle)" }}>{hint}</p>}
          </div>
        </header>
        {children}
      </section>
    );
  },
);

// ── Opciones ─────────────────────────────────────────────────────────────────
export interface PurchaseOption {
  id: string; title: string; img?: string; price: number; priceOld: number; badge?: string; badgeLabel?: string;
  /** Línea corta debajo del nombre (qué incluye, región…). */
  subtitle?: string;
  /** Texto delante del precio, p. ej. "Desde". */
  pricePrefix?: string;
  /** "contain" para imágenes cuadradas (se ven completas sobre fondo suave). */
  imgFit?: "cover" | "contain";
}

export function OptionGrid({ options, selected, onSelect, label, oneRow = false }: {
  options: PurchaseOption[]; selected: string | null; onSelect: (id: string) => void; label: string;
  /** En pantallas grandes, cinco tarjetas en una sola fila (en vez de cuatro y una suelta). */
  oneRow?: boolean;
}) {
  const { formatPrice } = usePreferences();
  const withImages = options.some((o) => o.img);
  return (
    <div role="radiogroup" aria-label={label}
      className={`grid gap-2.5 sm:gap-3 ${withImages ? `grid-cols-1 sm:grid-cols-2 ${oneRow ? "xl:grid-cols-5" : "xl:grid-cols-4"}` : "grid-cols-2 sm:grid-cols-4"}`}>
      {options.map((o) => {
        const active = o.id === selected;
        const pct = discount(o.price, o.priceOld);
        return (
          <button key={o.id} type="button" role="radio" aria-checked={active} onClick={() => onSelect(o.id)}
            className={`group relative rounded-xl overflow-hidden flex items-stretch text-left transition-all duration-150 hover:border-[var(--primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)] ${withImages ? "xl:flex-col" : "flex-col"}`}
            style={{
              background: active ? "color-mix(in srgb, var(--primary) 7%, var(--card))" : "var(--card)",
              border: `2px solid ${active ? "var(--primary)" : "var(--border)"}`,
            }}>
            {o.img && (
              <div className="relative w-[72px] xl:w-full flex-shrink-0 overflow-hidden" style={{ aspectRatio:"3/4" }}>
                {/* El corte es el de `xl:` (min-width): con max-width, a 1280 px exactos se pedía la chica y se veía pixelada. */}
                <Image src={o.img} alt="" fill quality={90} sizes="(min-width: 1280px) 200px, 72px"
                  className={o.imgFit === "contain" ? "object-contain" : "object-cover"}
                  style={o.imgFit === "contain" ? { background:"color-mix(in srgb, var(--primary) 10%, var(--card))" } : undefined} />
              </div>
            )}
            <div className={`flex-1 min-w-0 flex flex-col gap-1 ${o.img ? "p-3 justify-center" : "p-3 sm:p-4 justify-start"}`}>
              <div className={`flex items-center gap-x-2 gap-y-1.5 flex-wrap pr-7 ${o.img ? "xl:pr-0" : ""}`}>
                {/* Nombres cortos (cantidades) en una línea; los largos (paquetes) pueden partirse. */}
                <span className={`text-sm font-bold leading-snug ${o.title.length > 20 ? "" : "whitespace-nowrap"}`} style={{ color:"var(--text)" }}>{o.title}</span>
                {o.badge && (
                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${BADGE_CLASS[o.badge] ?? "badge-popular"}`}>
                    {o.badgeLabel ?? o.badge}
                  </span>
                )}
              </div>
              {o.subtitle && (
                <span className="text-xs leading-snug" style={{ color:"var(--text-muted)" }}>{o.subtitle}</span>
              )}
              <span className={`text-lg font-extrabold leading-none ${o.img ? "" : "mt-auto pt-1"}`} style={{ color:"var(--text)" }}>
                {o.pricePrefix && <span className="text-xs font-semibold mr-1" style={{ color:"var(--text-muted)" }}>{o.pricePrefix}</span>}
                {formatPrice(o.price)}
              </span>
              {pct > 0 && (
                <span className="text-xs flex items-center gap-x-1.5 flex-wrap">
                  <span className="line-through whitespace-nowrap" style={{ color:"var(--text-subtle)" }}>{formatPrice(o.priceOld)}</span>
                  <span className="font-bold" style={{ color:"#059669" }}>-{pct}%</span>
                </span>
              )}
            </div>
            {/* Marca de elegido: círculo vacío / con check (se entiende como "opción") */}
            <span className="absolute top-2 right-2 w-6 h-6 rounded-full flex items-center justify-center transition-all"
              style={active
                ? { background:"var(--primary)", color:"var(--on-primary)" }
                : { background:"var(--card)", border:"2px solid var(--border)" }}>
              {active && <Check size={14} strokeWidth={3} />}
            </span>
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
    <div className="mt-3 rounded-xl overflow-hidden" style={{ border:"1px solid var(--border)" }}>
      <button type="button" onClick={() => setOpen(!open)} aria-expanded={open}
        className="w-full flex items-center justify-between gap-3 px-4 py-3 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--primary)]"
        style={{ background:"var(--bg)", color:"var(--text)" }}>
        <span>
          <span className="block text-sm font-bold">{title}</span>
          <span className="block text-xs mt-0.5" style={{ color:"var(--text-muted)" }}>{hint}</span>
        </span>
        <ChevronDown size={18} className={`flex-shrink-0 transition-transform ${open ? "rotate-180" : ""}`} style={{ color:"var(--text-subtle)" }} />
      </button>
      {open && (
        <div role="group" aria-label={title} className="grid grid-cols-3 sm:grid-cols-5 lg:grid-cols-6 gap-2 p-3" style={{ borderTop:"1px solid var(--border)" }}>
          {options.map((o) => {
            const active = o.id === selected;
            return (
              <button key={o.id} type="button" aria-pressed={active} aria-label={`${o.name}, ${formatPrice(o.price)}`} onClick={() => onSelect(o.id)}
                className="rounded-lg px-1.5 py-2.5 text-center transition-colors hover:border-[var(--primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)]"
                style={{
                  background: active ? "color-mix(in srgb, var(--primary) 9%, var(--card))" : "var(--card)",
                  border: `1.5px solid ${active ? "var(--primary)" : "var(--border)"}`,
                }}>
                <span className="block text-[15px] font-extrabold leading-tight" style={{ color: active ? "var(--primary)" : "var(--text)" }}>{o.label}</span>
                <span className="block text-xs mt-0.5 whitespace-nowrap" style={{ color:"var(--text-muted)" }}>{formatPrice(o.price)}</span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

// ── Campo de texto ───────────────────────────────────────────────────────────
export function TextField({ id, label, value, onChange, placeholder, hint, error, autoComplete }: {
  id: string; label: string; value: string; onChange: (v: string) => void;
  placeholder?: string; hint?: ReactNode; error?: string; autoComplete?: string;
}) {
  return (
    <div>
      <label htmlFor={id} className="block text-sm font-semibold mb-1.5" style={{ color:"var(--text)" }}>{label}</label>
      <input id={id} type="text" value={value} placeholder={placeholder} autoComplete={autoComplete}
        aria-invalid={!!error} aria-describedby={hint || error ? `${id}-help` : undefined}
        onChange={(e) => onChange(e.target.value)}
        className="w-full h-12 px-4 rounded-xl text-[15px] outline-none transition-shadow focus:ring-2 focus:ring-[var(--primary)]"
        style={{ background:"var(--bg)", border:`1.5px solid ${error ? "#DC2626" : "var(--border)"}`, color:"var(--text)" }} />
      {(error || hint) && (
        <p id={`${id}-help`} className="text-xs mt-1.5 flex items-start gap-1.5"
          style={{ color: error ? "#DC2626" : "var(--text-subtle)" }}>
          {error ?? hint}
        </p>
      )}
    </div>
  );
}

// ── Elegir una opción (chips) ────────────────────────────────────────────────
export function ChoiceChips({ label, options, value, onChange, error }: {
  /** wide: ocupa dos casillas (nombres largos, p. ej. "Central de Entrenadores Pokémon"). */
  label: string; options: { id: string; label: string; icon?: ReactNode; wide?: boolean }[];
  value: string | null; onChange: (id: string) => void; error?: string;
}) {
  return (
    <fieldset>
      <legend className="block text-sm font-semibold mb-2" style={{ color:"var(--text)" }}>{label}</legend>
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        {options.map((o) => {
          const active = value === o.id;
          return (
            <button key={o.id} type="button" aria-pressed={active} onClick={() => onChange(o.id)}
              className={`h-11 px-3 rounded-xl flex items-center gap-2 text-sm font-semibold transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)] ${o.wide ? "col-span-2" : ""}`}
              style={{
                background: active ? "color-mix(in srgb, var(--primary) 8%, var(--card))" : "var(--bg)",
                border: `1.5px solid ${active ? "var(--primary)" : error ? "#DC2626" : "var(--border)"}`,
                color: active ? "var(--primary)" : "var(--text)",
              }}>
              {o.icon && <span className="flex-shrink-0" style={{ color: active ? "var(--primary)" : "var(--text-muted)" }}>{o.icon}</span>}
              <span className="truncate">{o.label}</span>
            </button>
          );
        })}
      </div>
      {error && <p className="text-xs mt-1.5" style={{ color:"#DC2626" }}>{error}</p>}
    </fieldset>
  );
}

// ── Resumen y botones ────────────────────────────────────────────────────────
// Sin nada elegido (price = null): muestra "Elige…" y los botones llevan a elegir.
// `children`: datos que se piden junto al pedido (p. ej. el Epic ID de los pases).
// `accessSlugs`: slugs del carrito de lo elegido (o de todas las opciones si no hay nada elegido).
// Con ellos se sabe si la entrega va sin acceso a la cuenta (regalo, UID, grupo, código, enlace):
// "Sin contraseña"; si no, "Acceso cifrado" (el acceso se envía con el botón seguro del chat).
export function OrderSummary({ img, title, rows, price, priceOld, inCart, added, wished, onBuy, onAdd, onWish, notice, checking = false, accessSlugs, children }: {
  img?: string; title: string; rows: { label: string; value: string }[];
  price: number | null; priceOld: number | null; inCart: boolean; added: boolean; wished: boolean;
  onBuy: () => void; onAdd: () => void; onWish: () => void; notice?: string | null;
  /** Se está comprobando el ID del jugador antes de seguir. */
  checking?: boolean;
  accessSlugs?: string[]; children?: ReactNode;
}) {
  const { formatPrice, lang } = usePreferences();
  const EN = lang === "EN";
  const noAccess = !!accessSlugs?.length && !needsAccess(deliveryKind(accessSlugs));
  // Club Global: lo activa él con un código o lo activamos con su cuenta (elige tras pagar).
  const clubCode = !!accessSlugs?.length && clubCodeOption(accessSlugs);
  const saving = price != null && priceOld != null && priceOld > price ? priceOld - price : 0;
  return (
    <aside className="rounded-2xl overflow-hidden" style={{ background:"var(--card)", border:"1px solid var(--border)" }}>
      <div className="p-5 flex items-center gap-4" style={{ borderBottom:"1px solid var(--border)" }}>
        {img && (
          <div className="relative w-14 flex-shrink-0 rounded-lg overflow-hidden" style={{ aspectRatio:"3/4" }}>
            <Image src={img} alt="" fill quality={90} sizes="56px" className="object-cover" />
          </div>
        )}
        <div className="flex-1 min-w-0">
          <p className="text-xs" style={{ color:"var(--text-subtle)" }}>{EN ? "Your order" : "Tu pedido"}</p>
          <p className="text-base font-bold leading-tight" style={{ color: price == null ? "var(--text-muted)" : "var(--text)" }}>{title}</p>
        </div>
        {price != null && <button type="button" onClick={onWish} aria-pressed={wished}
          aria-label={wished ? (EN ? "Remove from wishlist" : "Quitar de favoritos") : (EN ? "Add to wishlist" : "Guardar en favoritos")}
          className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 transition-colors"
          style={{ border:"1px solid var(--border)", background: wished ? "rgba(239,68,68,0.08)" : "transparent" }}>
          <Heart size={18} style={{ color: wished ? "#EF4444" : "var(--text-muted)" }} fill={wished ? "#EF4444" : "none"} />
        </button>}
      </div>

      <dl className="px-5 py-4 space-y-2.5 text-sm" style={{ borderBottom:"1px solid var(--border)" }}>
        {rows.map((r) => (
          <div key={r.label} className="flex justify-between gap-4">
            <dt style={{ color:"var(--text-muted)" }}>{r.label}</dt>
            <dd className="font-semibold text-right" style={{ color:"var(--text)" }}>{r.value}</dd>
          </div>
        ))}
        {saving > 0 && (
          <div className="flex justify-between gap-4">
            <dt style={{ color:"var(--text-muted)" }}>{EN ? "You save" : "Ahorras"}</dt>
            <dd className="font-semibold" style={{ color:"#059669" }}>{formatPrice(saving)}</dd>
          </div>
        )}
      </dl>

      {children && <div className="px-5 py-4" style={{ borderBottom:"1px solid var(--border)" }}>{children}</div>}

      <div className="p-5 space-y-3">
        <div className="flex items-end justify-between gap-3">
          <span className="text-sm font-semibold" style={{ color:"var(--text)" }}>Total</span>
          <span className="text-right">
            {saving > 0 && priceOld != null && <span className="block text-xs line-through" style={{ color:"var(--text-subtle)" }}>{formatPrice(priceOld)}</span>}
            <span className="text-3xl font-extrabold leading-none" style={{ color: price == null ? "var(--text-subtle)" : "var(--text)" }}>{price == null ? "—" : formatPrice(price)}</span>
          </span>
        </div>

        <OffHoursNotice variant="compact" />

        {notice && (
          <p role="alert" className="text-xs font-semibold rounded-lg px-3 py-2"
            style={{ color:"#B91C1C", background:"rgba(220,38,38,0.08)" }}>{notice}</p>
        )}

        <button type="button" onClick={onBuy} disabled={checking} aria-busy={checking}
          className="w-full h-13 py-3.5 rounded-xl text-base font-bold flex items-center justify-center gap-2 transition-all hover:brightness-110 active:scale-[0.99] disabled:opacity-80 disabled:cursor-wait"
          style={{ background:"var(--primary)", color:"var(--on-primary)" }}>
          {checking ? <><Loader2 size={18} className="animate-spin" /> {EN ? "Checking…" : "Comprobando…"}</>
            : <><Zap size={18} /> {EN ? "Buy now" : "Comprar ahora"}</>}
        </button>
        <button type="button" onClick={onAdd} disabled={checking}
          className="w-full py-3 rounded-xl text-sm font-bold flex items-center justify-center gap-2 transition-colors disabled:opacity-60"
          style={{ border:"1.5px solid var(--border)", color:"var(--text)", background:"transparent" }}>
          {added || inCart ? <Check size={16} style={{ color:"#059669" }} /> : <ShoppingCart size={16} />}
          {added ? (EN ? "Added to cart" : "¡Agregado al carrito!") : inCart ? (EN ? "In your cart" : "Ya está en tu carrito") : (EN ? "Add to cart" : "Agregar al carrito")}
        </button>

        <ul className="pt-2 grid grid-cols-3 gap-2 text-[11px] text-center" style={{ color:"var(--text-muted)" }}>
          <li className="flex flex-col items-center gap-1"><Shield size={16} style={{ color:"#059669" }} />{EN ? "Secure payment" : "Pago seguro"}</li>
          <li className="flex flex-col items-center gap-1"><Lock size={16} style={{ color:"var(--primary)" }} />
            {noAccess ? (EN ? "No password" : "Sin contraseña") : clubCode ? (EN ? "Code or access" : "Código o acceso") : (EN ? "Encrypted access" : "Acceso cifrado")}
          </li>
          <li className="flex flex-col items-center gap-1"><MessageCircle size={16} style={{ color:"#25D366" }} />{EN ? "WhatsApp help" : "Ayuda por WhatsApp"}</li>
        </ul>
      </div>
    </aside>
  );
}

// ── Barra inferior en el celular ─────────────────────────────────────────────
export function MobileBuyBar({ title, price, onBuy, checking = false }: { title: string; price: number | null; onBuy: () => void; checking?: boolean }) {
  const { formatPrice, lang } = usePreferences();
  return (
    <div className="lg:hidden fixed inset-x-0 bottom-0 z-40 px-4 pt-3 flex items-center gap-3"
      style={{ background:"var(--card)", borderTop:"1px solid var(--border)", boxShadow:"0 -8px 24px rgba(0,0,0,0.08)",
        paddingBottom:"max(12px, env(safe-area-inset-bottom))" }}>
      <div className="flex-1 min-w-0">
        <p className="text-xs truncate" style={{ color:"var(--text-subtle)" }}>{title}</p>
        <p className="text-xl font-extrabold leading-tight" style={{ color:"var(--text)" }}>{price == null ? "—" : formatPrice(price)}</p>
      </div>
      <button type="button" onClick={onBuy} disabled={checking} aria-busy={checking}
        className="px-6 py-3.5 rounded-xl text-base font-bold flex items-center gap-2 disabled:opacity-80"
        style={{ background:"var(--primary)", color:"var(--on-primary)" }}>
        {checking ? <Loader2 size={18} className="animate-spin" /> : <Zap size={18} />}
        {checking ? (lang === "EN" ? "Checking…" : "Comprobando…") : lang === "EN" ? "Buy now" : "Comprar"}
      </button>
    </div>
  );
}

// ── Cómo funciona + preguntas ────────────────────────────────────────────────
export function HowItWorks({ steps, faqs }: { steps: { title: string; text: string }[]; faqs: { q: string; a: ReactNode }[] }) {
  const { lang } = usePreferences();
  const [open, setOpen] = useState<number | null>(null);
  return (
    <section className="rounded-2xl p-4 sm:p-6" style={{ background:"var(--card)", border:"1px solid var(--border)" }}>
      <h2 className="text-base font-bold mb-4" style={{ color:"var(--text)" }}>{lang === "EN" ? "How it works" : "¿Cómo funciona?"}</h2>
      <ol className="grid sm:grid-cols-3 gap-3 mb-5">
        {steps.map((s, i) => (
          <li key={s.title} className="rounded-xl p-4" style={{ background:"var(--bg)", border:"1px solid var(--border)" }}>
            <span className="text-xs font-bold" style={{ color:"var(--primary)" }}>{lang === "EN" ? "Step" : "Paso"} {i + 1}</span>
            <p className="text-sm font-bold mt-1" style={{ color:"var(--text)" }}>{s.title}</p>
            <p className="text-xs mt-1 leading-relaxed" style={{ color:"var(--text-muted)" }}>{s.text}</p>
          </li>
        ))}
      </ol>
      <div className="divide-y" style={{ borderTop:"1px solid var(--border)", borderColor:"var(--border)" }}>
        {faqs.map((f, i) => {
          const isOpen = open === i;
          return (
            <div key={f.q} style={{ borderColor:"var(--border)" }}>
              <button type="button" aria-expanded={isOpen} onClick={() => setOpen(isOpen ? null : i)}
                className="w-full py-3.5 flex items-center justify-between gap-3 text-left text-sm font-semibold"
                style={{ color:"var(--text)" }}>
                {f.q}
                <ChevronDown size={18} className="flex-shrink-0 transition-transform" style={{ transform: isOpen ? "rotate(180deg)" : "none", color:"var(--text-muted)" }} />
              </button>
              {isOpen && <div className="pb-4 text-sm leading-relaxed" style={{ color:"var(--text-muted)" }}>{f.a}</div>}
            </div>
          );
        })}
      </div>
    </section>
  );
}

// ── Pestañas del juego (fijas arriba) ────────────────────────────────────────
/** keepScroll: cambiar de pestaña dentro de la misma página no la sube al inicio. */
export function PurchaseTabs({ tabs, active }: {
  tabs: { id: string; label: string; href: string; keepScroll?: boolean }[]; active: string;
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
          <Link key={tab.id} href={tab.href} scroll={tab.keepScroll ? false : undefined}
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

// ── Migas: Inicio › Juego › Sección ──────────────────────────────────────────
export function PurchaseCrumbs({ EN, game, href, label }: { EN: boolean; game: string; href: string; label: string }) {
  return (
    <nav aria-label="breadcrumb" className="flex items-center gap-1.5 text-xs mb-4 flex-wrap" style={{ color:"var(--text-subtle)" }}>
      <Link href="/" className="hover:underline">{EN ? "Home" : "Inicio"}</Link><ChevronRight size={12} />
      <Link href={href} className="hover:underline">{game}</Link><ChevronRight size={12} />
      <span style={{ color:"var(--text-muted)" }}>{label}</span>
    </nav>
  );
}

// ── Título y una línea con lo más importante ─────────────────────────────────
export function PurchaseHeader({ title, line, rating }: { title: string; line: string; rating?: ReactNode }) {
  return (
    <header className="mb-6">
      <h1 className="text-2xl sm:text-3xl font-extrabold" style={{ color:"var(--text)" }}>{title}</h1>
      <p className="text-sm mt-1 flex items-center gap-x-3 gap-y-1 flex-wrap" style={{ color:"var(--text-muted)" }}>
        <span>{line}</span>{rating}
      </p>
    </header>
  );
}

// ── Aviso de color con ícono ─────────────────────────────────────────────────
export function NoticeBox({ color, icon, title, children }: { color: string; icon: ReactNode; title: string; children: ReactNode }) {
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
export function AccessNotice({ viaChat, EN, account }: { viaChat: boolean; EN: boolean; account?: string }) {
  if (viaChat) {
    return (
      <NoticeBox color="#059669" icon={<Lock size={17} />}
        title={EN ? `Your ${account ? `${account} ` : ""}account access, sent securely` : `El acceso a tu cuenta${account ? ` de ${account}` : ""}, de forma segura`}>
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
        ? `After paying, we'll ask for your ${account ? `${account} ` : ""}account access on WhatsApp. Many accounts have two-step verification, so we'll ask you for the code you receive. Never type your password on the website.`
        : `Después de pagar te pedimos el acceso a tu cuenta${account ? ` de ${account}` : ""} por WhatsApp. Muchas cuentas tienen verificación en dos pasos, así que te pediremos el código que te llegue. Nunca escribas tu contraseña en la web.`}
    </NoticeBox>
  );
}

// ── Lista con viñetas (requisitos, qué incluye) ──────────────────────────────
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
