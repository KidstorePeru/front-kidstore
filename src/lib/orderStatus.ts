import type { Tone } from "./tones";

// Un solo nombre y un solo color por estado, en «Mi pedido», «Mis pedidos» y el chat.
export const ORDER_STATUS: Record<string, { es: string; en: string; tone: Tone }> = {
  pending:        { es: "Esperando pago",       en: "Awaiting payment",       tone: "warn" },
  payment_review: { es: "Verificando tu pago",  en: "Verifying your payment", tone: "violet" },
  processing:     { es: "Pago confirmado",      en: "Payment confirmed",      tone: "info" },
  delivered:      { es: "Entregado",            en: "Delivered",              tone: "ok" },
  rejected:       { es: "Pago no confirmado",   en: "Payment not confirmed",  tone: "danger" },
  cancelled:      { es: "Cancelado",            en: "Cancelled",              tone: "gray" },
  refunded:       { es: "Reembolsado",          en: "Refunded",               tone: "pink" },
};

export const orderStatus = (s: string) => ORDER_STATUS[s] ?? ORDER_STATUS.pending;
