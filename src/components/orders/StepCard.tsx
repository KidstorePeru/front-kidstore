import type { ReactNode } from "react";
import { Moon, type LucideIcon } from "lucide-react";
import { type NextOpening, openingLabel } from "@/lib/serviceHours";
import { type Tone, tone } from "@/lib/tones";
import { useServiceHours } from "@/lib/useServiceHours";

/** Tarjeta de «qué sigue»: arriba dice si le toca hacer algo a él o si solo tiene que esperar. */
export default function StepCard({ icon: Icon, tone: t, tag, title, text, top, children, id = "paso-titulo" }: {
  id?: string; /** Antes del título (en qué parada va). */ top?: ReactNode; icon: LucideIcon; tone: Tone; tag: string; title: string; text?: ReactNode; children?: ReactNode;
}) {
  return (
    <section aria-labelledby={id} className="panel p-4 lg:p-5" style={{ borderColor: `color-mix(in srgb, var(--${t}) 45%, var(--border))` }}>
      {top}
      <div className="flex items-start gap-3">
        <span className="flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-xl" style={tone(t)}><Icon size={22} aria-hidden /></span>
        <div className="min-w-0 flex-1">
          <p className="text-[13px] font-bold" style={{ color: `var(--${t})` }}>{tag}</p>
          <h2 id={id} className="text-[17px] font-bold leading-snug text-ink">{title}</h2>
          {text && <div className="mt-1 text-sm leading-relaxed text-muted">{text}</div>}
        </div>
      </div>
      {children && <div className="mt-3.5 space-y-3 empty:hidden">{children}</div>}
    </section>
  );
}

export const TAGS = {
  turn: { es: "Te toca a ti", en: "Your turn" },
  wait: { es: "No tienes que hacer nada", en: "Nothing to do for now" },
};

/** Cuándo volvemos a atender: «mañana a las 9:00 a. m.», sin que «a. m.» se parta. */
export const whenOpen = (next: NextOpening, EN: boolean) => openingLabel(next, EN).replace(/ (?=[ap]\. m\.|m\.|[AP]M)/g, "\u00a0");

/** Fuera de horario, en una línea: el saludo del chat y su cabecera ya lo cuentan. */
export function OffHoursLine({ EN }: { EN: boolean }) {
  const hours = useServiceHours();
  if (!hours || hours.open) return null;
  const when = whenOpen(hours.next, EN);
  return (
    <p role="note" className="flex items-start gap-2 rounded-xl bg-sunken px-3 py-2 text-[13px] leading-snug text-ink [text-wrap:pretty]">
      <Moon size={16} aria-hidden className="mt-px flex-shrink-0 text-violet" />
      {EN ? `We're closed right now: we'll handle it ${when} (Peru time).` : `Ahora estamos fuera de horario: lo atendemos ${when} (hora de\u00a0Perú).`}
    </p>
  );
}

/** Alto cómodo para el dedo, sin separar de más el resto de la tarjeta. */
export function TextLink({ children, onClick, disabled }: { children: ReactNode; onClick: () => void; disabled?: boolean }) {
  return (
    <button type="button" onClick={onClick} disabled={disabled} className="-mb-1 -mt-2 flex min-h-11 items-center text-left text-sm font-semibold text-primary underline underline-offset-4 disabled:opacity-55">
      {children}
    </button>
  );
}
