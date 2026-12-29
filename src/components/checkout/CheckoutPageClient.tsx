"use client";
// Página de compra: datos → pago → captura. Aquí van las reglas y el estado; lo que se ve está en CheckoutForm,
// OrderSummary, PaymentSheet y OrderSuccess. Lo escrito sobrevive a una recarga: lib/checkoutDraft.ts.
import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, ChevronRight, CircleAlert, CircleCheckBig, Loader2 } from "lucide-react";
import Navbar from "@/components/layout/Navbar";
import Footer from "@/components/layout/Footer";
import { type CartItem, lineKey, useCart } from "@/context/CartContext";
import { useAuth } from "@/context/AuthContext";
import { usePreferences } from "@/context/PreferencesContext";
import { useVisibility } from "@/context/VisibilityContext";
import { useT } from "@/i18n";
import { hiddenInStore } from "@/lib/cartVisibility";
import { realNow, syncClock } from "@/lib/clock";
import { cartNeedsProof, prepareProof, proofProblem, trackPath, type PreparedProof, type ProofProblem } from "@/lib/paymentProof";
import { clearDraft, contactDraft, lastSent, openPayment, orderIds, readDraft, readProof, saveDraft, saveProof, type Contact, type Paying } from "@/lib/checkoutDraft";
import type { RemovedLine } from "@/lib/cartRefresh";
import { SeasonSky } from "@/seasons/decor";
import { EmptyCart, RemovedNotice, useCartUndo, useLineProblem } from "./CartNotices";
import CheckoutForm, { contactErrors, errorSummary, fieldId, FORM_ID, LegalNote, type Field } from "./CheckoutForm";
import CheckoutSteps from "./CheckoutSteps";
import { cleanEmail } from "./emailHint";
import GiftStatus, { GIFT_STATUS_ID, useGiftLines } from "./GiftStatus";
import HoursNote from "./HoursNote";
import OrderSuccess from "./OrderSuccess";
import { DesktopSummary, MobileSummary, SslNote } from "./OrderSummary";
import { missingData } from "./itemDetails";
import PaymentSheet from "./PaymentSheet";
import { isPaymentId, methodsFor, money, payLabel, paysInUsd, payTotal, type PaymentId } from "./payment";
import { saveOrder, saveProblem } from "./saveOrder";
import { hasTiktok, TIKTOK_TEXT, tiktokIssue } from "./tiktokCart";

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
  const lineProblem = useLineProblem();
  // Regalos de la tienda de Fortnite: ¿se los podemos enviar? Se mira antes de cobrar.
  const gifts = useGiftLines(items, EN);
  const problem = (i: CartItem) => lineProblem(i) || gifts.problem(i);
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
  const options = methodsFor(currency, hasTiktok(items));
  const method = picked && options.includes(picked) ? picked : options[0];
  const onMethod = (m: PaymentId) => { setPicked(m); saveDraft({ method: m }); };
  const total = payTotal(totalPrice, method, rates);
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
  // Precios de oferta y regalos dependen de la hora: aquí manda la de verdad, no la del celular.
  useEffect(() => { void syncClock(); }, []);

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

  /** Algo oculto desde el panel (p. ej. sin stock), un regalo que ya salió de la tienda de Fortnite o un producto sin el
   *  dato para entregarlo no se puede comprar. `paid`: lo lee quien ya abrió la ventana de pago y quizá puso el dinero. */
  const blockedText = useCallback((list: CartItem[], paid = false): string => {
    const todo = paid
      ? (EN ? " If you already paid, message us with your screenshot and we'll sort it out. If not, close this window and remove it."
            : " Si ya pagaste, escríbenos con tu captura y lo resolvemos. Si no, cierra esta ventana y quítalo del carrito.")
      : (EN ? " Remove it from your cart to continue." : " Quítalo del carrito para continuar.");
    const hidden = list.find((i) => hiddenInStore(i, overrides));
    if (hidden) return (EN ? `"${hidden.name}" is not available right now.` : `«${hidden.name}» no está disponible por ahora.`) + todo;
    const gone = list.find((i) => i.expiresAt && realNow() >= i.expiresAt);
    if (gone) return (EN ? `"${gone.name}" already left the Fortnite shop.` : `«${gone.name}» ya salió de la tienda de Fortnite.`) + todo;
    const issue = tiktokIssue(list);
    if (issue) return TIKTOK_TEXT[issue].full[EN ? 1 : 0];
    const half = list.find((i) => missingData(i, EN));
    if (half) return EN
      ? `"${half.name}" is missing ${missingData(half, EN)}. Remove it and add it again from its page.`
      : `A «${half.name}» le falta ${missingData(half, EN)}. Quítalo y agrégalo otra vez desde su página.`;
    return "";
  }, [overrides, EN]);

  // Al pulsar pagar puede faltar esa respuesta (o ser vieja): se espera y se sigue con lo que haya en pantalla en ese momento.
  const [checking, setChecking] = useState(false);
  const [goOn, setGoOn] = useState<{ seen: string[]; cart: string } | null>(null);
  // Con el usuario: si lo cambia mientras se comprueba, hay que volver a pulsar (y se comprueba el nuevo).
  const cartNow = items.map((i) => `${lineKey(i)}x${i.quantity}@${i.orderData?.user ?? ""}|${i.orderData?.platform ?? ""}`).join("~");
  const showGifts = () => { const el = document.getElementById(GIFT_STATUS_ID); el?.focus({ preventScroll: true }); el?.scrollIntoView({ block: "center", behavior: "smooth" }); };

  /** `shown`: avisos de los regalos que ya tenía a la vista al pulsar (undefined = acaba de pulsar). */
  function openPay(shown?: string[]) {
    if ((checking && !shown) || !items.length) return;
    const clean: Contact = { name: contact.name.trim(), email: cleanEmail(contact.email), phone: contact.phone.trim() };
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
    if (!shown && gifts.lines.some((l) => gifts.checks.of(l) !== null)) {
      setChecking(true);
      const seen = gifts.notices, cart = cartNow;
      void gifts.checks.ensure(16_000).finally(() => { setChecking(false); setGoOn({ seen, cart }); });
      return;
    }
    if (gifts.blocked) { showGifts(); return; } // el aviso sale de gifts.blocked: se va solo cuando lo arregla
    if (gifts.notices.some((n) => !shown?.includes(n))) { // apareció ahora: que lo lea antes de poner su dinero
      setWarning({ text: EN ? "Read how you'll get your gift first, then press the button again." : "Lee primero cómo recibirás tu regalo y vuelve a pulsar el botón.", items });
      showGifts();
      return;
    }

    // El número no cambia al cerrar y abrir la ventana: si un envío anterior sí llegó, no se crea otro pedido.
    const sig = [method, total.toFixed(2), clean.email.toLowerCase(), ...items.map((i) => `${lineKey(i)}x${i.quantity}@${i.price}`).sort()].join("~");
    const { number, key } = orderIds(sig);
    const next: Paying = { method, contact: clean, items, total, number, key, at: Date.now() };
    saveDraft({ paying: next });
    // Subió la captura, cerró la ventana y el celular descargó la página: si paga lo mismo, sigue ahí.
    const kept = shot ? null : readProof(paidFor(next));
    if (kept) setShot({ paidFor: paidFor(next), proof: kept });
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
      const ready = await prepareProof(file, { payment: true });
      setShot({ paidFor: paidFor(paying), proof: ready });
      saveProof(paidFor(paying), ready);
    } catch (e) {
      setProofError(proofText(proofProblem(e), EN));
    } finally {
      setPreparing(false);
    }
  }

  async function send() {
    // Candado anti-doble-envío: un doble clic / doble evento no debe generar
    // dos pedidos (el ref bloquea aunque el re-render aún no haya aplicado).
    if (sendingRef.current || !paying) return;
    const blocked = blockedText(paying.items, true);
    if (blocked) { setSaveError(blocked); return; }
    if (!items.length) { // lo vació otra pestaña: seguramente ya envió este pedido desde ahí
      setSaveError(EN ? "Your cart is empty now. Check your email: you may have already sent this order from another tab."
                      : "Tu carrito quedó vacío. Revisa tu correo: quizá ya enviaste este pedido desde otra pestaña.");
      return;
    }

    sendingRef.current = true;
    setSending(true);
    setSaveError("");
    setProofError("");
    try {
      const usedProof = proofRequired ? proof : null;
      const saved = await saveOrder(paying, usedProof, lang);
      if (!saved.ok) {
        const { text, badProof, needsProof } = saveProblem(saved, EN);
        if (needsProof) setForceProof(true);
        // La captura no sirve: fuera, para que el botón vuelva a pedirla (con ella puesta, reenviaría siempre la misma).
        if (badProof) { setShot(null); saveProof("", null); }
        // El total ya no cuadra: al recargar se vuelve a calcular, así que no se guarda el de antes.
        if (saved.code === "TOTAL_MISMATCH") saveDraft({ paying: null, ids: undefined });
        setSaveError(text);
        return;
      }
      clearDraft(saved.token && trackPath(saved.token));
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

  useEffect(() => {
    if (!goOn) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- ya se dibujó lo que contestó el servidor: ahora sí se decide
    setGoOn(null);
    if (goOn.cart === cartNow) openPay(goOn.seen); // si cambió el carrito mientras tanto, lo nuevo no se comprobó: que vuelva a pulsar
    // eslint-disable-next-line react-hooks/exhaustive-deps -- solo cuando termina la comprobación
  }, [goOn]);

  if (done) return <OrderSuccess order={done.order} token={done.token} />;

  // Se dice en cuanto pasa (un regalo que vence con la página abierta), sin esperar a que toque pagar.
  const blockedNow = (list: CartItem[], paid: boolean) => (list.some((i) => lineProblem(i)) ? blockedText(list, paid) : "");
  const alertText = notice || blockedNow(items, false) || gifts.blocked;
  // Volvió a la ventana de pago (la abre sola al recargar) y, mientras tanto, su regalo dejó de llegar a tiempo. Puede que ya haya
  // pagado: se le avisa, pero no se le impide enviar su captura.
  const lateGift = !gifts.blocked || proofError ? "" : EN ? "One of your gifts can't be sent as it is. If you haven't paid yet, close this window and read the notice. If you already paid, upload your screenshot and we'll sort it out in the chat."
    : "Uno de tus regalos no se puede enviar así. Si todavía no pagaste, cierra esta ventana y mira el aviso. Si ya pagaste, envía tu captura y lo resolvemos por el chat.";

  const waitRates = paysInUsd(method) && !ratesReady;
  const payButton = (
    <button type="submit" form={FORM_ID} disabled={waitRates || checking} className="btn btn-primary btn-lg w-full px-4">
      {checking ? <><Loader2 size={18} className="animate-spin" aria-hidden /> {EN ? "Checking your gift…" : "Comprobando tu regalo…"}</> : waitRates ? <><Loader2 size={18} className="animate-spin" aria-hidden /> {EN ? "Checking the exchange rate…" : "Consultando el tipo de cambio…"}</> : label}
    </button>
  );
  const alert = alertText && (
    <p role="alert" className="flex items-start gap-2 text-sm font-semibold leading-snug text-danger">
      <CircleAlert size={17} className="mt-px flex-shrink-0" aria-hidden /> {alertText}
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
                <Link href="/" className="py-1 hover:text-ink">{t.checkout.home}</Link>
                <ChevronRight size={12} aria-hidden />
                <Link href="/games" className="py-1 hover:text-ink">{t.checkout.shop}</Link>
                <ChevronRight size={12} aria-hidden />
                <span className="text-ink">{t.checkout.title}</span>
              </nav>
            </div>
          </div>
          {items.length > 0 && <CheckoutSteps now={1} proof={proofRequired} className="lg:mr-8 lg:w-[480px]" />}
        </header>

        <RemovedNotice className="mb-4" />

        {items.length === 0 ? (
          <div className="mx-auto mb-12 max-w-[760px] space-y-4">
            <SentNote EN={EN} />
            <section className="panel px-5 py-10 sm:px-10"><EmptyCart wide heading="h2" /></section>
          </div>
        ) : (
          <>
            <HoursNote className="mb-4 lg:mb-6" />
            <MobileSummary method={method} problem={problem} onRemove={remove} className="mb-5 lg:hidden" />
            <div className="grid items-start gap-6 pb-8 lg:grid-cols-[minmax(0,1fr)_400px] lg:gap-7 lg:pb-14">
              <div>
                <GiftStatus gifts={gifts} EN={EN} onRemove={remove} className="mb-5" />
                <CheckoutForm contact={contact} onContact={onContact} bad={bad} method={method} onMethod={onMethod} proofRequired={proofRequired} onSubmit={() => openPay()} />
                <div className="mt-5 space-y-3 lg:hidden"><LegalNote className="text-center" /><SslNote /></div>
              </div>
              <div className="sticky top-[124px] hidden lg:block">
                <DesktopSummary method={method} problem={problem} onRemove={remove}>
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
        <div className={`sticky bottom-0 z-30 border-t border-line bg-surface px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] lg:hidden ${alertText ? "" : "group-has-[.field:focus]/compra:static"}`}>
          <div className="mx-auto max-w-[640px] space-y-2.5">{alert}{payButton}</div>
        </div>
      )}

      {/* Siempre montada: así, al cerrarla, el foco vuelve al botón de pagar. */}
      <PaymentSheet
        open={!!paying} onClose={closePay}
        method={(paying?.method ?? method) as PaymentId} total={paying?.total ?? total} orderNumber={paying?.number ?? ""}
        proofRequired={proofRequired} proof={proof} onPick={pickProof} preparing={preparing} proofError={proofError}
        sending={sending} sentTo={sentTo} error={saveError || (paying && !sending && !sentTo ? blockedNow(paying.items, true) || lateGift : "")} onConfirm={send}
      />
    </>
  );
}

/** Volvió atrás desde su pedido: el carrito vacío no significa que se haya perdido. */
function SentNote({ EN }: { EN: boolean }) {
  const [path] = useState(lastSent);
  if (!path) return null;
  return (
    <section className="flex flex-col gap-3 rounded-2xl bg-ok-soft p-4 sm:flex-row sm:items-center sm:px-5">
      <CircleCheckBig size={22} className="hidden flex-shrink-0 text-ok sm:block" aria-hidden />
      <p className="min-w-0 flex-1 text-[15px] leading-relaxed text-ink">
        <b>{EN ? "We already have your order." : "Tu pedido ya está con nosotros."}</b>{" "}
        {EN ? "You can follow it on its page." : "Puedes seguirlo en su página."}
      </p>
      <Link href={path} className="btn btn-primary px-5">{EN ? "See my order" : "Ver mi pedido"}</Link>
    </section>
  );
}

/** Por qué no sirvió el archivo que eligió y qué hacer (los bancos suelen dar el comprobante en PDF). */
function proofText(why: ProofProblem, EN: boolean): string {
  if (why === "pdf") return EN ? "That file is a PDF. Open it, take a screenshot of it and upload that image." : "Ese archivo es un PDF. Ábrelo, hazle una captura de pantalla y sube esa imagen.";
  if (why === "heic") return EN ? "This browser can't open that kind of photo (HEIC). Take a screenshot of it and upload that image." : "Aquí no se puede abrir ese tipo de foto (HEIC). Hazle una captura de pantalla y sube esa imagen.";
  if (why === "too-big") return EN ? "The image is too heavy. Take a screenshot of it and upload that one." : "La imagen pesa demasiado. Hazle una captura de pantalla y sube esa.";
  if (why === "too-small") return EN ? "That image is too small to read. Upload the full screenshot of your payment." : "Esa imagen es muy pequeña y no se podrá leer. Sube la captura completa de tu pago.";
  if (why === "blank") return EN ? "Your screenshot came out blank or cut off and can't be read. Take a new one of your payment, wait a few seconds and upload it." : "Tu captura salió en blanco o cortada y no se lee. Haz otra captura de tu pago, espera unos segundos y súbela.";
  return EN ? "We couldn't open that file. Upload a screenshot of your payment (JPG or PNG)." : "No pudimos abrir ese archivo. Sube una captura de pantalla de tu pago (JPG o PNG).";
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
