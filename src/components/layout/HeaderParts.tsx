"use client";
// Piezas de la cabecera: avatar, contador, menú desplegable y los selectores de idioma y moneda.
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { usePreferences, type Currency, type Lang } from "@/context/PreferencesContext";

/** Avatar del usuario: foto si la tiene, si no la inicial. */
export function UserAvatar({ user, size }: { user: { username?: string; avatar?: string }; size: number }) {
  return (
    <span className="flex flex-shrink-0 items-center justify-center overflow-hidden rounded-full bg-primary font-extrabold text-on-primary"
      style={{ width: size, height: size, fontSize: Math.round(size * 0.42) }} aria-hidden>
      {user.avatar
        // eslint-disable-next-line @next/next/no-img-element -- foto local en base64 (data URL)
        ? <img src={user.avatar} alt="" className="h-full w-full object-cover" />
        : (user.username?.[0] ?? "K").toUpperCase()}
    </span>
  );
}

/** Número sobre un icono (deseos, carrito). */
export function CountBadge({ n, className = "" }: { n: number; className?: string }) {
  if (n <= 0) return null;
  return (
    <span aria-hidden className={`absolute right-0 top-0 flex h-5 min-w-5 items-center justify-center rounded-full border-2 border-surface bg-primary px-1 text-[11px] font-extrabold leading-none text-on-primary ${className}`}>
      {n > 99 ? "99+" : n}
    </span>
  );
}

/** Punto de «mensajes sin leer». */
export function UnreadDot({ n, className = "right-1.5 top-1.5" }: { n: number; className?: string }) {
  return n > 0 ? <span aria-hidden className={`absolute h-3 w-3 rounded-full border-2 border-surface bg-danger ${className}`} /> : null;
}

/** Menú que cuelga de un botón: se cierra con Esc, al tocar fuera o al salir con el teclado. */
export function HeaderMenu({ label, button, buttonClass, width = 260, children }: {
  label: string; button: ReactNode; buttonClass: string; width?: number; children: (close: () => void) => ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const id = useId();

  useEffect(() => {
    if (!open) return;
    const outside = (e: PointerEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") { setOpen(false); trigger.current?.focus(); } };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", esc);
    return () => { document.removeEventListener("pointerdown", outside); document.removeEventListener("keydown", esc); };
  }, [open]);

  return (
    <div ref={box} className="relative" onBlur={(e) => { if (e.relatedTarget && !e.currentTarget.contains(e.relatedTarget)) setOpen(false); }}>
      <button ref={trigger} type="button" onClick={() => setOpen((o) => !o)} aria-label={label} aria-expanded={open} aria-controls={open ? id : undefined}
        className={`${buttonClass} ${open ? "bg-card-hover text-ink" : ""}`}>{button}</button>
      {open && (
        <div id={id} className="absolute right-0 top-full z-50 mt-2 overflow-hidden rounded-2xl border border-line bg-surface shadow-float" style={{ width }}>
          {children(() => setOpen(false))}
        </div>
      )}
    </div>
  );
}

function Segmented<T extends string>({ label, value, options, onPick }: {
  label: string; value: T; options: { value: T; label: string }[]; onPick: (v: T) => void;
}) {
  return (
    <div role="radiogroup" aria-label={label} className="flex gap-1 rounded-xl bg-sunken p-1">
      {options.map((o) => {
        const on = o.value === value;
        return (
          <button key={o.value} type="button" role="radio" aria-checked={on} onClick={() => onPick(o.value)}
            className={`flex min-h-11 flex-1 items-center justify-center rounded-lg px-2.5 text-[13px] lg:min-h-9 font-bold transition-colors ${on ? "bg-card text-primary shadow-soft" : "text-muted hover:text-ink"}`}>
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

/** Idioma y moneda. */
export function LangCurrency() {
  const { lang, currency, setLang, setCurrency } = usePreferences();
  const EN = lang === "EN";
  return (
    <>
      <div>
        <p className="mb-1.5 text-[13px] font-semibold text-muted">{EN ? "Language" : "Idioma"}</p>
        <Segmented<Lang> label={EN ? "Language" : "Idioma"} value={lang} onPick={setLang}
          options={[{ value: "ES", label: "Español" }, { value: "EN", label: "English" }]} />
      </div>
      <div>
        <p className="mb-1.5 text-[13px] font-semibold text-muted">{EN ? "Currency" : "Moneda"}</p>
        <Segmented<Currency> label={EN ? "Currency" : "Moneda"} value={currency} onPick={setCurrency}
          options={[{ value: "PEN", label: "Soles (S/)" }, { value: "USD", label: EN ? "Dollars ($)" : "Dólares ($)" }]} />
      </div>
    </>
  );
}
