"use client";
// Ventana de pago: 1) cuánto y a dónde pagar, 2) subir la captura. El botón de abajo siempre hace lo que toca: abre el
// selector de imágenes mientras no hay captura y envía el pedido cuando ya está.
import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { CircleAlert, CircleCheckBig, Download, ImagePlus, Loader2, MessageCircle, Send } from "lucide-react";
import Dialog from "@/components/ui/Dialog";
import { usePreferences } from "@/context/PreferencesContext";
import { useT } from "@/i18n";
import { whatsappLink } from "@/config/site";
import type { PreparedProof } from "@/lib/paymentProof";
import CopyButton from "./CopyButton";
import ProofUpload from "./ProofUpload";
import { methodLabel, money, PAYMENT_INFO, paysInUsd, whatsappHint, type PaymentId } from "./payment";

const SLOW_MS = 8000;

export interface PaymentSheetProps {
  open: boolean;
  onClose: () => void;
  method: PaymentId;
  total: number;
  orderNumber: string;
  proofRequired: boolean;
  proof: PreparedProof | null;
  onPick: (file: File) => void;
  preparing: boolean;
  proofError: string;
  sending: boolean;
  /** Pedido guardado: enlace a su página mientras se abre. */
  sentTo: string | null;
  error: string;
  onConfirm: () => void;
}

/** Dato de la cuenta con su botón de copiar. */
function Row({ id, label, value, copy = value, logo, EN }: { id: string; label: string; value: string; copy?: string; logo?: string; EN: boolean }) {
  return (
    <div className="flex items-center gap-3 py-2.5">
      {logo && <Image src={logo} alt="" width={36} height={36} className="h-9 w-9 flex-shrink-0 rounded-[10px] object-cover" />}
      <div className="min-w-0 flex-1">
        <p className="text-[13px] text-subtle">{label}</p>
        <p id={id} className="select-all text-base font-bold leading-snug text-ink [overflow-wrap:anywhere]">{value}</p>
      </div>
      <CopyButton text={copy} target={id} name={label} EN={EN} />
    </div>
  );
}

function StepTitle({ n, done = false, children }: { n: number; done?: boolean; children: React.ReactNode }) {
  return (
    <h3 className="flex items-center gap-2.5 text-base font-bold text-ink">
      <span className={`flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-full text-[13px] ${done ? "bg-ok-soft text-ok" : "bg-primary text-on-primary"}`}>
        {done ? <CircleCheckBig size={16} aria-hidden /> : n}
      </span>
      {children}
    </h3>
  );
}

export default function PaymentSheet(p: PaymentSheetProps) {
  const { lang } = usePreferences();
  const t = useT();
  const EN = lang === "EN";
  const info = PAYMENT_INFO[p.method];
  const usd = paysInUsd(p.method);
  const amount = money(p.total, usd);
  const input = useRef<HTMLInputElement>(null);
  const pick = () => input.current?.click();
  const missing = p.proofRequired && !p.proof;
  const busy = p.sending || p.preparing;
  // Abajo, junto al botón: en el celular la zona de la captura queda fuera de la vista. Con WhatsApp, porque quizá ya pagó.
  const problem = p.error || p.proofError;

  // Si el envío demora, se avisa: con mala señal la captura puede tardar y cerrar la página haría dudar al cliente.
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    if (!p.sending) return;
    const id = setTimeout(() => setSlow(true), SLOW_MS);
    return () => { clearTimeout(id); setSlow(false); };
  }, [p.sending]);

  // En computadora la captura se puede pegar con Ctrl + V.
  const canPaste = p.open && p.proofRequired && !busy && !p.sentTo;
  const onPick = useRef(p.onPick);
  useEffect(() => { onPick.current = p.onPick; });
  useEffect(() => {
    if (!canPaste) return;
    const onPaste = (e: ClipboardEvent) => {
      const file = [...(e.clipboardData?.items ?? [])].find((i) => i.kind === "file" && i.type.startsWith("image/"))?.getAsFile();
      if (file) { e.preventDefault(); onPick.current(file); }
    };
    document.addEventListener("paste", onPaste);
    return () => document.removeEventListener("paste", onPaste);
  }, [canPaste]);

  // Recién elegida, la captura se muestra completa para que la revise antes de enviar.
  const proofBox = useRef<HTMLElement>(null);
  const shown = useRef(p.proof);
  useEffect(() => {
    if (p.proof && p.proof !== shown.current) proofBox.current?.scrollIntoView({ block: "nearest" });
    shown.current = p.proof;
  }, [p.proof]);

  const title = p.method === "transferencia"
    ? (EN ? "Pay by bank transfer" : "Paga por transferencia")
    : `${EN ? "Pay with" : "Paga con"} ${methodLabel(p.method, EN)}`;

  const footer = p.sentTo ? null : (
    <div className="flex flex-col gap-3">
      {problem && (
        <div role="alert" className="flex gap-2.5 rounded-xl bg-danger-soft px-3.5 py-3 text-sm leading-relaxed text-ink">
          <CircleAlert size={18} className="mt-0.5 flex-shrink-0 text-danger" aria-hidden />
          <div className="min-w-0">
            <p>{problem}</p>
            <a href={whatsappLink(EN ? `Hi, I couldn't finish my order ${p.orderNumber} on the website (${amount}, ${methodLabel(p.method, EN)}). Can you help me?`
              : `Hola, no pude terminar mi pedido ${p.orderNumber} en la web (${amount}, ${methodLabel(p.method, EN)}). ¿Me ayudan?`)}
              target="_blank" rel="noopener noreferrer" className="mt-1 inline-flex min-h-8 items-center gap-1.5 font-semibold text-primary underline underline-offset-2">
              <MessageCircle size={16} aria-hidden /> {EN ? "Message us on WhatsApp" : "Escríbenos por WhatsApp"}
            </a>
          </div>
        </div>
      )}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        {p.proof && p.proofRequired ? (
          <div className="flex min-w-0 items-center gap-3">
            {/* eslint-disable-next-line @next/next/no-img-element -- vista previa local (data URL) */}
            <img src={p.proof.preview} alt="" className="h-12 w-10 flex-shrink-0 rounded-lg border border-line object-cover object-top" />
            <p className="min-w-0 flex-1 text-sm font-semibold text-ok" role="status">{EN ? "Screenshot ready" : "Captura lista"}</p>
            <button type="button" onClick={pick} disabled={busy} className="btn btn-ghost min-h-11 px-3 text-sm">{EN ? "Change" : "Cambiar"}</button>
          </div>
        ) : (
          <p className="text-center text-[13px] leading-snug text-muted sm:text-left">
            {p.proofRequired
              ? (EN ? "You can leave to pay: we keep your order here." : "Puedes salir a pagar: tu pedido te espera aquí.")
              : (EN ? "After confirming, send us the receipt on WhatsApp." : "Al confirmar, envíanos el comprobante por WhatsApp.")}
          </p>
        )}
        <button type="button" onClick={missing ? pick : p.onConfirm} disabled={busy} className="btn btn-primary btn-lg w-full sm:w-auto sm:min-w-[260px]">
          {p.sending ? <><Loader2 size={18} className="animate-spin" aria-hidden /> {EN ? "Sending your order…" : "Enviando tu pedido…"}</>
            : p.preparing ? <><Loader2 size={18} className="animate-spin" aria-hidden /> {EN ? "Preparing screenshot…" : "Preparando captura…"}</>
            : missing ? <><ImagePlus size={19} aria-hidden /> {EN ? "Upload payment screenshot" : "Subir captura del pago"}</>
            : p.proofRequired ? <><Send size={18} aria-hidden /> {EN ? "Send order" : "Enviar pedido"}</>
            : <>{EN ? "Confirm order" : "Confirmar pedido"}</>}
        </button>
      </div>
      <p role="status" className="text-center text-sm font-semibold text-warn empty:hidden">
        {slow && p.sending ? (EN ? "This is taking a bit. Don't close this page." : "Está tardando un poco. No cierres esta página.") : ""}
      </p>
    </div>
  );

  return (
    <Dialog
      open={p.open} onClose={p.onClose} variant="sheet" width={820} closeOnBack keepOnOutside
      title={title} closeLabel={EN ? "Close payment" : "Cerrar pago"} footer={footer} bodyClassName="p-4 sm:py-5"
      header={
        <div className="flex items-center gap-3">
          <span className="flex flex-shrink-0">
            {info.logos.map((src, i) => (
              <Image key={src} src={src} alt="" width={36} height={36} className={`h-9 w-9 rounded-[10px] object-cover ${info.logos.length > 1 ? `ring-2 ring-surface ${i ? "-ml-3" : ""}` : ""}`} />
            ))}
          </span>
          <div className="min-w-0">
            <p className="truncate font-readex text-base font-bold leading-tight text-ink">{title}</p>
            <p className="text-[13px] text-muted">
              {p.sentTo ? (EN ? "Order sent" : "Pedido enviado")
                : missing || !p.proofRequired ? (EN ? "Step 2 of 3" : "Paso 2 de 3") : (EN ? "Step 3 of 3" : "Paso 3 de 3")}
            </p>
          </div>
        </div>
      }
    >
      {p.sentTo ? <Sent to={p.sentTo} EN={EN} /> : (
        <div className="space-y-6">
          <section>
            <StepTitle n={2} done={!missing && p.proofRequired}>{EN ? "Pay the exact amount" : "Paga el monto exacto"}</StepTitle>
            <div className={`mt-4 grid items-start gap-x-6 gap-y-4 ${info.qr ? "md:grid-cols-[264px_minmax(0,1fr)]" : ""}`}>
              <div className="min-w-0 md:order-2">
                <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 rounded-2xl bg-primary-soft px-4 py-3.5">
                  <div>
                    <p className="text-[13px] font-medium text-muted">{EN ? "Total to pay" : "Total a pagar"}</p>
                    <p id="monto-pago" onCopy={(e) => { e.preventDefault(); e.clipboardData.setData("text/plain", p.total.toFixed(2)); }} className="select-all whitespace-nowrap font-readex text-[32px] font-bold leading-tight tracking-tight text-ink">{amount}</p>
                  </div>
                  <CopyButton text={p.total.toFixed(2)} target="monto-pago" name={EN ? "Amount" : "Monto"} label={EN ? "Copy amount" : "Copiar monto"} EN={EN} className="btn-secondary" />
                </div>
                <div className="mt-1.5 divide-y divide-line-soft px-1">
                  {info.phone && <Row id="pago-numero" label={EN ? "Number" : "Número"} value={info.phone} copy={info.phone.replace(/\s/g, "")} EN={EN} />}
                  {info.accounts?.map((a) => (
                    <Row key={a.bank} id={`pago-${a.bank}`} label={a.bank} value={a.number} copy={a.number.replace(/\s/g, "")} logo={a.logo} EN={EN} />
                  ))}
                  {info.email && <Row id="pago-correo" label={EN ? "PayPal email" : "Correo de PayPal"} value={info.email} EN={EN} />}
                  {info.payId && <Row id="pago-id" label="Pay ID" value={info.payId} EN={EN} />}
                  <Row id="pago-titular" label={EN ? "Account holder" : "A nombre de"} value={info.name} EN={EN} />
                </div>
              </div>
              {info.qr && <Qr src={info.qr} method={p.method} EN={EN} />}
            </div>
            {p.method === "paypal" && (
              <div className="mt-4 rounded-2xl bg-warn-soft p-4">
                <p className="flex items-center gap-2 text-sm font-bold text-ink">
                  <CircleAlert size={18} className="flex-shrink-0 text-warn" aria-hidden />
                  {EN ? "Required message: include it in your payment" : "Mensaje obligatorio: inclúyelo en el pago"}
                </p>
                <div className="mt-2 flex flex-col gap-3 sm:flex-row sm:items-center">
                  <p id="pago-mensaje" className="min-w-0 flex-1 select-all text-sm leading-relaxed text-ink">{t.checkout.paypalNote}</p>
                  <CopyButton text={t.checkout.paypalNote} target="pago-mensaje" name={EN ? "Message" : "Mensaje"} label={EN ? "Copy message" : "Copiar mensaje"} EN={EN} className="btn-secondary" />
                </div>
              </div>
            )}
            {p.method === "binance" && <p className="mt-3 text-sm leading-relaxed text-muted">{t.checkout.binanceUsePayId}</p>}
          </section>

          {p.proofRequired ? (
            <section ref={proofBox} className="scroll-m-4">
              <StepTitle n={3} done={!missing}>{EN ? "Upload your payment screenshot" : "Sube la captura de tu pago"}</StepTitle>
              <ProofUpload proof={p.proof} onOpen={pick} onPick={p.onPick} preparing={p.preparing} failed={!!p.proofError} disabled={p.sending} />
            </section>
          ) : (
            <section>
              <StepTitle n={3}>{EN ? "Confirm and send us your receipt" : "Confirma y envíanos tu comprobante"}</StepTitle>
              <p className="mt-2 pl-[38px] text-sm leading-relaxed text-muted">{whatsappHint(p.method, t)}</p>
            </section>
          )}
        </div>
      )}
      <input ref={input} type="file" accept="image/*" hidden aria-label={EN ? "Payment screenshot" : "Captura del pago"}
        onChange={(e) => { const f = e.target.files?.[0]; if (f) p.onPick(f); e.target.value = ""; }} />
    </Dialog>
  );
}

/** En computadora, grande y primero (se escanea con el celular). En celular no se puede escanear la propia pantalla: se guarda. */
function Qr({ src, method, EN }: { src: string; method: PaymentId; EN: boolean }) {
  const app = PAYMENT_INFO[method].label;
  return (
    <div className="flex items-center gap-4 rounded-2xl border border-line p-3 md:order-1 md:flex-col md:gap-3 md:border-0 md:p-0">
      <span className="flex-shrink-0 rounded-xl bg-white p-2 md:w-full md:rounded-2xl md:border md:border-line md:p-4">
        <Image src={src} alt={EN ? `${app} QR code` : `Código QR de ${app}`} width={232} height={232} priority className="h-[84px] w-[84px] object-contain md:h-auto md:w-full" />
      </span>
      <div className="min-w-0 md:text-center">
        <p className="text-sm leading-snug text-muted">
          <span className="md:hidden">{EN ? "Prefer the QR? Save it and open it from your app." : "¿Prefieres el QR? Guárdalo y ábrelo desde tu app."}</span>
          <span className="hidden md:inline">{method === "plin"
            ? (EN ? "Scan it with your banking app" : "Escanéalo con la app de tu banco")
            : (EN ? `Scan it with your ${app} app` : `Escanéalo con tu app de ${app}`)}</span>
        </p>
        <a href={src} download={`${method}-kidstore.png`} className="btn btn-secondary mt-2 min-h-11 px-3.5 text-[13px] md:hidden">
          <Download size={16} aria-hidden /> {EN ? "Save QR" : "Guardar QR"}
        </a>
      </div>
    </div>
  );
}

/** Pedido guardado: se ve un momento mientras se abre su página (o queda el botón si no abre sola). */
function Sent({ to, EN }: { to: string; EN: boolean }) {
  return (
    <div role="status" className="flex min-h-[50dvh] flex-col items-center justify-center text-center sm:min-h-[320px]">
      <span className="flex h-20 w-20 items-center justify-center rounded-full bg-ok-soft text-ok"><CircleCheckBig size={40} aria-hidden /></span>
      <p className="mt-5 font-readex text-2xl font-bold tracking-tight text-ink">{EN ? "We got your order!" : "¡Recibimos tu pedido!"}</p>
      <p className="mt-2 max-w-sm text-[15px] leading-relaxed text-muted">
        {EN ? "We'll verify your payment and let you know in your order's chat. Opening it…" : "Verificaremos tu pago y te avisaremos en el chat de tu pedido. Lo estamos abriendo…"}
      </p>
      <a href={to} className="btn btn-primary btn-lg mt-6">{EN ? "See my order" : "Ver mi pedido"}</a>
    </div>
  );
}
