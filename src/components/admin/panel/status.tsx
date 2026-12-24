// Etiquetas de estado y de método de pago del panel (sus nombres y colores, en statusInfo.ts).
import { tone, type Tone } from "@/lib/tones";
import { PAYMENT, paymentName, statusOf } from "./statusInfo";

export * from "./statusInfo";

export function StatusPill({ status, className = "" }: { status: string; className?: string }) {
  const s = statusOf(status);
  return <span title={s.help} className={`pill ${className}`} style={tone(s.tone)}><s.Icon size={13} aria-hidden /> {s.label}</span>;
}
export function Tag({ t = "gray", title, children }: { t?: Tone; title?: string; children: React.ReactNode }) {
  return <span title={title} className="pill" style={tone(t)}>{children}</span>;
}

/** Método de pago: el color de la marca va en el punto; el nombre, siempre legible. */
export function PayTag({ method }: { method: string }) {
  return (
    <span className="pill border border-line bg-card text-muted">
      <span aria-hidden className="h-2 w-2 rounded-full" style={{ background: PAYMENT[method]?.dot ?? "var(--text-subtle)" }} /> {paymentName(method)}
    </span>
  );
}
