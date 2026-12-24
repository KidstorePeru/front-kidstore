import { Check, X } from "lucide-react";
import { chatDay, chatTime, refundMoney, type OrderRefund } from "@/lib/orderChat";
import styles from "./chat/chat.module.css";

export interface ProgressStep {
  label: string;
  state: "done" | "now" | "todo" | "bad";
  /** Cuándo pasó de verdad (si se sabe). */
  at?: string | null;
}

const when = (iso: string, EN: boolean) => {
  const day = chatDay(iso, EN), today = EN ? "Today" : "Hoy";
  return day === today ? chatTime(iso, EN) : `${day}, ${chatTime(iso, EN)}`;
};

/**
 * Avance del pedido. `middle`: lo que pasa entre el pago y la entrega (acceso a la cuenta, amistad en Epic, recarga a su
 * ID…); sin chat no se conoce y no se muestra.
 */
export function progressSteps({ EN, status, createdAt, middle, middleDone, middleAt, redeem, confirmedAt, deliveredAt, rejectedAt, cancelledAt, refund, newProof }: {
  EN: boolean; status: string; createdAt: string; middle: string | null; middleDone: boolean; middleAt?: string;
  /** Club con código ya enviado: falta que él lo canjee. */
  redeem: boolean;
  confirmedAt?: string; deliveredAt?: string; rejectedAt?: string; cancelledAt?: string; refund: OrderRefund | null; newProof: boolean;
}): ProgressStep[] {
  const t = (es: string, en: string) => (EN ? en : es);
  const got: ProgressStep = { label: status === "pending" ? t("Pedido registrado", "Order registered") : t("Recibimos tu pedido", "We got your order"), state: "done", at: createdAt };
  const paid: ProgressStep = { label: t("Pago confirmado", "Payment confirmed"), state: "done", at: confirmedAt };
  const end: ProgressStep = { label: t("Entregado", "Delivered"), state: "todo" };
  const mid = (state: ProgressStep["state"]): ProgressStep[] => (middle ? [{ label: middle, state, at: state === "done" ? middleAt : undefined }] : []);
  switch (status) {
    case "pending": return [got, { label: t("Esperando tu comprobante", "Waiting for your payment proof"), state: "now" }, end];
    case "processing": {
      const loading = middleDone || !middle;
      return [got, paid, ...mid(middleDone ? "done" : "now"), loading ? { label: redeem ? t("Canjea tu código", "Redeem your code") : t("Cargando tu pedido", "Loading your order"), state: "now" } : end];
    }
    case "delivered": return [got, paid, ...mid("done"), { ...end, state: "done", at: deliveredAt }];
    case "rejected": return [got, newProof ? { label: t("Revisando tu nueva captura", "Checking your new screenshot"), state: "now" } : { label: t("Pago no confirmado", "Payment not confirmed"), state: "bad", at: rejectedAt }, ...mid("todo"), end];
    case "cancelled": return [got, { label: t("Pedido cancelado", "Order cancelled"), state: "bad", at: cancelledAt }];
    case "refunded": return [got, ...(confirmedAt ? [paid] : []), { label: refund ? t(`Te devolvimos ${refundMoney(refund)}`, `We refunded you ${refundMoney(refund)}`) : t("Te devolvimos tu dinero", "We refunded your money"), state: "done", at: refund?.at }];
    default: return [got, { label: t("Verificando tu pago", "Verifying your payment"), state: "now" }, ...mid("todo"), end];
  }
}

/** Computadora: línea vertical con la hora de cada paso. */
export function ProgressLine({ steps, EN, turn }: { steps: ProgressStep[]; EN: boolean; /** El paso actual depende de él. */ turn: boolean }) {
  return (
    <ol className="relative">
      {steps.map((s, i) => {
        const last = i === steps.length - 1;
        return (
          <li key={i} aria-current={s.state === "now" ? "step" : undefined} className={`relative flex gap-3 ${last ? "" : "pb-5"}`}>
            {!last && <span aria-hidden className={`absolute bottom-0 left-[11px] top-6 w-0.5 rounded-full ${steps[i + 1].state === "todo" ? "bg-line" : "bg-ok"}`} />}
            <Dot state={s.state} />
            <span className="min-w-0 flex-1 leading-snug">
              <span className={`block text-sm ${s.state === "todo" ? "text-subtle" : "font-bold text-ink"}`}>{s.label}</span>
              {s.at ? <time dateTime={s.at} className="text-[13px] text-muted">{when(s.at, EN)}</time>
                : s.state === "now" ? <span className="text-[13px] font-semibold text-primary">{turn ? (EN ? "Your turn" : "Te toca a ti") : (EN ? "In progress" : "En curso")}</span> : null}
            </span>
          </li>
        );
      })}
    </ol>
  );
}

function Dot({ state }: { state: ProgressStep["state"] }) {
  const base = "relative z-[1] mt-px flex h-6 w-6 flex-shrink-0 items-center justify-center rounded-full";
  if (state === "done") return <span aria-hidden className={`${base} text-white`} style={{ background: "var(--ok-solid)" }}><Check size={14} strokeWidth={3} /></span>;
  if (state === "bad") return <span aria-hidden className={`${base} text-white`} style={{ background: "var(--danger-solid)" }}><X size={14} strokeWidth={3} /></span>;
  if (state === "now") return <span aria-hidden className={`${base} border-2 border-primary bg-card ${styles.pulse}`}><span className="h-2.5 w-2.5 rounded-full bg-primary" /></span>;
  return <span aria-hidden className={`${base} border-2 border-line bg-card`} />;
}

/** Celular: barra por tramos con el paso en el que va. */
export function ProgressBar({ steps, EN }: { steps: ProgressStep[]; EN: boolean }) {
  const now = steps.findIndex((s) => s.state === "now" || s.state === "bad");
  const at = now < 0 ? steps.length - 1 : now;
  const s = steps[at];
  return (
    <div>
      <div aria-hidden className="flex gap-1.5">
        {steps.map((x, i) => (
          <span key={i} className="h-1.5 flex-1 overflow-hidden rounded-full bg-line-soft">
            <span className="block h-full rounded-full" style={{ width: x.state === "todo" ? 0 : x.state === "now" ? "55%" : "100%", background: x.state === "bad" ? "var(--danger)" : x.state === "now" ? "var(--primary)" : "var(--ok)" }} />
          </span>
        ))}
      </div>
      <p className="mt-2 text-[13px] leading-snug text-muted">
        {EN ? `Step ${at + 1} of ${steps.length}` : `Paso ${at + 1} de ${steps.length}`} · <strong className="font-bold text-ink">{s.label}</strong>{s.at ? ` · ${when(s.at, EN)}` : ""}
      </p>
    </div>
  );
}
