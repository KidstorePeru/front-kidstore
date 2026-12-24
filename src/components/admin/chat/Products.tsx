// Qué se entrega y cuántas unidades: con más de una, el número se ve de lejos (entregar una en vez de tres sale caro).
import { Fragment } from "react";
import { ArrowRight } from "lucide-react";
import type { Delivery, Line } from "./what";

export const Units = ({ n }: { n: number }) => (n > 1 ? <span title={`${n} unidades`} className="flex-shrink-0 whitespace-nowrap rounded-md bg-[var(--warn)] px-1.5 py-px font-extrabold tabular-nums text-[var(--card)]">×{n}</span> : null);

/** «240 Tokens, 80 Tokens ×2» */
export const Products = ({ lines }: { lines: Line[] }) => lines.map((l, i) => (
  <Fragment key={i}>{i > 0 && " "}<span>{l.name}{l.quantity > 1 && <>{"\u00a0"}<Units n={l.quantity} /></>}{i < lines.length - 1 && ","}</span></Fragment>
));
/** Varios renglones: ningún producto se parte en dos («572 / Diamantes»). */
export const WHOLE = "[&>span]:inline-block [&>span]:max-w-full";

/** «572 Diamantes ×3 → ID de jugador: 556677881», una línea por cuenta. */
export function What({ list }: { list: Delivery[] }) {
  return (
    <section aria-label="Qué se entrega y a quién" className="divide-y divide-line rounded-xl bg-sunken px-3.5 py-1 leading-snug">
      {list.map((d, i) => (
        <div key={i} className="py-2">
          <p className={`break-words text-sm font-bold text-ink ${WHOLE}`}><Products lines={d.lines} /></p>
          {d.to && <p className="mt-1 flex items-start gap-1.5 text-[13px] font-semibold text-muted"><ArrowRight size={15} aria-hidden className="mt-px flex-shrink-0" /><span className="sr-only">Para</span> <span className="min-w-0 [overflow-wrap:anywhere]">{d.to}</span></p>}
        </div>
      ))}
    </section>
  );
}
