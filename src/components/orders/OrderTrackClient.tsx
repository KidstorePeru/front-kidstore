"use client";
// Página "Mi pedido": estado del pedido en vivo (se actualiza sola mientras está abierta).
// Flujo con comprobante: Comprobante recibido → Pago confirmado → Entregado (o Rechazado con motivo),
// con el chat del pedido para coordinar la entrega con el equipo.
import { useCallback, useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { AlertCircle, Check, CheckCircle2, Clock, KeyRound, MessageCircle, PackageCheck, ShieldCheck, XCircle } from "lucide-react";
import Navbar from "@/components/layout/Navbar";
import Footer from "@/components/layout/Footer";
import { usePreferences } from "@/context/PreferencesContext";
import { api } from "@/lib/api";
import { whatsappLink } from "@/config/site";
import type { ChatOrderState } from "@/lib/orderChat";
import OrderChat from "./OrderChat";

interface TrackedOrder {
  orderId: number;
  total: number;
  currency: string;
  paymentMethod: string;
  status: string;
  statusNote: string | null;
  hasProof: boolean;
  name: string;
  platform: string | null;
  createdAt: string;
  updatedAt: string;
  items: { id: string; name: string; price: number; quantity: number; image: string }[];
}

const POLL_MS = 15_000;

export default function OrderTrackClient() {
  const params = useSearchParams();
  const token = params.get("c") ?? "";
  // Se lee una sola vez: al limpiar la URL (replaceState) Next actualiza los params y el aviso
  // desaparecería al instante.
  const [isNew] = useState(() => params.get("nuevo") === "1");
  const { lang } = usePreferences();
  const EN = lang === "EN";

  const [order, setOrder] = useState<TrackedOrder | null>(null);
  const [state, setState] = useState<"loading" | "ok" | "notfound" | "error">(token ? "loading" : "notfound");

  const load = useCallback(async () => {
    if (!token) return;
    const { data, status } = await api<{ order: TrackedOrder }>(`/orders/track/${encodeURIComponent(token)}`);
    if (data?.order) { setOrder(data.order); setState("ok"); }
    else if (status === 404) setState("notfound");
    else setState((s) => (s === "ok" ? s : "error")); // sin conexión: se mantiene lo último que se vio
  }, [token]);

  useEffect(() => {
    // Primera carga y luego cada 15 s mientras la pestaña está a la vista.
    const first = setTimeout(load, 0);
    const timer = setInterval(() => { if (document.visibilityState === "visible") load(); }, POLL_MS);
    const onVisible = () => { if (document.visibilityState === "visible") load(); };
    document.addEventListener("visibilitychange", onVisible);
    return () => { clearTimeout(first); clearInterval(timer); document.removeEventListener("visibilitychange", onVisible); };
  }, [load]);

  // El chat trae el estado al instante (sin esperar a la siguiente consulta de 15 s).
  const onChatState = useCallback((st: ChatOrderState) => {
    setOrder((o) => (o && (o.status !== st.status || o.statusNote !== st.statusNote) ? { ...o, ...st } : o));
  }, []);
  const [accessSent, setAccessSent] = useState(false);

  // Quien llega recién de comprar ve "¡Listo!" una vez; la dirección queda limpia para guardarla.
  useEffect(() => {
    if (isNew) window.history.replaceState(null, "", `/mi-pedido?c=${encodeURIComponent(token)}`);
  }, [isNew, token]);

  return (
    <>
      <Navbar />
      <main className="px-4 py-8 md:py-12" style={{ background:"var(--bg)", minHeight:"75vh" }}>
        <div className="max-w-[640px] mx-auto space-y-4">
          {state === "loading" && <Skeleton />}
          {state === "notfound" && <NotFound EN={EN} />}
          {state === "error" && (
            <Box>
              <p className="text-sm" style={{ color:"var(--text-muted)" }}>
                {EN ? "We couldn't load your order. Check your connection; we'll try again automatically."
                    : "No pudimos cargar tu pedido. Revisa tu conexión; lo intentaremos de nuevo automáticamente."}
              </p>
            </Box>
          )}
          {state === "ok" && order && (
            <OrderView order={order} isNew={isNew} EN={EN} accessSent={accessSent}
              chat={order.hasProof ? <OrderChat token={token} EN={EN} onState={onChatState} onAccessSent={setAccessSent} /> : null} />
          )}
        </div>
      </main>
      <Footer />
    </>
  );
}

function Box({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return (
    <section className={`rounded-2xl p-5 sm:p-6 ${className}`} style={{ background:"var(--card)", border:"1px solid var(--border)" }}>
      {children}
    </section>
  );
}

function Skeleton() {
  return (
    <Box>
      <div className="animate-pulse space-y-3">
        <div className="h-5 w-40 rounded" style={{ background:"var(--border)" }} />
        <div className="h-4 w-64 rounded" style={{ background:"var(--border)" }} />
        <div className="h-24 rounded-xl" style={{ background:"var(--border)" }} />
      </div>
    </Box>
  );
}

function NotFound({ EN }: { EN: boolean }) {
  return (
    <Box className="text-center">
      <AlertCircle size={32} className="mx-auto mb-3" style={{ color:"var(--text-subtle)" }} />
      <h1 className="text-lg font-bold" style={{ color:"var(--text)" }}>{EN ? "Order not found" : "No encontramos este pedido"}</h1>
      <p className="text-sm mt-1 mb-5" style={{ color:"var(--text-muted)" }}>
        {EN ? "Open the link we sent to your email, or message us with your order number."
            : "Abre el enlace que te enviamos a tu correo, o escríbenos con tu número de pedido."}
      </p>
      <a href={whatsappLink(EN ? "Hi! I can't find my KidStore order." : "Hola! No encuentro mi pedido de KidStore.")}
        target="_blank" rel="noopener noreferrer"
        className="inline-flex items-center gap-2 px-5 py-3 rounded-xl text-sm font-bold text-white" style={{ background:"#16A34A" }}>
        <MessageCircle size={16} /> WhatsApp
      </a>
    </Box>
  );
}

const money = (n: number, currency: string) => `${currency === "USD" ? "$" : "S/"} ${n.toFixed(2)}`;

function OrderView({ order, isNew, EN, chat, accessSent }: {
  order: TrackedOrder; isNew: boolean; EN: boolean; chat: React.ReactNode; accessSent: boolean;
}) {
  const s = order.status;
  const rejected = s === "rejected";
  const cancelled = s === "cancelled";
  // Paso actual de la línea de tiempo. Con chat: comprobante → pago verificado → acceso → entregado
  // (lo que hay que hacer en cada paso lo dice el chat). Sin chat: comprobante → pago → entregado.
  const step = chat
    ? (s === "delivered" ? 4 : s === "processing" ? (accessSent ? 3 : 2) : 1)
    : (s === "delivered" ? 2 : s === "processing" ? 1 : 0);
  const date = new Date(order.createdAt).toLocaleString(EN ? "en-US" : "es-PE", { dateStyle: "medium", timeStyle: "short" });

  const waText = EN
    ? `Hi! About my KidStore order #${order.orderId}.`
    : `Hola! Sobre mi pedido #${order.orderId} de KidStore.`;
  const waDelivery = EN
    ? `Hi! My order #${order.orderId} has the payment confirmed. I'm ready for the delivery.`
    : `Hola! Mi pedido #${order.orderId} ya tiene el pago confirmado. Estoy listo para la entrega.`;

  const steps = chat
    ? (EN ? ["Payment proof", "Verification", "Account access", "Delivery"]
          : ["Comprobante", "Verificación", "Acceso a tu cuenta", "Entrega"])
    : (EN ? ["Payment proof received", "Payment confirmed", "Delivered"]
          : ["Comprobante recibido", "Pago confirmado", "Entregado"]);
  const stepIcons = chat ? [Clock, ShieldCheck, KeyRound, PackageCheck] : [Clock, ShieldCheck, PackageCheck];

  return (
    <>
      {isNew && (
        <div className="rounded-2xl p-4 flex items-start gap-3"
          style={{ background:"rgba(5,150,105,0.10)", border:"1px solid rgba(5,150,105,0.35)" }}>
          <CheckCircle2 size={22} className="flex-shrink-0" style={{ color:"#059669" }} />
          <div>
            <p className="text-sm font-bold" style={{ color:"var(--text)" }}>
              {EN ? "Done! We received your order and your payment proof." : "¡Listo! Recibimos tu pedido y tu comprobante."}
            </p>
            <p className="text-xs mt-0.5" style={{ color:"var(--text-muted)" }}>
              {EN ? "We also sent this page's link to your email. You can close it; we'll keep you posted."
                  : "También te enviamos el enlace de esta página a tu correo. Puedes cerrarla; te mantendremos al tanto."}
            </p>
          </div>
        </div>
      )}

      <Box>
        <div className="flex items-start justify-between gap-3 mb-5">
          <div>
            <p className="text-xs" style={{ color:"var(--text-subtle)" }}>{EN ? "Order" : "Pedido"}</p>
            <h1 className="text-2xl font-extrabold leading-tight" style={{ color:"var(--text)" }}>#{order.orderId}</h1>
            <p className="text-xs mt-0.5" style={{ color:"var(--text-subtle)" }}>{date}</p>
          </div>
          <StatusBadge status={s} EN={EN} />
        </div>

        {rejected || cancelled ? (
          <div className="rounded-xl p-4" style={{ background:"rgba(220,38,38,0.07)", border:"1px solid rgba(220,38,38,0.3)" }}>
            <p className="text-sm font-bold flex items-center gap-2" style={{ color:"#B91C1C" }}>
              <XCircle size={18} />
              {rejected ? (EN ? "We couldn't confirm your payment" : "No pudimos confirmar tu pago")
                        : (EN ? "This order was cancelled" : "Este pedido fue cancelado")}
            </p>
            {order.statusNote && (
              <p className="text-sm mt-2" style={{ color:"var(--text)" }}>
                <strong>{EN ? "Reason:" : "Motivo:"}</strong> {order.statusNote}
              </p>
            )}
            {!chat && (
              <p className="text-xs mt-2" style={{ color:"var(--text-muted)" }}>
                {EN ? "If you think this is a mistake, message us on WhatsApp and we'll look into it."
                    : "Si crees que es un error, escríbenos por WhatsApp y lo revisamos."}
              </p>
            )}
          </div>
        ) : s === "pending" ? (
          <p className="text-sm rounded-xl p-4" style={{ background:"var(--bg)", color:"var(--text-muted)" }}>
            {EN ? "Waiting for your payment proof. Send it to us on WhatsApp with your order number."
                : "Esperando tu comprobante de pago. Envíanoslo por WhatsApp con tu número de pedido."}
          </p>
        ) : (
          <>
            <ol className={`grid ${chat ? "grid-cols-4" : "grid-cols-3 mb-5"} gap-2`} aria-label={EN ? "Order progress" : "Avance del pedido"}>
              {steps.map((label, i) => {
                const done = i < step || s === "delivered";
                const current = i === step && s !== "delivered";
                const Icon = stepIcons[i];
                return (
                  <li key={label} className="flex flex-col items-center text-center gap-1.5">
                    <span className="w-9 h-9 rounded-full flex items-center justify-center"
                      style={done ? { background:"#059669", color:"#fff" }
                        : current ? { background:"var(--primary)", color:"var(--on-primary)", boxShadow:"0 0 0 4px color-mix(in srgb, var(--primary) 25%, transparent)" }
                        : { background:"var(--bg)", color:"var(--text-subtle)", border:"1px solid var(--border)" }}>
                      {done ? <Check size={18} strokeWidth={3} /> : <Icon size={17} />}
                    </span>
                    <span className="text-[11px] sm:text-xs font-semibold leading-tight"
                      style={{ color: done || current ? "var(--text)" : "var(--text-subtle)" }}>{label}</span>
                  </li>
                );
              })}
            </ol>

            {!chat && <div className="rounded-xl p-4" style={{ background:"var(--bg)", border:"1px solid var(--border)" }}>
              {s === "payment_review" && (
                <p className="text-sm leading-relaxed" style={{ color:"var(--text)" }}>
                  {EN ? "We're checking your payment proof. It usually takes a few minutes during business hours. We'll let you know here and by email."
                      : "Estamos revisando tu comprobante. Suele tomar unos minutos en horario de atención. Te avisaremos aquí y por correo."}
                </p>
              )}
              {s === "processing" && (
                <>
                  <p className="text-sm font-bold" style={{ color:"var(--text)" }}>{EN ? "Payment confirmed!" : "¡Pago confirmado!"}</p>
                    <>
                      <p className="text-sm mt-1 leading-relaxed" style={{ color:"var(--text-muted)" }}>
                        {EN ? "We'll message you on WhatsApp to access your account. Keep your phone at hand: you may receive a verification code we'll ask you for."
                            : "Te escribimos por WhatsApp para entrar a tu cuenta. Ten tu celular a mano: puede llegarte un código de verificación que te pediremos."}
                      </p>
                      <a href={whatsappLink(waDelivery)} target="_blank" rel="noopener noreferrer"
                        className="mt-3 w-full inline-flex items-center justify-center gap-2 py-3 rounded-xl text-sm font-bold text-white"
                        style={{ background:"#16A34A" }}>
                        <MessageCircle size={16} /> {EN ? "Coordinate delivery on WhatsApp" : "Coordinar la entrega por WhatsApp"}
                      </a>
                    </>
                </>
              )}
              {s === "delivered" && (
                <p className="text-sm leading-relaxed" style={{ color:"var(--text)" }}>
                  {EN ? "All set! Your order was delivered. Thanks for shopping at KidStore."
                      : "¡Todo listo! Tu pedido fue entregado. Gracias por comprar en KidStore."}
                </p>
              )}
            </div>}
          </>
        )}
      </Box>

      {chat}

      <Box>
        <h2 className="text-sm font-bold mb-3" style={{ color:"var(--text)" }}>{EN ? "Your order" : "Tu pedido"}</h2>
        <ul className="space-y-3">
          {order.items.map((it, i) => (
            <li key={`${it.id}-${i}`} className="flex items-center gap-3">
              <div className="relative w-12 h-14 rounded-lg overflow-hidden flex-shrink-0" style={{ background:"var(--bg)" }}>
                {it.image && <Image src={it.image} alt="" fill sizes="48px" className="object-cover" />}
              </div>
              <p className="flex-1 min-w-0 text-sm font-semibold" style={{ color:"var(--text)" }}>
                {it.name}{it.quantity > 1 ? ` ×${it.quantity}` : ""}
              </p>
              <span className="text-sm font-bold" style={{ color:"var(--text)" }}>{money(it.price * it.quantity, "PEN")}</span>
            </li>
          ))}
        </ul>
        <div className="mt-4 pt-4 flex items-center justify-between" style={{ borderTop:"1px solid var(--border)" }}>
          <span className="text-sm" style={{ color:"var(--text-muted)" }}>
            Total · <span className="capitalize">{order.paymentMethod}</span>
          </span>
          <span className="text-xl font-extrabold" style={{ color:"var(--text)" }}>{money(order.total, order.currency)}</span>
        </div>
      </Box>

      {chat ? (
        <div className="space-y-3">
          <Link href="/games"
            className="w-full inline-flex items-center justify-center gap-2 py-3 rounded-xl text-sm font-bold"
            style={{ background:"var(--primary)", color:"var(--on-primary)" }}>
            {EN ? "Back to the store" : "Volver a la tienda"}
          </Link>
          <p className="text-xs text-center" style={{ color:"var(--text-subtle)" }}>
            {EN ? "Trouble with the chat? " : "¿Problemas con el chat? "}
            <a href={whatsappLink(waText)} target="_blank" rel="noopener noreferrer" className="font-semibold underline underline-offset-2" style={{ color:"var(--text-muted)" }}>
              {EN ? "Message us on WhatsApp" : "Escríbenos por WhatsApp"}
            </a>
          </p>
        </div>
      ) : (
      <div className="flex flex-col sm:flex-row gap-3">
        <a href={whatsappLink(waText)} target="_blank" rel="noopener noreferrer"
          className="flex-1 inline-flex items-center justify-center gap-2 py-3 rounded-xl text-sm font-bold"
          style={{ border:"1.5px solid var(--border)", color:"var(--text)" }}>
          <MessageCircle size={16} style={{ color:"#16A34A" }} /> {EN ? "Questions? Message us" : "¿Dudas? Escríbenos"}
        </a>
        <Link href="/games"
          className="flex-1 inline-flex items-center justify-center gap-2 py-3 rounded-xl text-sm font-bold"
          style={{ background:"var(--primary)", color:"var(--on-primary)" }}>
          {EN ? "Back to the store" : "Volver a la tienda"}
        </Link>
      </div>
      )}
    </>
  );
}

function StatusBadge({ status, EN }: { status: string; EN: boolean }) {
  const map: Record<string, { es: string; en: string; color: string; bg: string }> = {
    pending:        { es: "Esperando pago",     en: "Awaiting payment",  color: "#B45309", bg: "rgba(245,158,11,0.12)" },
    payment_review: { es: "Pago por verificar", en: "Verifying payment", color: "#6D28D9", bg: "rgba(124,58,237,0.12)" },
    processing:     { es: "Pago confirmado",    en: "Payment confirmed", color: "#1D4ED8", bg: "rgba(59,130,246,0.12)" },
    delivered:      { es: "Entregado",          en: "Delivered",         color: "#047857", bg: "rgba(16,185,129,0.12)" },
    rejected:       { es: "Rechazado",          en: "Rejected",          color: "#B91C1C", bg: "rgba(220,38,38,0.10)" },
    cancelled:      { es: "Cancelado",          en: "Cancelled",         color: "#B91C1C", bg: "rgba(220,38,38,0.10)" },
  };
  const m = map[status] ?? map.pending;
  return (
    <span className="px-3 py-1 rounded-full text-xs font-bold whitespace-nowrap" style={{ color: m.color, background: m.bg }}>
      {EN ? m.en : m.es}
    </span>
  );
}
