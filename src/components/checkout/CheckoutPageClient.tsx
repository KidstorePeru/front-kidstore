"use client";
// Página de compra: datos → pago → captura. Aquí van las reglas y el estado; lo que se ve está en CheckoutForm,
// OrderSummary, PaymentSheet y OrderSuccess. Lo escrito sobrevive a una recarga: lib/checkoutDraft.ts.
import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, ChevronRight, CircleAlert, Loader2 } from "lucide-react";
import Navbar from "@/components/layout/Navbar";
import Footer from "@/components/layout/Footer";
import { type CartItem, lineKey, useCart } from "@/context/CartContext";
import { useAuth } from "@/context/AuthContext";
import { usePreferences } from "@/context/PreferencesContext";
import { useVisibility } from "@/context/VisibilityContext";
import { useT } from "@/i18n";
import { hiddenInStore } from "@/lib/cartVisibility";
import { cartNeedsProof, prepareProof, trackPath, type PreparedProof } from "@/lib/paymentProof";
import { clearDraft, contactDraft, openPayment, orderIds, readDraft, readProof, saveDraft, saveProof, type Contact, type Paying } from "@/lib/checkoutDraft";
import type { RemovedLine } from "@/lib/cartRefresh";
import { SeasonSky } from "@/seasons/decor";
import { EmptyCart, RemovedNotice, useCartUndo, useUnavailable } from "./CartNotices";
import CheckoutForm, { contactErrors, errorSummary, fieldId, FORM_ID, LegalNote, type Field } from "./CheckoutForm";
import CheckoutSteps from "./CheckoutSteps";
import HoursNote from "./HoursNote";
import OrderSuccess from "./OrderSuccess";
import { DesktopSummary, MobileSummary, SslNote } from "./OrderSummary";
import PaymentSheet from "./PaymentSheet";
import { calcBreakdown, isPaymentId, methodsFor, money, payLabel, paysInUsd, type PaymentId } from "./payment";
import { proofErrorText, saveOrder } from "./saveOrder";

/** Tiempo en que se respeta el precio que vio al abrir la ventana de pago (el mismo margen que usa el panel). */
const PRICE_HOLD_MS = 30 * 60_000;

const paidFor = (p: Pick<Paying, "method" | "total">) => `${p.method}|${p.total.toFixed(2)}`;

/** Ventana de pago que quedó abierta antes de recargar: solo si el carrito sigue siendo el mismo. */
function resumable(items: CartItem[], removed: RemovedLine[]): Paying | null {
  const p = openPayment();
  if (!p || !isPaymentId(p.method)) return null;
  const now = new Map(items.map((i) => [lineKey(i), i]));
  let samePrice = true;
  for (const i of p.items) {
    const live = now.get(lineKey(i));
    if (live ? live.quantity !== i.quantity : !removed.some((r) => r.slug === i.slug)) return null;
    if (live && live.price !== i.price) samePrice = false;
    now.delete(lineKey(i));
  }
  if (now.size || (!samePrice && Date.now() - p.at > PRICE_HOLD_MS)) return null;
  return p;
}

export default function CheckoutPageClient() {
  const { ready } = useCart();
  return (
    <>
      <Navbar />
      <main className="group/compra min-h-[80vh] bg-page">{ready ? <Checkout /> : <Skeleton />}</main>
      <Footer />
    </>
  );
}

function Checkout() {
  const { rates, ratesReady, currency, lang } = usePreferences();
  const { items, totalPrice, clearCart, holdCart, removed } = useCart();
  const { user } = useAuth();
  const { overrides } = useVisibility();
  const t = useT();
  const EN = lang === "EN";
  const router = useRouter();
  const unavailable = useUnavailable();
  const { remove, bar: undoBar } = useCartUndo();

  // ── Datos de contacto ──
  // Mientras el cliente no toque un campo (null), se muestra el dato de su cuenta: nombre completo (fullName), NO el
  // username. Así también se rellena si inicia sesión después de abrir esta página.
  const [typed, setTyped] = useState(contactDraft);
  const contact: Contact = {
    name:  typed.name  ?? user?.fullName ?? "",
    email: typed.email ?? user?.email    ?? "",
    phone: typed.phone ?? user?.phone    ?? "",
  };
  const [bad, setBad] = useState<Field[]>([]);
  // Aviso junto al botón de pagar: vale mientras no cambie el carrito (si quita el producto que lo causó, se va).
  const [warning, setWarning] = useState<{ text: string; items: CartItem[] } | null>(null);
  const notice = warning?.items === items ? warning.text : "";
  const onContact = (f: Field, value: string) => {
    const next = { ...typed, [f]: value };
    setTyped(next);
    saveDraft({ contact: next });
    setBad((p) => p.filter((x) => x !== f));
    setWarning(null);
  };

  // ── Método y total ──
  const [picked, setPicked] = useState<PaymentId | null>(() => { const m = readDraft().method; return isPaymentId(m) ? m : null; });
  const options = methodsFor(currency);
  const method = picked && options.includes(picked) ? picked : options[0];
  const onMethod = (m: PaymentId) => { setPicked(m); saveDraft({ method: m }); };
  const total = Math.round(calcBreakdown(totalPrice, method, rates).total * 100) / 100;
  const label = payLabel(method, money(total, paysInUsd(method)), EN);

  // ── Ventana de pago ──
  const [resume, setResume] = useState(() => resumable(items, removed));
  const [paying, setPaying] = useState<Paying | null>(null);
  // La captura vale para un método y un monto: si cambian, ya no sirve.
  const [shot, setShot] = useState<{ paidFor: string; proof: PreparedProof } | null>(() => {
    const proof = resume && readProof(paidFor(resume));
    return proof ? { paidFor: paidFor(resume), proof } : null;
  });
  const proof = paying && shot?.paidFor === paidFor(paying) ? shot.proof : null;
  const [preparing, setPreparing] = useState(false);
  const [proofError, setProofError] = useState("");
  const [saveError, setSaveError] = useState("");
  const [sending, setSending] = useState(false);
  const sendingRef = useRef(false);
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [done, setDone] = useState<{ order: Paying; token?: string } | null>(null);

  // forceProof: el servidor pidió la captura aunque esta pantalla aún no lo sabía (interruptor del panel encendido hace un momento).
  const [forceProof, setForceProof] = useState(false);
  const proofRequired = forceProof || cartNeedsProof((paying?.items ?? items).map((i) => i.slug), overrides);

  // Mientras paga, el carrito queda como estaba al abrir la ventana; al cerrarla o salir de la página, se suelta.
  useEffect(() => { holdCart(paying ? paying.items : null); }, [paying, holdCart]);
  useEffect(() => () => holdCart(null), [holdCart]);

  // Volvió de pagar y el celular había descargado la página: se reabre la ventana donde estaba.
  const wentBack = useRef(false);
  useEffect(() => {
    if (!resume) return;
    const open = () => { setPaying(resume); setResume(null); };
    // La ventana de antes dejó su paso en el historial: primero se deshace, para que «atrás» no tenga pasos repetidos.
    const leftover = !!window.history.state?.ksDialog || wentBack.current;
    const timer = window.setTimeout(open, leftover ? 400 : 0);
    if (leftover) window.addEventListener("popstate", open, { once: true });
    if (leftover && !wentBack.current) { wentBack.current = true; window.history.back(); }
    return () => { window.clearTimeout(timer); window.removeEventListener("popstate", open); };
  }, [resume]);

  /** Algo oculto desde el panel (p. ej. sin stock) o un regalo que ya salió de la tienda de Fortnite no se puede comprar. */
  const blockedText = useCallback((list: CartItem[]): string => {
    const hidden = list.find((i) => hiddenInStore(i, overrides));
    if (hidden) return EN
      ? `"${hidden.name}" is not available right now. Remove it from your cart to continue.`
      : `«${hidden.name}» no está disponible por ahora. Quítalo del carrito para continuar.`;
    const gone = list.find((i) => i.expiresAt && Date.now() >= i.expiresAt);
    if (gone) return EN
      ? `"${gone.name}" already left the Fortnite shop. Remove it from your cart to continue.`
      : `«${gone.name}» ya salió de la tienda de Fortnite. Quítalo del carrito para continuar.`;
    return "";
  }, [overrides, EN]);

  function openPay() {
    const clean: Contact = { name: contact.name.trim(), email: contact.email.trim(), phone: contact.phone.trim() };
    const errors = contactErrors(clean);
    setBad(errors);
    if (errors.length) {
      setWarning({ text: errorSummary(errors, EN), items });
      const first = document.getElementById(fieldId(errors[0]));
      first?.focus({ preventScroll: true });
      first?.scrollIntoView({ block: "center", behavior: "smooth" });
      return;
    }
    // Se comprueba ANTES de pagar: después ya habría puesto el dinero.
    const blocked = blockedText(items);
    setWarning({ text: blocked, items });
    if (blocked) return;

    // El número no cambia al cerrar y abrir la ventana: si un envío anterior sí llegó, no se crea otro pedido.
    const sig = [method, total.toFixed(2), clean.email.toLowerCase(), ...items.map((i) => `${lineKey(i)}x${i.quantity}@${i.price}`).sort()].join("~");
    const { number, key } = orderIds(sig);
    const next: Paying = { method, contact: clean, items, total, number, key, at: Date.now() };
    saveDraft({ paying: next });
    setProofError(shot && shot.paidFor !== paidFor(next)
      ? (EN ? "The amount or method changed: upload the screenshot of this payment." : "Cambió el monto o el método: sube la captura de este pago.") : "");
    setSaveError("");
    setPaying(next);
  }

  function closePay() {
    if (sendingRef.current || sentTo) return;
    setPaying(null);
    saveDraft({ paying: null });
  }

  async function pickProof(file: File) {
    if (!paying) return;
    setPreparing(true);
    setProofError("");
    setSaveError("");
    try {
      const ready = await prepareProof(file);
      setShot({ paidFor: paidFor(paying), proof: ready });
      saveProof(paidFor(paying), ready);
    } catch (e) {
      const tooBig = e instanceof Error && e.message === "too-big";
      setProofError(EN
        ? (tooBig ? "The image is too large (max 15 MB)." : "That file isn't an image we can read. Upload a screenshot (JPG or PNG).")
        : (tooBig ? "La imagen es demasiado grande (máximo 15 MB)." : "No pudimos leer ese archivo. Sube una captura (JPG o PNG)."));
    } finally {
      setPreparing(false);
    }
  }

  async function send() {
    // Candado anti-doble-envío: un doble clic / doble evento no debe generar
    // dos pedidos (el ref bloquea aunque el re-render aún no haya aplicado).
    if (sendingRef.current || !paying) return;
    if (!items.length) { // lo vació otra pestaña: seguramente ya envió este pedido desde ahí
      setSaveError(EN ? "Your cart is empty now. Check your email: you may have already sent this order from another tab."
                      : "Tu carrito quedó vacío. Revisa tu correo: quizá ya enviaste este pedido desde otra pestaña.");
      return;
    }
    const blocked = blockedText(paying.items);
    if (blocked) { setSaveError(blocked); return; }

    sendingRef.current = true;
    setSending(true);
    setSaveError("");
    setProofError("");
    try {
      const usedProof = proofRequired ? proof : null;
      const saved = await saveOrder(paying, usedProof, lang);
      if (!saved.ok) {
        if (saved.proofMissing) {
          setForceProof(true);
          setSaveError(proofErrorText(saved.error ?? "", EN));
          return;
        }
        // El total ya no cuadra: al recargar se vuelve a calcular, así que no se guarda el de antes.
        if (saved.code === "TOTAL_MISMATCH") saveDraft({ paying: null, ids: undefined });
        // Error que explica el servidor (4xx): se muestra tal cual; sin respuesta, el de conexión.
        setSaveError(saved.error || (EN
          ? "We couldn't confirm that your order got through. Check your connection and press the button again: it won't be duplicated."
          : "No pudimos confirmar que tu pedido llegó. Revisa tu conexión y pulsa el botón otra vez: no se duplicará."));
        return;
      }
      clearDraft();
      clearCart();
      // Pedido con comprobante: su página muestra el estado en vivo y el chat. La ventana sigue abierta mientras carga, y
      // la página nueva ocupa su paso del historial.
      if (usedProof && saved.token) {
        setSentTo(trackPath(saved.token));
        router.replace(`${trackPath(saved.token)}&nuevo=1`);
        return;
      }
      setPaying(null);
      setDone({ order: paying, token: saved.token });
    } finally {
      setSending(false);
      sendingRef.current = false;
    }
  }

  if (done) return <OrderSuccess order={done.order} token={done.token} />;

  const waitRates = paysInUsd(method) && !ratesReady;
  const payButton = (
    <button type="submit" form={FORM_ID} disabled={waitRates} className="btn btn-primary btn-lg w-full px-4">
      {waitRates && <Loader2 size={18} className="animate-spin" aria-hidden />}
      {label}
    </button>
  );
  const alert = notice && (
    <p role="alert" className="flex items-start gap-2 text-sm font-semibold leading-snug text-danger">
      <CircleAlert size={17} className="mt-px flex-shrink-0" aria-hidden /> {notice}
    </p>
  );

  return (
    <>
      <div className="mx-auto max-w-[1240px] px-4 pt-5 lg:px-8 lg:pt-8">
        <header className="season-band season-band--pad mb-5 flex flex-col gap-5 lg:mb-7 lg:flex-row lg:items-center lg:justify-between">
          <SeasonSky variant="band" />
          <div className="flex items-center gap-3">
            <Link href="/games" aria-label={EN ? "Back to the shop" : "Volver a la tienda"} className="btn btn-secondary btn-icon">
              <ArrowLeft size={18} aria-hidden />
            </Link>
            <div>
              <h1 className="text-xl font-bold text-ink lg:text-2xl">{t.checkout.title}</h1>
              <nav aria-label={EN ? "Breadcrumb" : "Ruta"} className="hidden items-center gap-1.5 text-[13px] text-subtle lg:flex">
                <Link href="/" className="hover:text-ink">{t.checkout.home}</Link>
                <ChevronRight size={12} aria-hidden />
                <Link href="/games" className="hover:text-ink">{t.checkout.shop}</Link>
                <ChevronRight size={12} aria-hidden />
                <span className="text-ink">{t.checkout.title}</span>
              </nav>
            </div>
          </div>
          {items.length > 0 && <CheckoutSteps now={1} proof={proofRequired} className="lg:mr-8 lg:w-[480px]" />}
        </header>

        <RemovedNotice className="mb-4" />

        {items.length === 0 ? (
          <section className="panel mx-auto mb-12 max-w-[760px] px-5 py-10 sm:px-10"><EmptyCart wide heading="h2" /></section>
        ) : (
          <>
            <HoursNote className="mb-4 lg:mb-6" />
            <MobileSummary method={method} unavailable={unavailable} onRemove={remove} className="mb-5 lg:hidden" />
            <div className="grid items-start gap-6 pb-8 lg:grid-cols-[minmax(0,1fr)_400px] lg:gap-7 lg:pb-14">
              <div>
                <CheckoutForm contact={contact} onContact={onContact} bad={bad} method={method} onMethod={onMethod} proofRequired={proofRequired} onSubmit={openPay} />
                <div className="mt-5 space-y-3 lg:hidden"><LegalNote className="text-center" /><SslNote /></div>
              </div>
              <div className="sticky top-[124px] hidden lg:block">
                <DesktopSummary method={method} unavailable={unavailable} onRemove={remove}>
                  {alert}
                  {payButton}
                </DesktopSummary>
                <div className="mt-4 space-y-2"><LegalNote className="text-center" /><SslNote /></div>
              </div>
            </div>
          </>
        )}
      </div>

      {/* Deshacer: flota sobre la barra de pagar. */}
      <div className="pointer-events-none sticky bottom-[92px] z-40 mx-auto max-w-[440px] px-4 lg:bottom-6 [&>*]:pointer-events-auto">{undoBar}</div>

      {/* Celular: total y botón siempre a la vista. Mientras escribe en un campo se aparta, para no tapar el teclado. */}
      {items.length > 0 && (
        <div className={`sticky bottom-0 z-30 border-t border-line bg-surface px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] lg:hidden ${notice ? "" : "group-has-[.field:focus]/compra:static"}`}>
          <div className="mx-auto max-w-[640px] space-y-2.5">{alert}{payButton}</div>
        </div>
      )}

      {/* Siempre montada: así, al cerrarla, el foco vuelve al botón de pagar. */}
      <PaymentSheet
        open={!!paying} onClose={closePay}
        method={(paying?.method ?? method) as PaymentId} total={paying?.total ?? total} orderNumber={paying?.number ?? ""}
        proofRequired={proofRequired} proof={proof} onPick={pickProof} preparing={preparing} proofError={proofError}
        sending={sending} sentTo={sentTo} error={saveError} onConfirm={send}
      />
    </>
  );
}

/** Mientras se lee el carrito guardado (así no parpadea «tu carrito está vacío»). */
function Skeleton() {
  return (
    <div className="mx-auto max-w-[1240px] animate-pulse px-4 pt-5 lg:px-8 lg:pt-8" aria-hidden>
      <div className="h-11 w-56 rounded-xl bg-sunken" />
      <div className="mt-8 grid gap-6 pb-14 lg:grid-cols-[minmax(0,1fr)_400px]">
        <div className="space-y-5"><div className="panel h-72" /><div className="panel h-56" /></div>
        <div className="panel hidden h-96 lg:block" />
      </div>
    </div>
  );
}
