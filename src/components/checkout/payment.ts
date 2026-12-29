// Datos de cada método de pago y cuentas de la compra. El precio en dólares lo repite el panel para revisar pedidos
// (components/admin/priceCheck.ts): si cambia aquí, cambiar también allí.
import { amountText } from "@/lib/money";
import type { useT } from "@/i18n";

export type PaymentId = "yape" | "plin" | "transferencia" | "paypal" | "binance";
type T = ReturnType<typeof useT>;

const HOLDER = "Freddy Aystin Rodriguez Uricay";

export interface PaymentInfo {
  label: string;
  labelEN?: string;
  /** Logos reales (transferencia: los tres bancos). */
  logos: string[];
  qr?: string;
  phone?: string;
  accounts?: { bank: string; logo: string; number: string }[];
  email?: string;
  payId?: string;
  name: string;
}

export const PAYMENT_INFO: Record<PaymentId, PaymentInfo> = {
  yape: { label: "Yape", logos: ["/pagos/yape.png"], qr: "/pagos/yape-qr.png", phone: "963 469 586", name: HOLDER },
  plin: { label: "Plin", logos: ["/pagos/plin.png"], qr: "/pagos/plin-qr.png", phone: "963 469 586", name: HOLDER },
  transferencia: {
    label: "Transferencia bancaria", labelEN: "Bank transfer",
    logos: ["/pagos/bcp.png", "/pagos/interbank.png", "/pagos/bbva.png"],
    accounts: [
      { bank: "BCP",       logo: "/pagos/bcp.png",       number: "19206197697098" },
      { bank: "Interbank", logo: "/pagos/interbank.png", number: "8983302393569" },
      { bank: "BBVA",      logo: "/pagos/bbva.png",      number: "00110814021322 6768" },
    ],
    name: HOLDER,
  },
  paypal: { label: "PayPal", logos: ["/pagos/paypal.png"], qr: "/pagos/paypal-qr.png", email: "freddyru180496@icloud.com", name: "Diego A. Nauto R." },
  binance: { label: "Binance Pay", logos: ["/pagos/binance.png"], qr: "/pagos/binance-qr.png", payId: "1066569170", name: "Kidstore" },
};

export const isPaymentId = (v: unknown): v is PaymentId => typeof v === "string" && v in PAYMENT_INFO;
export const methodLabel = (id: PaymentId, EN: boolean) => (EN && PAYMENT_INFO[id].labelEN) || PAYMENT_INFO[id].label;
/** «Pagar S/ 62.10 con Yape»: el texto del botón. */
export function payLabel(id: PaymentId, total: string, EN: boolean): string {
  if (id === "transferencia") return EN ? `Pay ${total} by transfer` : `Pagar ${total} por transferencia`;
  return `${EN ? "Pay" : "Pagar"} ${total} ${EN ? "with" : "con"} ${PAYMENT_INFO[id].label}`;
}

/** PayPal y Binance se pagan en dólares; Yape, Plin y transferencia, en soles. */
export const paysInUsd = (id: PaymentId) => id === "paypal" || id === "binance";
/** `onlySoles`: Monedas de TikTok (./tiktokCart.ts), aunque el cliente vea la web en dólares. */
export const methodsFor = (currency: string, onlySoles = false): PaymentId[] => (currency === "USD" && !onlySoles ? ["paypal", "binance"] : ["yape", "plin", "transferencia"]);

export const money = (amount: number, usd: boolean) => `${usd ? "$" : "S/"} ${amountText(amount)}`;

export interface PriceBreakdown {
  subtotal:    number;
  feePercent:  number;
  feeFixed:    number;
  fee:         number;
  total:       number;
}

export function calcBreakdown(penPrice: number, method: PaymentId, rates: Record<string, number>): PriceBreakdown {
  const usdRate = rates["USD"] ?? 0.269;

  if (method === "paypal") {
    const baseUSD    = penPrice * usdRate;
    const feePEN     = baseUSD * 0.26;
    const totalPEN   = penPrice + feePEN;
    const totalUSD   = totalPEN * usdRate;
    const feePercent = totalUSD * 0.054;
    const feeFixed   = 0.30;
    const finalUSD   = totalUSD + feePercent + feeFixed;
    return { subtotal: totalUSD, feePercent, feeFixed, fee: feePercent + feeFixed, total: finalUSD };
  }
  if (method === "binance") {
    const baseUSD = penPrice * usdRate;
    const feeAmt  = baseUSD * 0.03;
    return { subtotal: baseUSD, feePercent: feeAmt, feeFixed: 0, fee: feeAmt, total: baseUSD + feeAmt };
  }
  return { subtotal: penPrice, feePercent: 0, feeFixed: 0, fee: 0, total: penPrice };
}

const cents = (n: number) => Math.round(n * 100) / 100;

/** Lo que paga el cliente, al céntimo: el mismo número en el resumen, el botón, la ventana de pago y el pedido. */
export const payTotal = (penPrice: number, method: PaymentId, rates: Record<string, number>) => cents(calcBreakdown(penPrice, method, rates).total);

/** Las líneas del resumen al céntimo: siempre suman exactamente `total` (el redondeo queda en el recargo o la comisión). */
export function payLines(penPrice: number, method: PaymentId, rates: Record<string, number>) {
  const b = calcBreakdown(penPrice, method, rates), total = payTotal(penPrice, method, rates);
  if (!paysInUsd(method)) return { subtotal: total, surcharge: 0, feePercent: 0, feeFixed: 0, total };
  const subtotal = cents(penPrice * (rates["USD"] ?? 0.269)), feeFixed = b.feeFixed;
  const feePercent = method === "paypal" ? cents(b.feePercent) : cents(total - subtotal);
  return { subtotal, surcharge: cents(total - subtotal - feePercent - feeFixed), feePercent, feeFixed, total };
}

/** Qué hay que hacer con cada método. Con comprobante, la captura se sube aquí; sin él, se envía por WhatsApp. */
export function methodHint(id: PaymentId, proof: boolean, t: T, EN: boolean): string {
  if (id === "paypal") return t.checkout.descPaypal;
  if (id === "binance") return t.checkout.descBinance;
  if (proof) {
    const via = id === "transferencia" ? (EN ? "BCP, Interbank or BBVA" : "BCP, Interbank o BBVA") : PAYMENT_INFO[id].label;
    return EN ? `Pay with ${via} and upload the screenshot here.` : `Paga con ${via} y sube la captura aquí mismo.`;
  }
  return id === "yape" ? t.checkout.descYape : id === "plin" ? t.checkout.descPlin : t.checkout.descTransfer;
}

/** Aviso del último paso cuando el pedido se confirma por WhatsApp (interruptor del comprobante apagado). */
export const whatsappHint = (id: PaymentId, t: T) => ({
  yape: t.checkout.instrYape, plin: t.checkout.instrPlin, transferencia: t.checkout.instrTransfer,
  paypal: t.checkout.instrPaypal, binance: t.checkout.instrBinance,
}[id]);
