// Estados y métodos de pago del panel: un nombre, un color y un icono, iguales en todas las pestañas y en los dos temas.
import { Ban, CircleCheck, CircleX, Clock, Receipt, Truck, Undo2, type LucideIcon } from "lucide-react";
import { tone, type Tone } from "@/lib/tones";
import { paymentLabel } from "../orderFields";

export interface StatusInfo { label: string; help: string; tone: Tone; Icon: LucideIcon; api: string }

// Backend: payment_review | pending | processing | delivered | rejected | cancelled | refunded.
// "verificar" = el cliente subió la captura del pago y falta revisarla; "rechazado" = pago no válido (con motivo que ve el cliente).
export const STATUS: Record<string, StatusInfo> = {
  verificar:   { label: "Pago por verificar",    help: "El cliente subió la captura de su pago: revísala y confirma o rechaza.", tone: "violet", Icon: Receipt, api: "payment_review" },
  pendiente:   { label: "Esperando pago",        help: "Pedido por WhatsApp: el cliente aún no envía su comprobante.", tone: "warn", Icon: Clock, api: "pending" },
  procesando:  { label: "Pagado · por entregar", help: "El pago está confirmado: haz la entrega y márcalo Entregado.", tone: "info", Icon: Truck, api: "processing" },
  entregado:   { label: "Entregado",             help: "Ya se entregó. El cliente puede confirmar y dejar su reseña.", tone: "ok", Icon: CircleCheck, api: "delivered" },
  reembolsado: { label: "Reembolsado",           help: "Le devolviste el dinero; la captura del reembolso está en el chat.", tone: "pink", Icon: Undo2, api: "refunded" },
  rechazado:   { label: "Pago rechazado",        help: "El pago no era válido; el cliente ve el motivo.", tone: "danger", Icon: CircleX, api: "rejected" },
  cancelado:   { label: "Cancelado",             help: "Pedido anulado.", tone: "gray", Icon: Ban, api: "cancelled" },
};
export const STATUS_ORDER = ["verificar", "pendiente", "procesando", "entregado", "reembolsado", "rechazado", "cancelado"];
export const statusOf = (s: string) => STATUS[s] ?? STATUS.pendiente;
/** Estado del servidor → el del panel. */
export const apiToUi = (s: string) => Object.keys(STATUS).find((k) => STATUS[k].api === s) ?? s;

/** Orden de los pasos: ir a un número menor es "volver atrás" (se pide confirmación). */
export const STEP: Record<string, number> = { pendiente: 0, verificar: 0, rechazado: 0, procesando: 1, entregado: 2, cancelado: 3, reembolsado: 3 };
/** Siguiente paso lógico del flujo (para el botón rápido). */
export const NEXT_STATUS: Record<string, string | null> = { verificar: "procesando", pendiente: "procesando", procesando: "entregado" };
export const nextLabel = (to: string) => (to === "procesando" ? "Confirmar pago" : to === "entregado" ? "Marcar entregado" : statusOf(to).label);

export function StatusPill({ status, className = "" }: { status: string; className?: string }) {
  const s = statusOf(status);
  return <span title={s.help} className={`pill ${className}`} style={tone(s.tone)}><s.Icon size={13} aria-hidden /> {s.label}</span>;
}
export function Tag({ t = "gray", title, children }: { t?: Tone; title?: string; children: React.ReactNode }) {
  return <span title={title} className="pill" style={tone(t)}>{children}</span>;
}

const PAYMENT: Record<string, { label: string; dot: string }> = {
  yape:          { label: "Yape",          dot: "#8B3FA0" },
  plin:          { label: "Plin",          dot: "#12B5C9" },
  transferencia: { label: "Transferencia", dot: "#3B82F6" },
  paypal:        { label: "PayPal",        dot: "#2F6FE0" },
  binance:       { label: "Binance",       dot: "#D9A50A" },
  bcp:           { label: "BCP",           dot: "#0A3C8F" },
  interbank:     { label: "Interbank",     dot: "#05A84F" },
  bbva:          { label: "BBVA",          dot: "#1464A5" },
  bizum:         { label: "Bizum",         dot: "#12B5C9" }, // ya no se ofrece: solo pedidos antiguos
};
/** Un método que no es nuestro lo escribió el comprador: `paymentLabel` lo pone entre comillas y corto. */
export const paymentName = (m: string) => PAYMENT[m]?.label ?? (m ? paymentLabel(m) : "Sin método");
/** Método de pago: el color de la marca va en el punto; el nombre, siempre legible. */
export function PayTag({ method }: { method: string }) {
  return (
    <span className="pill border border-line bg-card text-muted">
      <span aria-hidden className="h-2 w-2 rounded-full" style={{ background: PAYMENT[method]?.dot ?? "var(--text-subtle)" }} /> {paymentName(method)}
    </span>
  );
}
