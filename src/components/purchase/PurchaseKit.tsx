"use client";
// Piezas de la página de compra (plantilla para todos los productos):
//   Step         → recuadro numerado ("1. Elige la cantidad", "2. Tus datos").
//   OptionGrid   → opciones a elegir (con imagen: filas en el celular y tarjetas en pantallas
//                  grandes; sin imagen: tarjetas compactas de 2 en 2 / 4 en 4).
//   TextField    → campo con etiqueta, ayuda y error claros.
//   ChoiceChips  → elegir una opción entre varias (p. ej. con qué inicias sesión).
//   OrderSummary → resumen con total y botones (fijo al bajar en computadora).
//   MobileBuyBar → total y "Comprar" siempre visibles abajo en el celular.
//   HowItWorks   → los 3 pasos del pedido y las preguntas frecuentes, plegables.
import { forwardRef, useState, type ReactNode } from "react";
import Image from "next/image";
import { Check, ChevronDown, Heart, Lock, MessageCircle, Shield, ShoppingCart, Zap } from "lucide-react";
import { usePreferences } from "@/context/PreferencesContext";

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

export function OptionGrid({ options, selected, onSelect, label }: {
  options: PurchaseOption[]; selected: string | null; onSelect: (id: string) => void; label: string;
}) {
  const { formatPrice } = usePreferences();
  const withImages = options.some((o) => o.img);
  return (
    <div role="radiogroup" aria-label={label}
      className={`grid gap-2.5 sm:gap-3 ${withImages ? "grid-cols-1 sm:grid-cols-2 xl:grid-cols-4" : "grid-cols-2 sm:grid-cols-4"}`}>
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
                <Image src={o.img} alt="" fill sizes="(max-width: 1280px) 72px, 200px"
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
                <span className="text-xs flex items-center gap-1.5">
                  <span className="line-through" style={{ color:"var(--text-subtle)" }}>{formatPrice(o.priceOld)}</span>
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
  label: string; options: { id: string; label: string; icon?: ReactNode }[];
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
              className="h-11 px-3 rounded-xl flex items-center gap-2 text-sm font-semibold transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)]"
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
export function OrderSummary({ img, title, rows, price, priceOld, inCart, added, wished, onBuy, onAdd, onWish, notice, children }: {
  img?: string; title: string; rows: { label: string; value: string }[];
  price: number | null; priceOld: number | null; inCart: boolean; added: boolean; wished: boolean;
  onBuy: () => void; onAdd: () => void; onWish: () => void; notice?: string | null; children?: ReactNode;
}) {
  const { formatPrice, lang } = usePreferences();
  const EN = lang === "EN";
  const saving = price != null && priceOld != null && priceOld > price ? priceOld - price : 0;
  return (
    <aside className="rounded-2xl overflow-hidden" style={{ background:"var(--card)", border:"1px solid var(--border)" }}>
      <div className="p-5 flex items-center gap-4" style={{ borderBottom:"1px solid var(--border)" }}>
        {img && (
          <div className="relative w-14 flex-shrink-0 rounded-lg overflow-hidden" style={{ aspectRatio:"3/4" }}>
            <Image src={img} alt="" fill sizes="56px" className="object-cover" />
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

        {notice && (
          <p role="alert" className="text-xs font-semibold rounded-lg px-3 py-2"
            style={{ color:"#B91C1C", background:"rgba(220,38,38,0.08)" }}>{notice}</p>
        )}

        <button type="button" onClick={onBuy}
          className="w-full h-13 py-3.5 rounded-xl text-base font-bold flex items-center justify-center gap-2 transition-all hover:brightness-110 active:scale-[0.99]"
          style={{ background:"var(--primary)", color:"var(--on-primary)" }}>
          <Zap size={18} /> {EN ? "Buy now" : "Comprar ahora"}
        </button>
        <button type="button" onClick={onAdd}
          className="w-full py-3 rounded-xl text-sm font-bold flex items-center justify-center gap-2 transition-colors"
          style={{ border:"1.5px solid var(--border)", color:"var(--text)", background:"transparent" }}>
          {added || inCart ? <Check size={16} style={{ color:"#059669" }} /> : <ShoppingCart size={16} />}
          {added ? (EN ? "Added to cart" : "¡Agregado al carrito!") : inCart ? (EN ? "In your cart" : "Ya está en tu carrito") : (EN ? "Add to cart" : "Agregar al carrito")}
        </button>

        <ul className="pt-2 grid grid-cols-3 gap-2 text-[11px] text-center" style={{ color:"var(--text-muted)" }}>
          <li className="flex flex-col items-center gap-1"><Shield size={16} style={{ color:"#059669" }} />{EN ? "Secure payment" : "Pago seguro"}</li>
          <li className="flex flex-col items-center gap-1"><Lock size={16} style={{ color:"var(--primary)" }} />{EN ? "No password" : "Sin contraseña"}</li>
          <li className="flex flex-col items-center gap-1"><MessageCircle size={16} style={{ color:"#25D366" }} />{EN ? "WhatsApp help" : "Ayuda por WhatsApp"}</li>
        </ul>
      </div>
    </aside>
  );
}

// ── Barra inferior en el celular ─────────────────────────────────────────────
export function MobileBuyBar({ title, price, onBuy }: { title: string; price: number | null; onBuy: () => void }) {
  const { formatPrice, lang } = usePreferences();
  return (
    <div className="lg:hidden fixed inset-x-0 bottom-0 z-40 px-4 pt-3 flex items-center gap-3"
      style={{ background:"var(--card)", borderTop:"1px solid var(--border)", boxShadow:"0 -8px 24px rgba(0,0,0,0.08)",
        paddingBottom:"max(12px, env(safe-area-inset-bottom))" }}>
      <div className="flex-1 min-w-0">
        <p className="text-xs truncate" style={{ color:"var(--text-subtle)" }}>{title}</p>
        <p className="text-xl font-extrabold leading-tight" style={{ color:"var(--text)" }}>{price == null ? "—" : formatPrice(price)}</p>
      </div>
      <button type="button" onClick={onBuy}
        className="px-6 py-3.5 rounded-xl text-base font-bold flex items-center gap-2"
        style={{ background:"var(--primary)", color:"var(--on-primary)" }}>
        <Zap size={18} /> {lang === "EN" ? "Buy now" : "Comprar"}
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
