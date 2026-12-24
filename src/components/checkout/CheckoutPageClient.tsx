"use client";
import { useState, useEffect, useRef } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ShoppingCart, ArrowLeft, Shield, Zap, MessageCircle,
  ChevronRight, Check, AlertCircle, X, Copy, CheckCheck,
  Trash2, Plus, Minus, ImagePlus,
} from "lucide-react";
import { useVisibility } from "@/context/VisibilityContext";
import { cartNeedsProof, fnRegion, prepareProof, trackPath, usesZone, type PreparedProof } from "@/lib/paymentProof";
import Navbar from "@/components/layout/Navbar";
import Footer from "@/components/layout/Footer";
import { useCart, maxQuantity, lineKey } from "@/context/CartContext";
import { hiddenInStore } from "@/lib/cartVisibility";
import { usePreferences } from "@/context/PreferencesContext";
import { useAuthModal } from "@/components/auth/AuthModal";
import { useAuth } from "@/context/AuthContext";
import { useT } from "@/i18n";
import { whatsappLink } from "@/config/site";
import { api } from "@/lib/api";
import { SeasonSky } from "@/seasons/decor";
import OffHoursNotice from "@/components/ui/OffHoursNotice";

// ── Payment data ───────────────────────────────────────────────
const PAYMENT_INFO = {
  yape: {
    id: "yape",
    label: "Yape",
    icon: "💜",
    logo: "/pagos/yape.png",
    color: "#6B21A8",
    colorLight: "#A855F7",
    bgColor: "rgba(107,33,168,0.12)",
    borderColor: "rgba(107,33,168,0.4)",
    qr: "/pagos/yape-qr.png",
    phone: "963 469 586",
    name: "Freddy Aystin Rodriguez Uricay",
    instructions: "Envía el pago y adjunta el comprobante al finalizar.",
  },
  plin: {
    id: "plin",
    label: "Plin",
    icon: "💚",
    logo: "/pagos/plin.png",
    color: "#059669",
    colorLight: "#34D399",
    bgColor: "rgba(5,150,105,0.10)",
    borderColor: "rgba(5,150,105,0.35)",
    qr: "/pagos/plin-qr.png",
    phone: "963 469 586",
    name: "Freddy Aystin Rodriguez Uricay",
    instructions: "Escanea el QR con tu app bancaria y adjunta el comprobante.",
  },
  transferencia: {
    id: "transferencia",
    label: "Transferencia Bancaria",
    labelEN: "Bank Transfer",
    icon: "🏦",
    logo: "/pagos/banco.png",
    color: "#1D4ED8",
    colorLight: "#60A5FA",
    bgColor: "rgba(29,78,216,0.10)",
    borderColor: "rgba(29,78,216,0.35)",
    qr: null,
    accounts: [
      { bank: "BCP",       logo: "/pagos/bcp.png",       number: "19206197697098"      },
      { bank: "Interbank", logo: "/pagos/interbank.png",  number: "8983302393569"       },
      { bank: "BBVA",      logo: "/pagos/bbva.png",       number: "00110814021322 6768" },
    ],
    name: "Freddy Aystin Rodriguez Uricay",
    instructions: "Transfiere a cualquiera de estas cuentas y adjunta el comprobante al finalizar.",
  },
  paypal: {
    id: "paypal",
    label: "PayPal",
    icon: "🅿️",
    logo: "/pagos/paypal.png",
    color: "#003087",
    colorLight: "#009CDE",
    bgColor: "rgba(0,48,135,0.10)",
    borderColor: "rgba(0,156,222,0.35)",
    qr: "/pagos/paypal-qr.png",
    email: "freddyru180496@icloud.com",
    name: "Diego A. Nauto R.",
    phone: null,
    fee: "paypal" as const,
    instructions: "Envía el pago a nuestra cuenta PayPal y adjunta el comprobante.",
  },
  binance: {
    id: "binance",
    label: "Binance Pay",
    icon: "🟡",
    logo: "/pagos/binance.png",
    color: "#F0B90B",
    colorLight: "#F3D55B",
    bgColor: "rgba(240,185,11,0.10)",
    borderColor: "rgba(240,185,11,0.35)",
    qr: "/pagos/binance-qr.png",
    payId: "1066569170",
    name: "Kidstore",
    phone: null,
    fee: "binance" as const,
    instructions: "Escanea el QR o usa el Pay ID para enviar el pago por Binance Pay.",
  },
} as const;

type PaymentId = keyof typeof PAYMENT_INFO;

// ── Fee calculator ─────────────────────────────────────────────
interface PriceBreakdown {
  subtotal:    number;
  feePercent:  number;
  feeFixed:    number;
  fee:         number;
  total:       number;
}

function calcBreakdown(penPrice: number, method: PaymentId, rates: Record<string, number>): PriceBreakdown {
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

function calcFinalPrice(penPrice: number, method: PaymentId, rates: Record<string, number>): number {
  return calcBreakdown(penPrice, method, rates).total;
}

function feeLabel(method: PaymentId, t?: { checkout: { feePaypal: string; feeBinance: string } }): string | null {
  if (method === "paypal")  return t?.checkout.feePaypal  ?? "Comisión PayPal (5.4%)";
  if (method === "binance") return t?.checkout.feeBinance ?? "Comisión Binance Pay (3%)";
  return null;
}

const PLATFORM_LABELS: Record<string, string> = {
  epic:"Epic Games", xbox:"Xbox", facebook:"Facebook",
  google:"Google", playstation:"PlayStation", steam:"Steam",
  apple:"Apple", lego:"LEGO", riot:"Riot", ptc:"Central de Entrenadores Pokémon",
  kuro:"Kuro Games", email:"Correo", gmail:"Gmail",
};
// Se guarda en español (lo lee el equipo); al cliente en inglés se le muestra traducido.
const PLATFORM_LABELS_EN: Record<string, string> = { ptc: "Pokémon Trainer Club", email: "Email" };
const platformLabel = (id: string, EN: boolean) => (EN && PLATFORM_LABELS_EN[id]) || PLATFORM_LABELS[id] || id;
const SERVER_EN: Record<string, string> = { "América": "America", "Europa": "Europe", "Asia": "Asia", "SEA": "SEA", "TW/HK/MO": "TW/HK/MO" };
const serverLabel = (v: string, EN: boolean) => (EN && SERVER_EN[v]) || v;

// ── Copy button ────────────────────────────────────────────────
function CopyBtn({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);
  const t = useT();
  function handle() {
    navigator.clipboard.writeText(text).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }
  return (
    <button onClick={handle}
      className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all hover:opacity-80"
      style={{ background:"rgba(124,104,214,0.12)", border:"1px solid rgba(124,104,214,0.25)", color:"var(--primary)" }}>
      {copied ? <CheckCheck size={12}/> : <Copy size={12}/>}
      {copied ? t.checkout.copied : t.checkout.copy}
    </button>
  );
}

// ── Payment Modal ──────────────────────────────────────────────
// Paso "Sube la captura de tu pago" (pedidos que exigen comprobante).
function ProofUpload({ proof, onPick, busy, error, color }: {
  proof: PreparedProof | null; onPick: (f: File) => void; busy: boolean; error: string; color: string;
}) {
  const { lang } = usePreferences();
  const EN = lang === "EN";
  const inputRef = useRef<HTMLInputElement>(null);
  return (
    <div className="rounded-xl p-3 space-y-2" style={{ background:"var(--bg)", border:`1.5px dashed ${error ? "#DC2626" : color}` }}>
      <p className="text-xs font-bold" style={{ color:"var(--text)" }}>
        📸 {EN ? "After paying, upload a screenshot of your payment" : "Después de pagar, sube la captura de tu pago"}
      </p>
      <input ref={inputRef} type="file" accept="image/*" className="hidden"
        onChange={e => { const f = e.target.files?.[0]; if (f) onPick(f); e.target.value = ""; }} />
      {proof ? (
        <div className="flex items-center gap-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={proof.preview} alt={EN ? "Payment screenshot" : "Captura del pago"}
            className="w-16 h-20 object-cover rounded-lg flex-shrink-0" style={{ border:"1px solid var(--border)" }} />
          <div className="flex-1 min-w-0">
            <p className="text-xs font-semibold flex items-center gap-1" style={{ color:"#059669" }}>
              <Check size={13}/> {EN ? "Screenshot ready" : "Captura lista"}
            </p>
            <button type="button" onClick={() => inputRef.current?.click()}
              className="text-xs font-semibold underline mt-1" style={{ color:"var(--text-muted)" }}>
              {EN ? "Change image" : "Cambiar imagen"}
            </button>
          </div>
        </div>
      ) : (
        <button type="button" onClick={() => inputRef.current?.click()} disabled={busy}
          className="w-full py-3 rounded-lg text-sm font-bold flex items-center justify-center gap-2 transition-all hover:brightness-110 disabled:opacity-60"
          style={{ background: color, color:"#fff" }}>
          {busy
            ? <><span className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin"/> {EN ? "Preparing…" : "Preparando…"}</>
            : <><ImagePlus size={16}/> {EN ? "Upload screenshot" : "Subir captura"}</>}
        </button>
      )}
      {error && <p className="text-[11px] font-semibold" style={{ color:"#DC2626" }}>{error}</p>}
      <p className="text-[10px] leading-relaxed" style={{ color:"var(--text-subtle)" }}>
        {EN ? "It must show the amount, date and operation number. We verify it and you follow your order and the delivery in the chat of your order page."
            : "Debe verse el monto, la fecha y el número de operación. Lo verificamos y sigues tu pedido y la entrega en el chat de la página de tu pedido."}
      </p>
    </div>
  );
}

/** El servidor responde en español: en inglés se muestra el mismo aviso traducido. */
function proofErrorText(msg: string, EN: boolean): string {
  if (!EN || !msg) return msg;
  if (/demasiado grande/i.test(msg)) return "The payment screenshot is too large (max 3 MB).";
  if (/JPG, PNG o WEBP/i.test(msg)) return "The payment screenshot must be an image (JPG, PNG or WEBP).";
  if (/Sube la captura/i.test(msg)) return "Upload a screenshot of your payment to confirm the order.";
  if (/No pudimos guardar tu comprobante/i.test(msg)) return "We couldn't save your screenshot. Try again in a few minutes.";
  return "The payment screenshot isn't valid. Try another image.";
}

function PaymentModal({ paymentId, total, onConfirm, onClose, loading: confirmLoading, error, proofRequired = false, proof = null, onPickProof, proofBusy = false, proofError = "" }: {
  paymentId: PaymentId; total: number; onConfirm: () => void; onClose: () => void; loading?: boolean; error?: string;
  proofRequired?: boolean; proof?: PreparedProof | null; onPickProof?: (f: File) => void; proofBusy?: boolean; proofError?: string;
}) {
  const { lang } = usePreferences();
  const t = useT();
  const info = PAYMENT_INFO[paymentId];
  const missingProof = proofRequired && !proof;
  const proofHint = lang === "EN" ? "Upload the payment screenshot below." : "Sube la captura de tu pago aquí abajo.";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ background:"rgba(0,0,0,0.75)", backdropFilter:"blur(8px)" }}
      onClick={onClose}>
      <div className="w-full max-w-sm rounded-2xl overflow-hidden flex flex-col"
        style={{ background:"var(--card)", border:`1px solid ${info.borderColor}`, maxHeight:"88vh" }}
        onClick={e => e.stopPropagation()}>

        <div className="flex items-center justify-between px-4 py-3 flex-shrink-0"
          style={{ background:info.bgColor, borderBottom:`1px solid ${info.borderColor}` }}>
          <p className="text-sm font-black uppercase tracking-widest" style={{ color: info.colorLight }}>
            {info.icon} {t.checkout.payWith} {"labelEN" in info && lang==="EN" ? info.labelEN : info.label}
          </p>
          <button onClick={onClose}
            className="w-7 h-7 rounded-lg flex items-center justify-center hover:opacity-70"
            style={{ background:"rgba(255,255,255,0.08)", color:"var(--text-muted)" }}>
            <X size={14}/>
          </button>
        </div>

        <div className="overflow-y-auto flex-1 p-4 space-y-3">
          {info.logo && (
            <div className="flex justify-center">
              <div className="h-10 flex items-center">
                <Image src={info.logo} alt={info.label} width={120} height={40} className="object-contain h-10 w-auto"/>
              </div>
            </div>
          )}
          {info.qr && (
            <div className="flex justify-center">
              <div className="w-32 h-32 rounded-xl overflow-hidden bg-white p-1.5 flex items-center justify-center shadow-md">
                <Image src={info.qr} alt={`QR ${info.label}`} width={120} height={120} className="object-contain"/>
              </div>
            </div>
          )}
          <div className="flex items-center justify-between px-4 py-3 rounded-xl"
            style={{ background:"var(--surface)", border:"1px solid var(--border)" }}>
            <span className="text-xs font-semibold" style={{ color:"var(--text-muted)" }}>{t.checkout.amountToPay}</span>
            <span className="text-base font-black" style={{ color: info.colorLight }}>
              {(paymentId === "paypal" || paymentId === "binance") ? `$ ${total.toFixed(2)}` : `S/ ${total.toFixed(2)}`}
            </span>
          </div>

          {(paymentId === "yape" || paymentId === "plin") ? (
            <div className="space-y-2">
              {[
                { label:t.checkout.phoneLabel, value: (info as typeof PAYMENT_INFO.yape).phone },
                { label:t.checkout.nameLabel, value: (info as typeof PAYMENT_INFO.yape).name },
              ].map(row => (
                <div key={row.label} className="flex items-center justify-between px-4 py-3 rounded-xl"
                  style={{ background:"var(--surface)", border:"1px solid var(--border)" }}>
                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-wider mb-0.5" style={{ color:"var(--text-subtle)" }}>{row.label}</p>
                    <p className="text-sm font-bold" style={{ color:"var(--text)" }}>{row.value}</p>
                  </div>
                  <CopyBtn text={row.value}/>
                </div>
              ))}
            </div>
          ) : paymentId === "transferencia" ? (
            <div className="space-y-2">
              {(info as typeof PAYMENT_INFO.transferencia).accounts.map(acc => (
                <div key={acc.bank} className="flex items-center justify-between px-4 py-3 rounded-xl"
                  style={{ background:"var(--surface)", border:"1px solid var(--border)" }}>
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-7 flex items-center justify-center flex-shrink-0">
                      <Image src={acc.logo} alt={acc.bank} width={40} height={28} className="object-contain"/>
                    </div>
                    <div>
                      <p className="text-[10px] font-bold uppercase tracking-wider mb-0.5" style={{ color:"var(--text-subtle)" }}>{acc.bank}</p>
                      <p className="text-sm font-bold" style={{ color:"var(--text)" }}>{acc.number}</p>
                    </div>
                  </div>
                  <CopyBtn text={acc.number}/>
                </div>
              ))}
              <div className="flex items-center justify-between px-4 py-3 rounded-xl"
                style={{ background:"var(--surface)", border:"1px solid var(--border)" }}>
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-wider mb-0.5" style={{ color:"var(--text-subtle)" }}>{t.checkout.holder}</p>
                  <p className="text-sm font-bold" style={{ color:"var(--text)" }}>{(info as typeof PAYMENT_INFO.transferencia).name}</p>
                </div>
                <CopyBtn text={(info as typeof PAYMENT_INFO.transferencia).name}/>
              </div>
            </div>
          ) : (
            <div className="space-y-2">
              {paymentId === "paypal" && (() => {
                const pp = PAYMENT_INFO.paypal;
                return (
                  <>
                    {[{ label:t.checkout.paypalEmail, value: pp.email }, { label:t.checkout.holder, value: pp.name }].map(row => (
                      <div key={row.label} className="flex items-center justify-between px-4 py-3 rounded-xl"
                        style={{ background:"var(--surface)", border:"1px solid var(--border)" }}>
                        <div>
                          <p className="text-[10px] font-bold uppercase tracking-wider mb-0.5" style={{ color:"var(--text-subtle)" }}>{row.label}</p>
                          <p className="text-sm font-bold" style={{ color:"var(--text)" }}>{row.value}</p>
                        </div>
                        <CopyBtn text={row.value}/>
                      </div>
                    ))}
                    <div className="rounded-xl overflow-hidden" style={{ border:"1px solid rgba(239,68,68,0.3)" }}>
                      <div className="px-3 py-1.5 flex items-center gap-2"
                        style={{ background:"rgba(239,68,68,0.08)", borderBottom:"1px solid rgba(239,68,68,0.2)" }}>
                        <AlertCircle size={12} className="text-red-400 flex-shrink-0"/>
                        <p className="text-[10px] font-bold uppercase tracking-wider" style={{ color:"#F87171" }}>{t.checkout.mandatoryMsg}</p>
                      </div>
                      <div className="px-3 py-2" style={{ background:"var(--surface)" }}>
                        <p className="text-[11px] italic mb-1.5" style={{ color:"var(--text-muted)" }}>&ldquo;{t.checkout.paypalNote}&rdquo;</p>
                        <CopyBtn text={t.checkout.paypalNote}/>
                      </div>
                    </div>
                    <div className="rounded-xl px-3 py-2 flex gap-2"
                      style={{ background:"rgba(245,158,11,0.07)", border:"1px solid rgba(245,158,11,0.2)" }}>
                      <AlertCircle size={12} className="text-yellow-400 flex-shrink-0 mt-0.5"/>
                      <p className="text-[11px]" style={{ color:"var(--text-muted)" }}>{proofRequired ? proofHint : t.checkout.attachReceipt}</p>
                    </div>
                  </>
                );
              })()}
              {paymentId === "binance" && (() => {
                const bn = PAYMENT_INFO.binance;
                return (
                  <>
                    {[{ label:t.checkout.payId, value: bn.payId }, { label:t.checkout.holder, value: bn.name }].map(row => (
                      <div key={row.label} className="flex items-center justify-between px-4 py-3 rounded-xl"
                        style={{ background:"var(--surface)", border:"1px solid var(--border)" }}>
                        <div>
                          <p className="text-[10px] font-bold uppercase tracking-wider mb-0.5" style={{ color:"var(--text-subtle)" }}>{row.label}</p>
                          <p className="text-sm font-bold" style={{ color:"var(--text)" }}>{row.value}</p>
                        </div>
                        <CopyBtn text={row.value}/>
                      </div>
                    ))}
                    <div className="rounded-xl px-4 py-3 flex gap-2"
                      style={{ background:"rgba(240,185,11,0.07)", border:"1px solid rgba(240,185,11,0.25)" }}>
                      <AlertCircle size={13} className="text-yellow-400 flex-shrink-0 mt-0.5"/>
                      <p className="text-[11px]" style={{ color:"var(--text-muted)" }}>
                        {t.checkout.binanceUsePayId} {proofRequired ? proofHint : t.checkout.attachReceipt}
                      </p>
                    </div>
                  </>
                );
              })()}
            </div>
          )}

          {!proofRequired && (
          <p className="text-xs text-center" style={{ color:"var(--text-subtle)" }}>
            {paymentId === "yape" ? t.checkout.instrYape
            : paymentId === "plin" ? t.checkout.instrPlin
            : paymentId === "transferencia" ? t.checkout.instrTransfer
            : paymentId === "paypal" ? t.checkout.instrPaypal
            : t.checkout.instrBinance}
          </p>
          )}

          {proofRequired && onPickProof && (
            <ProofUpload proof={proof} onPick={onPickProof} busy={proofBusy} error={proofError} color={info.color} />
          )}
        </div>

        <div className="flex-shrink-0 p-4 space-y-2"
          style={{ borderTop:`1px solid ${info.borderColor}`, background:"var(--card)" }}>
          <OffHoursNotice variant="compact" />
          {error && (
            <div className="flex gap-2 px-3 py-2.5 rounded-xl text-[11px] leading-relaxed"
              style={{ background:"rgba(239,68,68,0.08)", border:"1px solid rgba(239,68,68,0.3)", color:"#EF4444" }}>
              <AlertCircle size={13} className="flex-shrink-0 mt-0.5"/>
              <span>{error}</span>
            </div>
          )}
          <button onClick={onConfirm} disabled={confirmLoading || missingProof || proofBusy}
            className="w-full py-3.5 rounded-xl text-sm font-black tracking-wide text-white transition-all hover:scale-[1.02] disabled:opacity-50 disabled:hover:scale-100 disabled:cursor-not-allowed flex items-center justify-center gap-2"
            style={{ background:`linear-gradient(135deg,${info.color},${info.colorLight})`, boxShadow:`0 4px 20px ${info.color}60` }}>
            {confirmLoading ? (
              <><span className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin"/> {lang === "EN" ? "Processing..." : "Procesando..."}</>
            ) : proofRequired
              ? (missingProof
                  ? (lang === "EN" ? "Upload your screenshot to continue" : "Sube tu captura para continuar")
                  : (lang === "EN" ? "✓ SEND PROOF AND CONFIRM" : "✓ ENVIAR COMPROBANTE Y CONFIRMAR"))
              : t.checkout.confirmOrder}
          </button>
          <button onClick={onClose}
            className="w-full py-3 rounded-xl text-xs font-semibold transition-all hover:opacity-70"
            style={{ background:"var(--surface)", border:"1px solid var(--border)", color:"var(--text-muted)" }}>
            {t.checkout.cancel}
          </button>
        </div>
      </div>
    </div>
  );
}

interface ContactData { name: string; email: string; phone: string; }

// Clave secreta de cada compra: si un reintento llega como "pedido ya registrado"
// (se cortó la respuesta), solo con ella el servidor devuelve el enlace del pedido.
function genCheckoutKey() {
  const bytes = new Uint8Array(18);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, b => b.toString(16).padStart(2, "0")).join("");
}

function genOrderNumber() {
  // Cabe en INTEGER de Postgres (< 2.147e9) y con colisión prácticamente nula:
  // ventana de timestamp (~2.7 h de resolución) × 100 + 2 dígitos aleatorios.
  // El aleatorio de 6 dígitos anterior chocaba entre clientes con ~1100 pedidos.
  return String((Date.now() % 10_000_000) * 100 + Math.floor(Math.random() * 100));
}

// ── Success Screen ─────────────────────────────────────────────
function SuccessScreen({ total, paymentMethod, items, contact, orderNumber, currencyUsed }: {
  total: number; paymentMethod: PaymentId; currencyUsed: string;
  items: ReturnType<typeof useCart>["items"];
  contact: ContactData; orderNumber: string;
}) {
  const { formatPrice, lang } = usePreferences();
  const { clearCart } = useCart();
  const t = useT();
  const pm = PAYMENT_INFO[paymentMethod];

  // Format total with the correct currency symbol (no double-conversion)
  const sym = currencyUsed === "USD" ? "$" : "S/";
  const displayTotal = `${sym} ${total.toFixed(2)}`;

  const now = new Date();
  const fecha = `${String(now.getDate()).padStart(2,"0")}/${String(now.getMonth()+1).padStart(2,"0")}/${now.getFullYear()}, ${String(now.getHours()).padStart(2,"0")}:${String(now.getMinutes()).padStart(2,"0")}:${String(now.getSeconds()).padStart(2,"0")}`;

  const isEN = lang === "EN";
  const L = isEN ? {
    title: "NEW ORDER - KIDSTORE", order: "Order No.", client: "Customer", email: "Email",
    phone: "Phone", products: "Products", epic: "Epic Games username", account: "Account",
    ign: "In-game name", platform: "Platform", duration: "Duration", server: "Server",
    month: "month", months: "months", method: "Payment method", total: "Total", date: "Date",
  } : {
    title: "NUEVO PEDIDO - KIDSTORE", order: "Pedido N\u00B0", client: "Cliente", email: "Email",
    phone: "Tel\u00E9fono", products: "Productos", epic: "Usuario Epic Games", account: "Cuenta",
    ign: "Nombre en el juego", platform: "Plataforma", duration: "Duraci\u00F3n", server: "Servidor",
    month: "mes", months: "meses", method: "M\u00E9todo de pago", total: "Total", date: "Fecha",
  };

  const productoLines = items.map(item => {
    const od = item.orderData;
    const isShop = item.tabLabel === "Tienda"; // regalo de la tienda de Fortnite
    let line = `\u00B7 ${item.name} x${item.quantity} - S/ ${(item.price * item.quantity).toFixed(2)}`;
    const region = fnRegion(item.slug); // pavos y paquetes de Fortnite: Global o Ucrania
    if (region)       line += `\n   \uD83C\uDF0D ${isEN ? "Region" : "Regi\u00F3n"}: ${region === "ua" ? (isEN ? "Ukraine" : "Ucrania") : "Global"}`;
    if (od?.gameName) line += `\n   \uD83D\uDC64 ${L.ign}: ${od.gameName}`;
    if (od?.user)     line += `\n   \uD83C\uDFAE ${isShop ? L.epic : item.tabLabel === "Lattices" ? "UID" : L.account}: ${od.user}`; // Lattices: UID de Marvel Rivals
    if (od?.platform) line += `\n   \uD83D\uDCF1 ${L.platform}: ${platformLabel(od.platform, lang === "EN")}`;
    if (od?.months)   line += `\n   \uD83D\uDCC5 ${L.duration}: ${od.months} ${od.months === 1 ? L.month : L.months}`;
    if (od?.uid)      line += `\n   \uD83C\uDD94 ID: ${od.uid}`;
    if (od?.server)   line += `\n   \uD83C\uDF0E ${usesZone(item.slug) ? "Zone ID" : L.server}: ${serverLabel(od.server, isEN)}`;
    if (od?.link)     line += `\n   \uD83D\uDD17 ${item.slug.startsWith("gamepass-") ? "Gamepass" : "Discord"}: ${od.link}`;
    return line;
  }).join("\n");

  const waMessage = [
    `\u2756 *${L.title}* \u2756`,
    "",
    `\uD83D\uDCCC ${L.order}: ${orderNumber}`,
    `\uD83D\uDC64 ${L.client}: ${contact.name}`,
    `\uD83D\uDCE7 ${L.email}: ${contact.email}`,
    `\uD83D\uDCDE ${L.phone}: ${contact.phone}`,
    "",
    `\uD83D\uDED2 ${L.products}:`,
    productoLines,
    "",
    `\uD83D\uDCB3 ${L.method}: ${"labelEN" in pm && lang === "EN" ? pm.labelEN : pm.label}`,
    `\uD83D\uDCB0 ${L.total}: ${displayTotal}`,
    "",
    `\uD83D\uDCC5 ${L.date}: ${fecha}`,
  ].join("\n");

  const waUrl = whatsappLink(waMessage);

  return (
    <>
      <Navbar />
      <main className="flex flex-col items-center px-4 py-16 md:py-20 text-center"
        style={{ background:"var(--bg)", minHeight:"72vh" }}>
      <h1 className="text-4xl md:text-5xl font-black mb-4 tracking-tight" style={{ color:"var(--text)" }}>
        {t.checkout.thankYou} 🎉
      </h1>
      <p className="text-sm mb-10" style={{ color:"var(--text-subtle)", maxWidth:"480px" }}>{t.checkout.successMsg}</p>

      <div className="w-full max-w-lg rounded-2xl overflow-hidden mb-8 text-left"
        style={{ background:"var(--card)", border:"1px solid var(--border)" }}>
        <div className="p-5 space-y-3" style={{ borderBottom:"1px solid var(--border)" }}>
          {[
            { label:"Total",                    value:displayTotal,              color:pm.colorLight },
            { label:t.checkout.status,           value:`⏳ ${t.checkout.pending}`, color:"#F59E0B"     },
            { label:t.checkout.paymentMethod,    value:`${pm.icon} ${"labelEN" in pm && lang==="EN" ? pm.labelEN : pm.label}`, color:"var(--text)" },
          ].map(row => (
            <div key={row.label} className="flex items-center justify-between">
              <span className="text-sm" style={{ color:"var(--text-muted)" }}>{row.label}:</span>
              <span className="text-sm font-bold" style={{ color: row.color }}>{row.value}</span>
            </div>
          ))}
        </div>
        <div className="p-5">
          <p className="text-xs font-bold mb-3" style={{ color:"var(--text)" }}>{t.checkout.products}:</p>
          <div className="space-y-3">
            {items.map(item => (
              <div key={lineKey(item)} className="flex items-center gap-3">
                <div className="relative w-12 h-12 rounded-xl overflow-hidden flex-shrink-0"
                  style={{ background:"linear-gradient(135deg,rgba(124,104,214,0.15),rgba(22,16,32,0.5))" }}>
                  <Image src={item.img} alt={item.name} fill sizes="80px" className="object-contain p-1"/>
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-bold truncate" style={{ color:"var(--text)" }}>
                    {item.name}{item.quantity > 1 ? ` x${item.quantity}` : ""}
                  </p>
                  {item.orderData?.gameName && <p className="text-[11px]" style={{ color:"var(--text-subtle)" }}>👤 {item.orderData.gameName}</p>}
                  {item.orderData?.platform && <p className="text-[11px]" style={{ color:"var(--text-subtle)" }}>🎮 {platformLabel(item.orderData.platform, lang === "EN")}</p>}
                </div>
                <span className="text-sm font-bold flex-shrink-0" style={{ color: pm.colorLight }}>
                  {formatPrice(item.price * item.quantity)}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="flex flex-col sm:flex-row gap-3 w-full max-w-lg">
        <a href={waUrl} target="_blank" rel="noopener noreferrer"
          className="flex-1 flex items-center justify-center gap-2 py-3.5 rounded-2xl text-sm font-bold text-white transition-all hover:scale-[1.02]"
          style={{ background:"linear-gradient(135deg,#22C55E,#16A34A)", boxShadow:"0 4px 16px rgba(34,197,94,0.35)" }}>
          💬 {t.checkout.sendReceipt}
        </a>
        <Link href="/games" onClick={clearCart}
          className="flex-1 flex items-center justify-center gap-2 py-3.5 rounded-2xl text-sm font-bold text-white transition-all hover:scale-[1.02]"
          style={{ background:"linear-gradient(135deg,#3B82F6,#1D4ED8)", boxShadow:"0 4px 16px rgba(59,130,246,0.35)" }}>
          🛒 {t.checkout.backToShop}
        </Link>
      </div>
      </main>
      <Footer />
    </>
  );
}

// ── Order Summary ──────────────────────────────────────────────
function OrderSummary({ selectedMethod }: { selectedMethod: PaymentId }) {
  const { formatPrice, rates, lang } = usePreferences();
  const t = useT();
  const { items, totalPrice, totalItems, updateQty, removeItem } = useCart();
  const breakdown = calcBreakdown(totalPrice, selectedMethod, rates);
  const hasFee    = breakdown.fee > 0;
  // PayPal: diferencia entre el subtotal en dólares (con recargo) y el carrito convertido.
  const usdSurcharge = selectedMethod === "paypal" ? breakdown.subtotal - totalPrice * (rates["USD"] ?? 0.269) : 0;
  const { overrides } = useVisibility();
  // Reloj para el aviso «No disponible» de los regalos de la tienda que ya salieron (se revisa cada 30 s).
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(id);
  }, []);

  if (items.length === 0) return (
    <div className="rounded-2xl p-8 text-center space-y-4"
      style={{ background:"var(--card)", border:"1px solid var(--border)" }}>
      <ShoppingCart size={32} style={{ color:"var(--text-subtle)", margin:"0 auto" }}/>
      <p className="text-sm font-semibold" style={{ color:"var(--text)" }}>{t.checkout.emptyCart}</p>
      <Link href="/"
        className="inline-block px-5 py-2.5 rounded-xl text-xs font-bold text-[var(--on-primary)]"
        style={{ background:"var(--primary)" }}>
        {t.checkout.goToShop}
      </Link>
    </div>
  );

  return (
    <div className="space-y-4">
      <div className="rounded-2xl overflow-hidden" style={{ background:"var(--card)", border:"1px solid var(--border)" }}>
        <div className="px-5 py-3.5 flex items-center gap-2"
          style={{ borderBottom:"1px solid var(--border)", background:"var(--surface)" }}>
          <ShoppingCart size={15} style={{ color:"var(--primary)" }}/>
          <p className="text-xs font-bold uppercase tracking-wider" style={{ color:"var(--text)" }}>
            {t.checkout.summary} ({totalItems} {totalItems === 1 ? t.checkout.product : t.checkout.productsPlural})
          </p>
        </div>
        <div className="divide-y divide-[var(--border)]">
          {items.map(item => {
            const od = item.orderData;
            const disc = item.priceOld > item.price ? Math.round((1 - item.price / item.priceOld) * 100) : 0;
            const isShopItem = item.tabLabel === "Tienda";
            const isUid = item.tabLabel === "Lattices"; // Marvel Rivals: se entrega por UID
            return (
              <div key={lineKey(item)} className="p-4 space-y-2">
                <div className="flex gap-3">
                  <div className="relative w-14 h-14 rounded-xl overflow-hidden flex-shrink-0"
                    style={{ background:"linear-gradient(135deg,rgba(124,104,214,0.15),rgba(22,16,32,0.5))" }}>
                    <Image src={item.img} alt={item.name} fill sizes="80px" className="object-contain p-1.5"/>
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-bold truncate" style={{ color:"var(--text)" }}>{item.name}</p>
                    {(hiddenInStore(item, overrides) || (item.expiresAt != null && now >= item.expiresAt)) && (
                      <p className="text-[11px] font-semibold" style={{ color:"#EF4444" }}>
                        {lang === "EN" ? "Not available — remove it to continue" : "No disponible: quítalo para continuar"}
                      </p>
                    )}
                    <div className="flex items-baseline gap-2 mt-1">
                      <span className="text-sm font-bold" style={{ color:"var(--primary)" }}>
                        {formatPrice(item.price * item.quantity)}
                      </span>
                      {disc > 0 && (
                        <span className="text-[10px] line-through" style={{ color:"var(--text-subtle)" }}>
                          {formatPrice(item.priceOld * item.quantity)}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <button onClick={() => updateQty(lineKey(item), item.quantity - 1)}
                      className="w-7 h-7 rounded-lg flex items-center justify-center transition-all hover:opacity-70"
                      style={{ background:"var(--surface)", border:"1px solid var(--border)", color:"var(--text-muted)" }}>
                      {item.quantity === 1 ? <Trash2 size={12}/> : <Minus size={12}/>}
                    </button>
                    <span className="text-xs font-bold w-5 text-center" style={{ color:"var(--text)" }}>{item.quantity}</span>
                    <button onClick={() => updateQty(lineKey(item), item.quantity + 1)}
                      disabled={item.quantity >= maxQuantity(item)}
                      title={item.quantity >= maxQuantity(item) ? (item.tabLabel === "Tienda" ? t.cart.maxOne : t.cart.onePerAccount) : undefined}
                      className="w-7 h-7 rounded-lg flex items-center justify-center transition-all hover:opacity-70 disabled:opacity-30 disabled:cursor-not-allowed"
                      style={{ background:"var(--surface)", border:"1px solid var(--border)", color:"var(--text-muted)" }}>
                      <Plus size={12}/>
                    </button>
                  </div>
                  <button onClick={() => removeItem(lineKey(item))}
                    className="flex items-center gap-1 text-[11px] font-medium transition-all hover:opacity-70"
                    style={{ color:"var(--text-subtle)", background:"none", border:"none", cursor:"pointer" }}>
                    <Trash2 size={11}/> {t.checkout.remove}
                  </button>
                </div>
                {od && Object.values(od).some(Boolean) && (
                  <div className="rounded-xl p-2.5 space-y-1"
                    style={{ background:"var(--surface)", border:"1px solid var(--border)" }}>
                    {od.gameName && <p className="text-[11px]" style={{ color:"var(--text-muted)" }}>👤 <strong style={{ color:"var(--text)" }}>{t.checkout.userLabel}:</strong> {od.gameName}</p>}
                    {od.user     && <p className="text-[11px]" style={{ color:"var(--text-muted)" }}>{isShopItem || isUid ? "🎮" : "📧"} <strong style={{ color:"var(--text)" }}>{isShopItem ? `${t.checkout.epicUserLabel}:` : isUid ? "UID:" : `${t.checkout.accountLabel}:`}</strong> {od.user}</p>}
                    {od.platform && <p className="text-[11px]" style={{ color:"var(--text-muted)" }}>🎮 <strong style={{ color:"var(--text)" }}>{t.checkout.platformLabel}:</strong> {platformLabel(od.platform, t.checkout.platformLabel === "Platform")}</p>}
                    {od.months   && <p className="text-[11px]" style={{ color:"var(--text-muted)" }}>📅 <strong style={{ color:"var(--text)" }}>{t.checkout.durationLabel}:</strong> {od.months} {od.months === 1 ? t.checkout.month : t.checkout.months}</p>}
                    {od.uid      && <p className="text-[11px]" style={{ color:"var(--text-muted)" }}>🆔 <strong style={{ color:"var(--text)" }}>ID:</strong> {od.uid}</p>}
                    {od.server   && <p className="text-[11px]" style={{ color:"var(--text-muted)" }}>🌎 <strong style={{ color:"var(--text)" }}>{usesZone(item.slug) ? "Zone ID" : t.checkout.platformLabel === "Platform" ? "Server" : "Servidor"}:</strong> {serverLabel(od.server, t.checkout.platformLabel === "Platform")}</p>}
                    {od.link     && <p className="text-[11px] break-all" style={{ color:"var(--text-muted)" }}>🔗 <strong style={{ color:"var(--text)" }}>{item.slug.startsWith("gamepass-") ? "Gamepass" : "Discord"}:</strong> {od.link}</p>}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      <div className="rounded-2xl p-4 space-y-2.5" style={{ background:"var(--card)", border:"1px solid var(--border)" }}>
        <div className="flex justify-between text-xs" style={{ color:"var(--text-muted)" }}>
          <span>{t.checkout.subtotal}</span><span>{formatPrice(totalPrice)}</span>
        </div>
        <div className="flex justify-between text-xs" style={{ color:"var(--text-muted)" }}>
          <span>{t.checkout.digitalShipping}</span>
          <span className="text-green-400 font-semibold">{t.checkout.free}</span>
        </div>
        {hasFee && (
          selectedMethod === "paypal" ? (
            <>
              {/* Recargo por pagar en dólares con PayPal: ya estaba en el total; ahora se ve en su línea. */}
              {usdSurcharge > 0.005 && (
                <div className="flex justify-between text-xs" style={{ color:"#009CDE" }}>
                  <span>{lang === "EN" ? "USD payment surcharge" : "Recargo por pago en dólares"}</span>
                  <span>+ $ {usdSurcharge.toFixed(2)}</span>
                </div>
              )}
              <div className="flex justify-between text-xs" style={{ color:"#009CDE" }}>
                <span>{t.checkout.feePaypal}</span><span>+ $ {breakdown.feePercent.toFixed(2)}</span>
              </div>
              <div className="flex justify-between text-xs" style={{ color:"#009CDE" }}>
                <span>{t.checkout.feePaypalFixed}</span><span>+ $ 0.30</span>
              </div>
            </>
          ) : (
            <div className="flex justify-between text-xs"
              style={{ color: "#F3D55B" }}>
              <span>{feeLabel(selectedMethod, t)}</span>
              <span>+ $ {breakdown.feePercent.toFixed(2)}</span>
            </div>
          )
        )}
        <div className="flex justify-between text-sm font-bold pt-2"
          style={{ borderTop:"1px solid var(--border)", paddingTop:"10px", color:"var(--text)" }}>
          <span>{t.checkout.total}</span>
          <span style={{ color:"var(--primary)" }}>
            {hasFee ? `$ ${breakdown.total.toFixed(2)}` : `S/ ${breakdown.total.toFixed(2)}`}
          </span>
        </div>
      </div>

      <div className="rounded-xl p-3.5 flex gap-2.5"
        style={{ background:"rgba(16,185,129,0.06)", border:"1px solid rgba(16,185,129,0.2)" }}>
        <Shield size={14} className="text-green-400 flex-shrink-0 mt-0.5"/>
        <p className="text-xs" style={{ color:"var(--text-muted)" }}>
          <strong style={{ color:"var(--text)" }}>{t.checkout.securePayment}</strong> {t.checkout.sslNote}
        </p>
      </div>
    </div>
  );
}

// ── Checkout Form ──────────────────────────────────────────────
function CheckoutForm({ onOpenModal, onMethodChange, proofRequired = false }: {
  onOpenModal: (method: PaymentId, contact: ContactData) => void;
  onMethodChange: (method: PaymentId) => void;
  /** Pedido con comprobante obligatorio: la captura se sube aquí, no por WhatsApp. */
  proofRequired?: boolean;
}) {
  // ── Pre-fill con los "Datos de compra" de la cuenta ────────
  // Nombre completo (fullName), NO el username. Si aún no lo han guardado,
  // el campo queda vacío para que lo escriban.
  // Mientras el cliente no toque un campo (null), se muestra el dato de su cuenta; así también
  // se rellena si inicia sesión después de abrir el checkout.
  const { user, loading: authLoading } = useAuth();
  const { openModal } = useAuthModal();
  const { lang: uiLang } = usePreferences();
  const EN = uiLang === "EN";
  const [nameRaw,  setName]  = useState<string | null>(null);
  const [emailRaw, setEmail] = useState<string | null>(null);
  const [phoneRaw, setPhone] = useState<string | null>(null);
  const name  = nameRaw  ?? user?.fullName ?? "";
  const email = emailRaw ?? user?.email    ?? "";
  const phone = phoneRaw ?? user?.phone    ?? "";
  const [method, setMethod] = useState<PaymentId>("yape");
  const [errors, setErrors] = useState<Record<string, boolean>>({});
  const { items } = useCart();
  const t = useT();

  function validate() {
    const e: Record<string, boolean> = {};
    if (!name.trim())                                    e.name  = true;
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) e.email = true;
    if (phone.replace(/\D/g, "").length < 6)            e.phone = true;
    setErrors(e);
    return Object.keys(e).length === 0;
  }
  // Por qué falla cada campo (vacío o mal escrito).
  const fieldError = (key: string, val: string) => {
    if (!val.trim()) return t.checkout.required;
    if (key === "email") return lang === "EN" ? "check it (e.g. name@gmail.com)" : "revísalo (ej. nombre@gmail.com)";
    if (key === "phone") return lang === "EN" ? "at least 6 digits" : "mínimo 6 dígitos";
    return t.checkout.required;
  };

  const { currency, lang } = usePreferences();

  const ALL_METHODS: { id: PaymentId; icon: string; label: string; desc: string }[] = [
    { id:"yape",          icon:"💜", label:"Yape - QR",            desc:t.checkout.descYape            },
    { id:"plin",          icon:"💚", label:"Plin - QR",             desc:t.checkout.descPlin            },
    { id:"transferencia", icon:"🏦", label:lang==="EN"?"Bank Transfer":"Transferencia Bancaria", desc:t.checkout.descTransfer },
    { id:"paypal",        icon:"🅿️", label:"PayPal",               desc:t.checkout.descPaypal           },
    { id:"binance",       icon:"🟡", label:"Binance Pay",           desc:t.checkout.descBinance          },
  ];

  const METHODS = ALL_METHODS.filter(m =>
    currency === "USD" ? ["paypal","binance"].includes(m.id) : ["yape","plin","transferencia"].includes(m.id)
  );

  const validIds     = METHODS.map(m => m.id);
  const currentMethod = validIds.includes(method) ? method : validIds[0] as PaymentId;

  useEffect(() => { onMethodChange(currentMethod); }, [currentMethod, onMethodChange]);

  return (
    <div className="space-y-6">
      {/* Datos de contacto */}
      <div className="rounded-2xl overflow-hidden" style={{ background:"var(--card)", border:"1px solid var(--border)" }}>
        <div className="px-5 py-3.5" style={{ borderBottom:"1px solid var(--border)", background:"var(--surface)" }}>
          <p className="text-xs font-bold uppercase tracking-wider" style={{ color:"var(--text)" }}>
            📋 {t.checkout.contactInfo}
          </p>
        </div>
        {/* Indicador si hay sesión activa */}
        {user && (
          <div className="mx-5 mt-4 px-3 py-2 rounded-xl flex items-center gap-2 text-xs"
            style={{ background:"rgba(34,197,94,0.07)", border:"1px solid rgba(34,197,94,0.2)", color:"#4ADE80" }}>
            <Check size={12} className="flex-shrink-0"/>
            {t.checkout.prefilledNote}
          </div>
        )}
        {/* Sin cuenta: el correo es su única forma de volver al pedido */}
        {!user && !authLoading && (
          <div className="mx-5 mt-4 px-3.5 py-3 rounded-xl text-xs leading-relaxed"
            style={{ background:"rgba(245,158,11,0.08)", border:"1px solid rgba(245,158,11,0.35)", color:"var(--text-muted)" }}>
            <strong style={{ color:"var(--text)" }}>{EN ? "Buying without an account? " : "¿Compras sin cuenta? "}</strong>
            {/* El chat solo existe en los pedidos con captura (interruptor del panel); el seguimiento, en todos. */}
            {EN ? `We'll email you the link to track your order${proofRequired ? " and chat with us" : ""}, so double-check your email. `
                : `Te enviaremos a tu correo el enlace para seguir tu pedido${proofRequired ? " y chatear con nosotros" : ""}: revisa que esté bien escrito. `}
            <button type="button" onClick={() => openModal("login")} className="font-bold underline underline-offset-2" style={{ color:"var(--primary)" }}>
              {EN ? "Sign in" : "Inicia sesión"}
            </button>
            {EN ? " to keep all your orders in your account." : " para tener todos tus pedidos en tu cuenta."}
          </div>
        )}
        <div className="p-5 space-y-4">
          {([
            { key:"name",  label:t.checkout.name,  val:name,  set:setName,  type:"text",  ph:t.checkout.namePlaceholder,  err:errors.name  },
            { key:"email", label:t.checkout.email, val:email, set:setEmail, type:"email", ph:t.checkout.emailPlaceholder, err:errors.email },
            { key:"phone", label:t.checkout.phone, val:phone, set:setPhone, type:"tel",   ph:"+51 999 999 999",           err:errors.phone },
          ]).map(f => (
            <div key={f.key}>
              <label className="text-[11px] font-semibold uppercase tracking-wider mb-1.5 block"
                style={{ color: f.err ? "#EF4444" : "var(--text-subtle)" }}>
                {f.label}{f.err && <span className="normal-case font-normal"> — {fieldError(f.key, f.val)}</span>}
              </label>
              <input
                type={f.type} placeholder={f.ph} value={f.val}
                onChange={e => { (f.set as (v: string) => void)(e.target.value); setErrors(p => ({ ...p, [f.key]:false })); }}
                className="w-full px-4 py-3 rounded-xl text-sm outline-none transition-all"
                style={{ background:"var(--card)", color:"var(--text)", border:`1px solid ${f.err ? "#EF4444" : "var(--border)"}` }}
                onFocus={e => (e.currentTarget.style.borderColor = f.err ? "#EF4444" : "var(--primary)")}
                onBlur={e  => (e.currentTarget.style.borderColor = f.err ? "#EF4444" : "var(--border)")}
              />
            </div>
          ))}
        </div>
      </div>

      {/* Métodos de pago */}
      <div className="rounded-2xl overflow-hidden" style={{ background:"var(--card)", border:"1px solid var(--border)" }}>
        <div className="px-5 py-3.5" style={{ borderBottom:"1px solid var(--border)", background:"var(--surface)" }}>
          <p className="text-xs font-bold uppercase tracking-wider" style={{ color:"var(--text)" }}>
            💳 {t.checkout.paymentMethod}
          </p>
        </div>
        <div className="p-4 space-y-2.5">
          {METHODS.map(m => {
            const active = currentMethod === m.id;
            const info   = PAYMENT_INFO[m.id];
            return (
              <button key={m.id} onClick={() => { setMethod(m.id as PaymentId); onMethodChange(m.id as PaymentId); }}
                className="w-full flex items-center gap-3 p-4 rounded-xl transition-all text-left"
                style={{ background: active ? info.bgColor : "var(--surface)", border:`1.5px solid ${active ? info.borderColor : "var(--border)"}` }}>
                <div className="w-12 h-8 flex items-center justify-center flex-shrink-0 rounded-lg overflow-hidden"
                  style={{ background:"rgba(255,255,255,0.08)" }}>
                  <Image src={info.logo} alt={m.label} width={48} height={32} className="object-contain w-10 h-7"/>
                </div>
                <div className="flex-1">
                  <p className="text-sm font-bold" style={{ color: active ? info.colorLight : "var(--text)" }}>{m.label}</p>
                  <p className="text-[11px] mt-0.5" style={{ color:"var(--text-subtle)" }}>
                    {proofRequired && m.id !== "paypal" && m.id !== "binance"
                      ? (() => {
                          const via = m.id === "transferencia" ? "BCP, Interbank o BBVA" : m.label.replace(" - QR", "");
                          return lang === "EN" ? `Pay with ${via.replace(" o ", " or ")} and upload the screenshot here.` : `Paga con ${via} y sube la captura aquí mismo.`;
                        })()
                      : m.desc}
                  </p>
                </div>
                <div className="w-5 h-5 rounded-full border-2 flex items-center justify-center flex-shrink-0 transition-all"
                  style={{ borderColor: active ? info.colorLight : "var(--border)", background: active ? info.colorLight : "transparent" }}>
                  {active && <div className="w-2 h-2 rounded-full bg-white"/>}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {items.some(i => i.orderData && Object.values(i.orderData).some(Boolean)) && (
        <div className="rounded-xl p-4 flex gap-3"
          style={{ background:"rgba(59,130,246,0.06)", border:"1px solid rgba(59,130,246,0.2)" }}>
          <AlertCircle size={15} className="text-blue-400 flex-shrink-0 mt-0.5"/>
          <p className="text-xs leading-relaxed" style={{ color:"var(--text-muted)" }}>
            <strong style={{ color:"var(--text)" }}>{EN ? "Check your details before paying. " : "Revisa tus datos antes de pagar. "}</strong>
            {t.checkout.gameDataNote}
          </p>
        </div>
      )}

      {feeLabel(currentMethod, t) && (
        <div className="rounded-xl px-4 py-3 flex items-center gap-2"
          style={{ background:"rgba(245,158,11,0.07)", border:"1px solid rgba(245,158,11,0.2)" }}>
          <AlertCircle size={13} className="text-yellow-400 flex-shrink-0"/>
          <p className="text-[11px]" style={{ color:"var(--text-muted)" }}>
            {t.checkout.feeNotice} {(feeLabel(currentMethod, t) ?? "").toLowerCase()} {t.checkout.feeNoticeSuffix}
          </p>
        </div>
      )}

      {/* En otra pestaña: aquí se perdería lo que ya escribió. */}
      <p className="text-xs text-center leading-relaxed" style={{ color:"var(--text-muted)" }}>
        {EN ? "By placing your order you accept our " : "Al hacer tu pedido aceptas nuestros "}
        <Link href="/terms" target="_blank" className="font-semibold underline underline-offset-2" style={{ color:"var(--primary)" }}>
          {EN ? "Terms and Conditions" : "Términos y Condiciones"}
        </Link>
        {EN ? " and our " : " y nuestra "}
        <Link href="/refunds" target="_blank" className="font-semibold underline underline-offset-2" style={{ color:"var(--primary)" }}>
          {EN ? "Refund Policy" : "Política de Reembolsos"}
        </Link>.
      </p>

      <button
        onClick={() => { if (validate()) onOpenModal(currentMethod, { name: name.trim(), email: email.trim(), phone: phone.trim() }); }}
        disabled={items.length === 0}
        className="w-full flex items-center justify-center gap-2 py-4 rounded-2xl text-sm font-bold text-white transition-all hover:scale-[1.01] disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:scale-100"
        style={{
          background:`linear-gradient(135deg,${PAYMENT_INFO[currentMethod].color},${PAYMENT_INFO[currentMethod].colorLight})`,
          boxShadow:`0 4px 24px ${PAYMENT_INFO[currentMethod].color}50`,
        }}>
        <Zap size={16}/>
        {t.checkout.pay} {lang === "EN" && "labelEN" in PAYMENT_INFO[currentMethod] ? PAYMENT_INFO.transferencia.labelEN : PAYMENT_INFO[currentMethod].label}
      </button>

      <div className="flex items-center justify-center gap-6">
        {[
          { icon:<Shield size={13} className="text-green-400"/>,       text:t.trust.securePayment   },
          { icon:<Zap    size={13} className="text-yellow-400"/>,      text:t.trust.instantDelivery },
          { icon:<MessageCircle size={13} className="text-blue-400"/>, text:t.trust.support         },
        ].map(item => (
          <div key={item.text} className="flex items-center gap-1.5">
            {item.icon}
            <span className="text-[11px]" style={{ color:"var(--text-subtle)" }}>{item.text}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

// ── MAIN ───────────────────────────────────────────────────────
export default function CheckoutPageClient() {
  const { rates, lang } = usePreferences();
  const { items, totalPrice, clearCart, holdCart } = useCart();
  const t = useT();
  const router = useRouter();
  const { overrides } = useVisibility();

  // Comprobante de pago (pavos con el interruptor del panel encendido). forceProof: el servidor
  // lo pidió aunque esta pantalla aún no lo sabía (interruptor encendido hace un momento).
  const [forceProof, setForceProof] = useState(false);
  const proofRequired = forceProof || cartNeedsProof(items.map(i => i.slug), overrides);
  const [proof, setProof] = useState<PreparedProof | null>(null);
  const [proofBusy, setProofBusy] = useState(false);
  const [proofError, setProofError] = useState("");
  async function pickProof(file: File) {
    setProofBusy(true);
    setProofError("");
    try {
      setProof(await prepareProof(file));
    } catch (e) {
      const code = e instanceof Error ? e.message : "";
      setProofError(lang === "EN"
        ? (code === "too-big" ? "The image is too large (max 15 MB)." : "That file isn't an image we can read. Upload a screenshot (JPG or PNG).")
        : (code === "too-big" ? "La imagen es demasiado grande (máximo 15 MB)." : "No pudimos leer ese archivo. Sube una captura (JPG o PNG)."));
    } finally {
      setProofBusy(false);
    }
  }
  const [modal,          setModal]          = useState<PaymentId | null>(null);
  // Al abrir la ventana de pago se congela el carrito (onOpenModal); al cerrarla o salir de la página, se suelta.
  useEffect(() => { if (modal === null) holdCart(null); }, [modal, holdCart]);
  useEffect(() => () => holdCart(null), [holdCart]);
  const [selectedMethod, setSelectedMethod] = useState<PaymentId>("yape");
  const [success,        setSuccess]        = useState(false);
  const [paidWith,       setPaidWith]       = useState<PaymentId>("yape");
  const [contact,        setContact]        = useState<ContactData>({ name:"", email:"", phone:"" });
  const [orderNumber,    setOrderNumber]    = useState("");

  const [saveError, setSaveError] = useState("");
  // Una clave por número de pedido: los reintentos del mismo pedido reutilizan la misma.
  const checkoutKeyRef = useRef<{ ordNum: string; key: string } | null>(null);
  // Método + monto para el que se subió la captura: si cambian, la captura ya no sirve.
  const proofForRef = useRef("");

  // Guarda el pedido en el backend (que además envía los correos). Devuelve false si no se
  // pudo: en ese caso NO se vacía el carrito ni se muestra la pantalla de éxito.
  async function saveOrder(method: PaymentId, total: number, ordNum: string): Promise<{ ok: boolean; token?: string; error?: string; proofMissing?: boolean }> {
    // Works for both logged-in users and guests — backend only needs email
    const orderItems = items.map(i => {
      const od = i.orderData;
      const details: Record<string, string> = {};
      if (od?.uid) details.uid = od.uid;
      else if (od?.user && i.tabLabel === "Lattices") details.uid = od.user;
      if (od?.user && i.tabLabel === "Tienda") details.gameName = od.user; // regalo: usuario de Epic Games
      // Cualquier otro "user" (p. ej. el enlace del Game Pass de Robux): también por producto, así
      // un pedido con dos productos para cuentas distintas no pierde el dato del segundo.
      else if (od?.user && i.tabLabel !== "Lattices") details.user = od.user;
      if (od?.gameName) details.gameName = od.gameName;
      if (od?.server) details.server = od.server;
      if (od?.link) details.link = od.link;
      if (od?.platform) details.platform = PLATFORM_LABELS[od.platform] ?? od.platform;
      return {
        productId: i.slug, name: i.name, price: i.price, quantity: i.quantity, image: i.img,
        details: Object.keys(details).length ? details : undefined,
      };
    });

    const formData: Record<string, string> = {
      name: contact.name, email: contact.email, phone: contact.phone,
    };
    // Add game-specific data from cart items. Los regalos de la tienda de
    // Fortnite (tabLabel "Tienda") llevan el usuario de Epic Games; el resto
    // de juegos usan "gameAccount" (cuenta/correo del juego).
    for (const item of items) {
      const od = item.orderData;
      const isShop = item.tabLabel === "Tienda";
      if (od?.user) {
        if (item.tabLabel === "Lattices") { if (!formData.uid) formData.uid = od.user; } // UID de Marvel Rivals
        else if (isShop && !formData.epicUser)    formData.epicUser = od.user;
        else if (!isShop && !formData.gameAccount) formData.gameAccount = od.user;
      }
      if (od?.gameName && !formData.gameName)  formData.gameName = od.gameName;
      if (od?.uid && !formData.uid)            formData.uid = od.uid;
      if (od?.server && !formData.server)      formData.server = od.server;
      if (od?.link && !formData.link)          formData.link = od.link;
      // Se guarda el nombre ("Central de Entrenadores Pokémon", "Epic Games"…), no el código interno: así se lee en el panel y los correos.
      if (od?.platform && !formData.platform)  formData.platform = PLATFORM_LABELS[od.platform] ?? od.platform;
    }

    // Directo al backend (CORS permite la web): así su límite por IP cuenta la IP del cliente
    // y no la del servidor de Next, que sumaría los pedidos de todos los clientes.
    const txCurrency = ["paypal","binance"].includes(method) ? "USD" : "PEN";

    if (checkoutKeyRef.current?.ordNum !== ordNum) checkoutKeyRef.current = { ordNum, key: genCheckoutKey() };

    const orderPayload = {
      email: contact.email,
      order: {
        orderId: Number(ordNum),
        checkoutKey: checkoutKeyRef.current.key,
        total,
        currency: txCurrency,
        paymentMethod: method,
        status: "pending",
        lang: lang === "EN" ? "EN" : "ES",
        formData,
        // Cada producto lleva sus propios datos de cuenta (un pedido puede ser para cuentas distintas).
        items: orderItems.map(i => ({ id: i.productId, name: i.name, price: i.price, quantity: i.quantity, image: i.image, details: i.details })),
        ...(proofRequired && proof ? { proof: { data: proof.data } } : {}),
      },
    };

    // El backend deduplica por (email, orderId) — un reintento tras un guardado
    // que sí entró devuelve 200 y NO crea otra fila. Solo reintentamos ante
    // fallos de red / timeout, no ante un 4xx (payload inválido: no se arregla).
    let savedToBackend = false;
    let token: string | undefined;
    let clientError: string | undefined;
    for (let attempt = 0; attempt < 3 && !savedToBackend; attempt++) {
      try {
        if (attempt > 0) await new Promise(r => setTimeout(r, 1000 * attempt));
        const { data, error, status } = await api<{ token?: string }>("/orders", { method: "POST", body: JSON.stringify(orderPayload), timeoutMs: 90_000 });
        if (!error) {
          savedToBackend = true;
          token = data?.token ?? undefined;
        } else {
          console.error(`[checkout] Order save attempt ${attempt + 1} — status ${status}:`, error);
          if (status >= 400 && status < 500) { clientError = error; break; } // no reintentar
        }
      } catch (e) {
        console.error(`[checkout] Order save attempt ${attempt + 1} error:`, e);
      }
    }

    if (!savedToBackend) {
      console.error("[checkout] Order save failed after retries.");
    }
    // Los correos (recibo al cliente + aviso al admin) los envía el backend al guardar el
    // pedido. El historial del perfil lo lee del backend (GET /orders/me).
    if (savedToBackend) return { ok: true, token };
    const proofMissing = !!clientError && /captura|comprobante/i.test(clientError);
    return { ok: false, error: clientError, proofMissing };
  }

  const [confirming,     setConfirming]     = useState(false);
  const confirmingRef = useRef(false);
  // Snapshots captured before clearCart() so SuccessScreen has correct data
  const [snapItems,      setSnapItems]      = useState<typeof items>([]);
  const [snapTotal,      setSnapTotal]      = useState(0);
  const [snapCurrency,   setSnapCurrency]   = useState("PEN");

  async function handleConfirm() {
    // Candado anti-doble-envío: un doble clic / doble evento no debe generar
    // dos pedidos (el ref bloquea aunque el re-render aún no haya aplicado).
    if (confirmingRef.current) return;
    // Algo que se ocultó desde el panel (p. ej. sin stock) no se puede comprar.
    const hidden = items.find(i => hiddenInStore(i, overrides));
    if (hidden) {
      setSaveError(lang === "EN"
        ? `"${hidden.name}" is not available right now. Remove it from your cart to continue.`
        : `«${hidden.name}» no está disponible por ahora. Quítalo del carrito para continuar.`);
      return;
    }
    // Un regalo de la tienda que ya salió de la tienda de Fortnite no se puede regalar.
    const gone = items.find(i => i.expiresAt && Date.now() >= i.expiresAt);
    if (gone) {
      setSaveError(lang === "EN"
        ? `"${gone.name}" already left the Fortnite shop. Remove it from your cart to continue.`
        : `«${gone.name}» ya salió de la tienda de Fortnite. Quítalo del carrito para continuar.`);
      return;
    }
    confirmingRef.current = true;
    setConfirming(true);
    const finalTotal  = calcFinalPrice(totalPrice, paidWith, rates);
    const txCurrency  = ["paypal","binance"].includes(paidWith) ? "USD" : "PEN";
    // Snapshot BEFORE clearing cart
    setSnapItems([...items]);
    setSnapTotal(finalTotal);
    setSnapCurrency(txCurrency);
    setSaveError("");
    try {
      const usedProof = proofRequired && !!proof;
      const saved = await saveOrder(paidWith, finalTotal, orderNumber);
      if (!saved.ok) {
        if (saved.proofMissing) {
          setForceProof(true);
          setSaveError(proofErrorText(saved.error ?? "", lang === "EN"));
          return;
        }
        // Error que explica el servidor (4xx): se muestra tal cual; sin respuesta, el de conexión.
        setSaveError(saved.error && /comprobante|imagen|captura/i.test(saved.error) ? proofErrorText(saved.error, lang === "EN")
          : saved.error ? saved.error
          : lang === "EN"
          ? "We couldn't register your order. Check your connection and press Confirm again, or message us on WhatsApp. Your cart is still saved."
          : "No pudimos registrar tu pedido. Revisa tu conexión y pulsa Confirmar de nuevo, o escríbenos por WhatsApp. Tu carrito sigue guardado.");
        return;
      }
      // Pedido con comprobante: la página del pedido muestra su estado en vivo.
      if (usedProof && saved.token) {
        clearCart();
        setModal(null);
        router.push(`${trackPath(saved.token)}&nuevo=1`);
        return;
      }
      clearCart();
      setModal(null);
      setSuccess(true);
    } finally {
      setConfirming(false);
      confirmingRef.current = false;
    }
  }

  if (success) {
    return (
      <SuccessScreen
        total={snapTotal}
        paymentMethod={paidWith}
        currencyUsed={snapCurrency}
        items={snapItems}
        contact={contact}
        orderNumber={orderNumber}
      />
    );
  }

  return (
    <>
      <Navbar />
      <main style={{ background:"var(--bg)", minHeight:"100vh" }}>
        <div className="max-w-[1200px] mx-auto px-4 lg:px-8 py-10">
          <div className="flex items-center gap-3 mb-8 season-band season-band--pad">
            <SeasonSky variant="band" />
            <Link href="/games"
              className="w-9 h-9 rounded-xl flex items-center justify-center hover:opacity-70 transition-all"
              style={{ background:"var(--card)", border:"1px solid var(--border)", color:"var(--text-muted)" }}>
              <ArrowLeft size={16}/>
            </Link>
            <div>
              <h1 className="text-lg font-bold" style={{ color:"var(--text)" }}>{t.checkout.title}</h1>
              <nav className="flex items-center gap-1.5 text-[11px]" style={{ color:"var(--text-subtle)" }}>
                <Link href="/" className="hover:opacity-80">{t.checkout.home}</Link>
                <ChevronRight size={10}/>
                <Link href="/games" className="hover:opacity-80">{t.checkout.shop}</Link>
                <ChevronRight size={10}/>
                <span style={{ color:"var(--text)" }}>{t.checkout.title}</span>
              </nav>
            </div>
          </div>

          {/* Fuera de horario: se avisa ANTES de pagar desde cuándo se atiende el pedido. */}
          <OffHoursNotice variant="checkout" className="mb-6" />

          <div className="grid grid-cols-1 lg:grid-cols-[1fr_400px] gap-8 items-start">
            <CheckoutForm proofRequired={proofRequired} onMethodChange={setSelectedMethod} onOpenModal={(m, c) => {
              const proofFor = `${m}|${calcFinalPrice(totalPrice, m, rates).toFixed(2)}`;
              if (proofForRef.current !== proofFor) { setProof(null); setProofError(""); proofForRef.current = proofFor; }
              setPaidWith(m);
              setContact(c);
              setOrderNumber(genOrderNumber());
              setSaveError("");
              holdCart(items); // mientras paga, el total no cambia aunque termine una oferta
              setModal(m);
            }}/>
            <div className="lg:sticky lg:top-[90px]">
              <OrderSummary selectedMethod={selectedMethod}/>
            </div>
          </div>
        </div>
      </main>
      <Footer/>

      {modal && (
        <PaymentModal
          paymentId={modal}
          total={calcFinalPrice(totalPrice, modal, rates)}
          onConfirm={handleConfirm}
          onClose={() => !confirming && setModal(null)}
          loading={confirming}
          error={saveError}
          proofRequired={proofRequired}
          proof={proof}
          onPickProof={pickProof}
          proofBusy={proofBusy}
          proofError={proofError}
        />
      )}
    </>
  );
}
