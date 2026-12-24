"use client";
// Piezas de los formularios de la cuenta (acceso, registro, nueva contraseña y perfil): cada campo con su etiqueta y su
// error unidos, y los avisos que el lector de pantalla dice solos.
import { useId, useState, type InputHTMLAttributes, type ReactNode, type Ref } from "react";
import { AlertCircle, CheckCircle2, Eye, EyeOff, Loader2 } from "lucide-react";
import { toneBox } from "@/lib/tones";
import { MIN_PASSWORD, passwordStrength } from "./password";
import { findCode, typedCode } from "./readCode";

export const validEmail = (v: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim());

/** Lleva el cursor al primer campo con error (tras pintarlos). */
export const focusInvalid = (form: HTMLElement) => {
  window.setTimeout(() => form.querySelector<HTMLElement>("[aria-invalid=true]")?.focus(), 60);
};

/** Aviso de error de un formulario. */
export function FormError({ children, className = "" }: { children: ReactNode; className?: string }) {
  if (!children) return null;
  return (
    <div role="alert" className={`flex items-start gap-2.5 rounded-xl px-3.5 py-3 text-sm font-medium leading-snug ${className}`} style={toneBox("danger")}>
      <AlertCircle size={18} className="mt-px flex-shrink-0" aria-hidden />
      <div className="min-w-0">{children}</div>
    </div>
  );
}

/** «Guardado»: siempre en la página (vacío) para que el lector de pantalla lo anuncie al aparecer. */
export function SavedNote({ show, children }: { show: boolean; children: ReactNode }) {
  return (
    <span role="status" className="inline-flex items-center gap-1.5 text-sm font-semibold text-ok">
      {show && <><CheckCircle2 size={17} aria-hidden /> {children}</>}
    </span>
  );
}

export function BusyButton({ busy, children, className = "btn-primary", ...rest }: { busy: boolean } & React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button type="submit" {...rest} aria-busy={busy} disabled={busy || rest.disabled} className={`btn ${className}`}>
      {busy && <Loader2 size={18} className="animate-spin" aria-hidden />}
      {children}
    </button>
  );
}

type FieldProps = Omit<InputHTMLAttributes<HTMLInputElement>, "onChange"> & {
  label: string;
  onChange: (value: string) => void;
  error?: ReactNode;
  help?: ReactNode;
  /** «opcional», al lado de la etiqueta. */
  note?: string;
  /** Enlace a la derecha de la etiqueta. */
  aside?: ReactNode;
  /** Botón dentro del campo, a la derecha. */
  inside?: ReactNode;
  inputRef?: Ref<HTMLInputElement>;
};

export function Field({ label, onChange, error, help, note, aside, inside, inputRef, className = "", ...input }: FieldProps) {
  const auto = useId();
  const id = input.id ?? auto;
  const described = error ? `${id}-error` : help ? `${id}-help` : undefined;
  return (
    <div className={className}>
      <div className="flex items-baseline justify-between gap-3">
        <label htmlFor={id} className="field-label">
          {label}{note && <span className="font-normal text-subtle"> ({note})</span>}
        </label>
        {aside}
      </div>
      <div className="relative">
        <input {...input} id={id} ref={inputRef} onChange={(e) => onChange(e.target.value)}
          aria-invalid={error ? true : undefined} aria-describedby={described}
          className={`field text-base sm:text-[15px] ${inside ? "pr-12" : ""}`} />
        {inside}
      </div>
      {error ? <p id={`${id}-error`} role="alert" className="field-error">{error}</p>
        : help ? <p id={`${id}-help`} className="field-help">{help}</p> : null}
    </div>
  );
}

export function PasswordField({ EN, ...props }: { EN: boolean } & Omit<FieldProps, "inside" | "type">) {
  const [show, setShow] = useState(false);
  const label = show ? (EN ? "Hide password" : "Ocultar contraseña") : (EN ? "Show password" : "Mostrar contraseña");
  return (
    <Field {...props} type={show ? "text" : "password"} autoCapitalize="none" autoCorrect="off" spellCheck={false}
      inside={
        <button type="button" onClick={() => setShow(!show)} aria-label={label} title={label}
          className="absolute right-0.5 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-lg text-subtle hover:text-ink">
          {show ? <EyeOff size={19} aria-hidden /> : <Eye size={19} aria-hidden />}
        </button>
      } />
  );
}

const LEVEL = [
  { es: "Muy corta", en: "Too short", color: "var(--danger)" },
  { es: "Débil", en: "Weak", color: "var(--danger)" },
  { es: "Regular", en: "Fair", color: "var(--warn)" },
  { es: "Buena", en: "Good", color: "var(--info)" },
  { es: "Fuerte", en: "Strong", color: "var(--ok)" },
];

/** Qué tan difícil es de adivinar la contraseña nueva, y qué hacer para mejorarla. */
export function PasswordMeter({ password, personal, EN }: { password: string; personal?: (string | undefined)[]; EN: boolean }) {
  if (!password) {
    return <p className="field-help">{EN ? `At least ${MIN_PASSWORD} characters. Three or four words together work great.` : `Mínimo ${MIN_PASSWORD} caracteres. Tres o cuatro palabras juntas funcionan muy bien.`}</p>;
  }
  const level = passwordStrength(password, personal);
  const missing = MIN_PASSWORD - password.length;
  const tip = level === 0
    ? (EN ? `${missing} more ${missing === 1 ? "character" : "characters"} to go` : `${missing === 1 ? "falta" : "faltan"} ${missing} ${missing === 1 ? "carácter" : "caracteres"}`)
    : level === 1 ? (EN ? "easy to guess: make it longer and avoid common words or your name" : "fácil de adivinar: hazla más larga y sin palabras comunes ni tu nombre")
    : level === 2 ? (EN ? "add another word to make it safer" : "agrégale otra palabra para que sea más segura")
    : "";
  return (
    <div className="mt-2.5">
      <div className="flex gap-1.5" aria-hidden>
        {[1, 2, 3, 4].map((i) => (
          <span key={i} className="h-1.5 flex-1 rounded-full transition-colors" style={{ background: i <= level ? LEVEL[level].color : "var(--border)" }} />
        ))}
      </div>
      <p className="mt-1.5 text-[13px] text-muted" aria-live="polite">
        <strong style={{ color: LEVEL[level].color }}>{EN ? LEVEL[level].en : LEVEL[level].es}</strong>{tip && `: ${tip}`}
      </p>
    </div>
  );
}

/**
 * Código de 6 cifras. Es UN solo campo (transparente) sobre seis casillas: así funcionan pegar «Tu código es 123 456», el
 * código que sugiere el teclado del celular y el lector de pantalla. Al completar las 6 cifras avisa solo.
 */
export function CodeInput({ value, onChange, onComplete, invalid, disabled, EN, inputRef, describedBy }: {
  value: string; onChange: (code: string) => void; onComplete: (code: string) => void;
  invalid?: boolean; disabled?: boolean; EN: boolean; inputRef?: Ref<HTMLInputElement>; describedBy?: string;
}) {
  const active = Math.min(value.length, 5);
  const take = (code: string) => {
    onChange(code);
    if (code.length === 6 && code !== value) onComplete(code);
  };
  return (
    <div className="group relative mx-auto max-w-[340px]">
      <div className="grid grid-cols-6 gap-2" aria-hidden>
        {Array.from({ length: 6 }, (_, i) => (
          <span key={i} data-active={i === active}
            className={`flex h-14 items-center justify-center rounded-xl border bg-card text-2xl font-bold tabular-nums text-ink transition-colors
              ${invalid ? "border-danger" : value[i] ? "border-primary" : "border-line-strong"}
              group-focus-within:data-[active=true]:border-primary group-focus-within:data-[active=true]:ring-3 group-focus-within:data-[active=true]:ring-primary/25`}>
            {value[i] ?? (i === active && <span className="hidden h-6 w-0.5 animate-pulse rounded-full bg-primary group-focus-within:block" />)}
          </span>
        ))}
      </div>
      <input ref={inputRef} type="text" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]*" disabled={disabled}
        aria-label={EN ? "6-digit code" : "Código de 6 cifras"} aria-invalid={invalid || undefined} aria-describedby={describedBy}
        value={value}
        onChange={(e) => take(typedCode(e.target.value, value))}
        onPaste={(e) => { // lo pegado reemplaza lo escrito; si no trae un código, no se gasta un intento
          e.preventDefault();
          const code = findCode(e.clipboardData.getData("text"));
          if (code) take(code);
        }}
        // El autorrelleno del navegador pinta el campo de celeste y taparía las casillas.
        className="absolute inset-0 h-full w-full cursor-text border-0 bg-transparent text-center text-base text-transparent caret-transparent outline-none selection:bg-transparent autofill:[-webkit-text-fill-color:transparent] autofill:[transition:background-color_99999s]" />
    </div>
  );
}
