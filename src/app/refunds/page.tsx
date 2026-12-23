"use client";

import Link from "next/link";
import Navbar from "@/components/layout/Navbar";
import Footer from "@/components/layout/Footer";
import { usePreferences } from "@/context/PreferencesContext";
import {
  RefreshCw, Ban, CreditCard, Coins, CheckCircle,
  XCircle, Bell, MessageCircle, AlertTriangle, ArrowRight, ClipboardCheck,
} from "lucide-react";
import { SeasonSky } from "@/seasons/decor";

export default function RefundsPage() {
  const { lang } = usePreferences();
  const isEN = lang === "EN";

  return (
    <>
      <Navbar/>
      <main style={{ background: "var(--bg)", minHeight: "100vh" }}>

        {/* ═══ Hero ═══ */}
        <div className="relative overflow-hidden season-band"
          style={{ background: "var(--brand-panel)" }}>
          <SeasonSky variant="band" />
          <div className="absolute inset-0 pointer-events-none"
            style={{ backgroundImage: "radial-gradient(rgba(255,255,255,0.06) 1px,transparent 1px)", backgroundSize: "28px 28px" }}/>
          <div className="absolute -left-32 top-0 w-80 h-80 rounded-full pointer-events-none"
            style={{ background: "radial-gradient(circle,rgba(170,145,255,0.25),transparent 70%)" }}/>
          <div className="absolute -right-20 -bottom-20 w-60 h-60 rounded-full pointer-events-none"
            style={{ background: "radial-gradient(circle,rgba(206,116,58,0.15),transparent 70%)" }}/>

          <div className="max-w-[860px] mx-auto px-4 lg:px-8 py-16 md:py-20 text-center relative z-10">
            <div className="w-16 h-16 rounded-2xl flex items-center justify-center mx-auto mb-6"
              style={{ background: "rgba(255,255,255,0.1)", border: "1px solid rgba(255,255,255,0.15)", backdropFilter: "blur(8px)" }}>
              <RefreshCw size={30} className="text-white"/>
            </div>
            <h1 className="text-3xl md:text-4xl font-bold text-white mb-3 season-title">
              {isEN ? "Refund Policy" : "Pol\u00edtica de Reembolsos"}
            </h1>
            <p className="text-sm text-white/50">
              {isEN ? "Last updated: December 23, 2026" : "\u00daltima actualizaci\u00f3n: 23 de diciembre de 2026"}
            </p>
          </div>
        </div>

        {/* ═══ Content ═══ */}
        <div className="max-w-[860px] mx-auto px-4 lg:px-8 py-10">

          {/* Important notice */}
          <div className="flex items-start gap-3 rounded-xl p-4 mb-8"
            style={{ background: "rgba(239,68,68,0.06)", border: "1px solid rgba(239,68,68,0.15)" }}>
            <AlertTriangle size={16} className="flex-shrink-0 mt-0.5" style={{ color: "#EF4444" }}/>
            <p className="text-xs leading-relaxed" style={{ color: "var(--text-muted)" }}>
              {isEN
                ? <><strong>Important:</strong> By purchasing on KidStore, you accept this policy.</>
                : <><strong>Importante:</strong> Al comprar en KidStore, aceptas esta pol&iacute;tica.</>}
            </p>
          </div>

          <div className="space-y-5">

            {/* 1. All purchases are final */}
            <Section icon={<Ban size={18}/>} title={isEN ? "1. All purchases are final" : "1. Todas las compras son finales"}>
              <P>
                {isEN
                  ? <>Due to the <strong>digital nature</strong> of the products, all purchases are <strong>final once delivered</strong>. If the problem is ours (we didn&rsquo;t deliver, delivered a different product or charged you twice), we fix it with a <strong>retry or an exchange</strong>; if that isn&rsquo;t possible or no longer works for you, <strong>we refund your money</strong>.</>
                  : <>Debido a la <strong>naturaleza digital</strong> de los productos, todas las compras son <strong>finales una vez entregadas</strong>. Si el problema es nuestro (no entregamos, entregamos otro producto o te cobramos dos veces), lo resolvemos con un <strong>reintento o un cambio</strong>; si no es posible o ya no te sirve, <strong>te devolvemos tu dinero</strong>.</>}
              </P>
            </Section>

            {/* 2. PayPal and Binance */}
            <Section icon={<CreditCard size={18}/>} title={isEN ? "2. PayPal & Binance payments" : "2. Pagos por PayPal y Binance"}>
              <P>
                {isEN
                  ? <>If you paid through <strong>PayPal</strong> or <strong>Binance Pay</strong>, you can open a dispute or claim directly with the corresponding platform according to their own deadlines and conditions. KidStore will cooperate by providing the necessary information to resolve the case.</>
                  : <>Si realizaste el pago a trav&eacute;s de <strong>PayPal</strong> o <strong>Binance Pay</strong>, puedes abrir una disputa o reclamo directamente con la plataforma correspondiente seg&uacute;n sus propios plazos y condiciones. KidStore colaborar&aacute; proporcionando la informaci&oacute;n necesaria para resolver el caso.</>}
              </P>
              <div className="flex gap-3 mt-4">
                {["PayPal", "Binance Pay"].map(g => (
                  <span key={g} className="px-4 py-2 rounded-xl text-xs font-bold"
                    style={{ background: "var(--surface)", border: "1px solid var(--border)", color: "var(--text)" }}>
                    {g}
                  </span>
                ))}
              </div>
            </Section>

            {/* 3. Other methods */}
            <Section icon={<CreditCard size={18}/>} title={isEN ? "3. Other payment methods" : "3. Otros m\u00e9todos de pago"}>
              <P>
                {isEN
                  ? <>Payments via <strong>Yape, Plin, BCP, Interbank</strong> and <strong>BBVA</strong> are <strong>non-refundable</strong> once the product has been delivered, unless the mistake is ours. If the payment has not yet been approved by our team, you can request cancellation.</>
                  : <>Los pagos por <strong>Yape, Plin, BCP, Interbank</strong> y <strong>BBVA</strong> <strong>no son reembolsables</strong> una vez que el producto ha sido entregado, salvo que el error sea nuestro. Si el pago a&uacute;n no ha sido aprobado por nuestro equipo, puedes solicitar la cancelaci&oacute;n.</>}
              </P>
              <div className="flex gap-2 mt-4 flex-wrap">
                {["Yape", "Plin", "BCP", "Interbank", "BBVA"].map(m => (
                  <span key={m} className="px-3 py-1.5 rounded-lg text-[11px] font-semibold"
                    style={{ background: "var(--surface)", border: "1px solid var(--border)", color: "var(--text-muted)" }}>
                    {m}
                  </span>
                ))}
              </div>
            </Section>

            {/* 4. Money back (or credit) */}
            <Section icon={<Coins size={18}/>} title={isEN ? "4. How we refund you" : "4. C\u00f3mo te devolvemos"}>
              <P>
                {isEN
                  ? <>We return <strong>what you paid for whatever wasn&rsquo;t delivered</strong>, through the payment method you used or another one we agree on with you. You&rsquo;ll see the refund on your order page and get an email. If you prefer, you can take <strong>store credit</strong> to use on KidStore instead: it&rsquo;s your choice, and credit is not redeemable for cash.</>
                  : <>Te devolvemos <strong>lo que pagaste por lo que no se entreg&oacute;</strong>, por el mismo medio con el que pagaste o por otro que acordemos contigo. Ver&aacute;s la devoluci&oacute;n en la p&aacute;gina de tu pedido y te llegar&aacute; un correo. Si lo prefieres, puedes recibir en su lugar <strong>cr&eacute;dito de tienda</strong> para usar en KidStore: t&uacute; eliges, y ese cr&eacute;dito no es canjeable por dinero.</>}
              </P>
            </Section>

            {/* 5. When we refund — YES */}
            <Section icon={<CheckCircle size={18}/>} title={isEN ? "5. When we refund you" : "5. Cu\u00e1ndo te devolvemos el dinero"}
              iconColor="#22C55E" iconBg="rgba(34,197,94,0.1)">
              <div className="space-y-3">
                {(isEN
                  ? [
                      { label: "Non-delivery",       desc: "We couldn\u2019t complete your order with a retry or an exchange, or they no longer work for you" },
                      { label: "Product error",      desc: "We delivered a different item from the one you bought and can\u2019t exchange it, or an exchange no longer works for you" },
                      { label: "Duplicate charge",   desc: "You were charged twice for the same order: we return the extra charge" },
                      { label: "Prior cancellation", desc: "The order has not yet been processed by our team" },
                    ]
                  : [
                      { label: "No entrega",             desc: "No pudimos completar tu pedido con un reintento o un cambio, o ya no te sirven" },
                      { label: "Error de producto",      desc: "Te entregamos un producto distinto al que compraste y no podemos cambiarlo, o el cambio ya no te sirve" },
                      { label: "Duplicaci\u00f3n de cobro", desc: "Se te cobr\u00f3 dos veces el mismo pedido: te devolvemos el cobro de m\u00e1s" },
                      { label: "Cancelaci\u00f3n previa",   desc: "El pedido a\u00fan no fue procesado por nuestro equipo" },
                    ]
                ).map((item, i) => (
                  <div key={i} className="flex items-start gap-3 rounded-xl p-4"
                    style={{ background: "var(--surface)", border: "1px solid var(--border)" }}>
                    <CheckCircle size={15} className="flex-shrink-0 mt-0.5" style={{ color: "#22C55E" }}/>
                    <div>
                      <p className="text-sm font-bold mb-0.5" style={{ color: "var(--text)" }}>{item.label}</p>
                      <p className="text-xs leading-relaxed" style={{ color: "var(--text-muted)" }}>{item.desc}</p>
                    </div>
                  </div>
                ))}
              </div>
            </Section>

            {/* 6. When NOT */}
            <Section icon={<XCircle size={18}/>} title={isEN ? "6. When there is no refund" : "6. Cu\u00e1ndo no hay reembolso"}
              iconColor="#EF4444" iconBg="rgba(239,68,68,0.1)">
              <P>
                {isEN
                  ? <>Unless the mistake is ours (section 5), there is no refund when:</>
                  : <>Salvo que el error sea nuestro (secci&oacute;n 5), no hay reembolso cuando:</>}
              </P>
              <div className="space-y-2.5 mt-3">
                {(isEN
                  ? [
                      "The order appears as delivered in your game account",
                      "You gave us a wrong detail (ID, UID, Zone ID, server, username\u2026) or chose the wrong product, and we already delivered with it",
                      "The game developer restricted or sanctioned your account after we delivered",
                      "You change your mind once the order has been processed",
                      "The product has already been used or consumed in-game",
                    ]
                  : [
                      "El pedido figura como entregado en tu cuenta del juego",
                      "Nos diste un dato equivocado (ID, UID, Zone ID, servidor, usuario\u2026) o elegiste otro producto por error, y ya entregamos con eso",
                      "El desarrollador del juego restringi\u00f3 o sancion\u00f3 tu cuenta despu\u00e9s de la entrega",
                      "Cambias de opini\u00f3n cuando el pedido ya fue procesado",
                      "El producto ya fue usado o consumido dentro del juego",
                    ]
                ).map((item, i) => (
                  <div key={i} className="flex items-start gap-2.5 text-[13px] leading-[1.7]" style={{ color: "var(--text-muted)" }}>
                    <XCircle size={14} className="flex-shrink-0 mt-[3px]" style={{ color: "#EF4444", opacity: 0.6 }}/>
                    <span>{item}</span>
                  </div>
                ))}
              </div>
            </Section>

            {/* 7. Wrong details */}
            <Section icon={<ClipboardCheck size={18}/>} title={isEN ? "7. If you gave us a wrong detail" : "7. Si nos diste un dato equivocado"}>
              <P>
                {isEN
                  ? <>We deliver with the details you give us, exactly as you entered them. Check them before paying: KidStore <strong>is not liable</strong> for mistakes in the details you provide.</>
                  : <>Entregamos con los datos que nos das, tal como los escribiste. Rev&iacute;salos antes de pagar: KidStore <strong>no se hace responsable</strong> de los errores en los datos que t&uacute; proporcionas.</>}
              </P>
              <div className="space-y-3 mt-4">
                {(isEN
                  ? [
                      { label: "Not delivered yet", desc: "Message us right away in your order chat and we\u2019ll correct it. Many top-ups are sent as soon as we confirm your payment, and after that they can\u2019t be stopped." },
                      { label: "Already delivered", desc: "It can\u2019t be recovered: there is no refund, exchange, store credit or new delivery." },
                      { label: "The mistake is ours", desc: "If we deliver to a different account from the one you gave us, a different product, or with a detail you asked us in the chat to correct before we sent it, we take care of it." },
                    ]
                  : [
                      { label: "A\u00fan no se entrega", desc: "Escr\u00edbenos de inmediato por el chat de tu pedido y lo corregimos. Muchas recargas se env\u00edan apenas confirmamos tu pago, y despu\u00e9s ya no se pueden detener." },
                      { label: "Ya se entreg\u00f3", desc: "No se puede recuperar: no corresponde reembolso, cambio, cr\u00e9dito de tienda ni un nuevo env\u00edo." },
                      { label: "El error es nuestro", desc: "Si entregamos a una cuenta distinta de la que nos diste, un producto distinto, o con un dato que nos pediste corregir por el chat antes de que lo envi\u00e1ramos, lo resolvemos nosotros." },
                    ]
                ).map((item) => (
                  <div key={item.label} className="rounded-xl p-4"
                    style={{ background: "var(--surface)", border: "1px solid var(--border)" }}>
                    <p className="text-sm font-bold mb-0.5" style={{ color: "var(--text)" }}>{item.label}</p>
                    <p className="text-xs leading-relaxed" style={{ color: "var(--text-muted)" }}>{item.desc}</p>
                  </div>
                ))}
              </div>
            </Section>

            {/* 8. Notifications */}
            <Section icon={<Bell size={18}/>} title={isEN ? "8. Notifications" : "8. Notificaciones"}>
              <P>
                {isEN
                  ? <>You will receive an <strong>email notification</strong> when your payment is approved and another when your order is delivered. You can also follow your order and talk to our team in its chat on <Link href="/mi-pedido" className="font-semibold underline" style={{ color: "var(--primary)" }}>&ldquo;Track my order&rdquo;</Link>.</>
                  : <>Recibir&aacute;s una <strong>notificaci&oacute;n por correo</strong> cuando tu pago sea aprobado y otra cuando tu pedido sea entregado. Tambi&eacute;n puedes seguir tu pedido y hablar con nuestro equipo en su chat de <Link href="/mi-pedido" className="font-semibold underline" style={{ color: "var(--primary)" }}>&laquo;Mi pedido&raquo;</Link>.</>}
              </P>
            </Section>

            {/* 9. How to request */}
            <Section icon={<MessageCircle size={18}/>} title={isEN ? "9. How to request a refund" : "9. C\u00f3mo solicitar un reembolso"}>
              <P>
                {isEN
                  ? <>Write to us first in your <strong>order chat</strong> on <Link href="/mi-pedido" className="font-semibold underline" style={{ color: "var(--primary)" }}>&ldquo;Track my order&rdquo;</Link>: our team already has your order details there. If you can&rsquo;t open it, <Link href="/contact" className="font-semibold underline" style={{ color: "var(--primary)" }}>contact us</Link> through our support channels and include:</>
                  : <>Escr&iacute;benos primero por el <strong>chat de tu pedido</strong> en <Link href="/mi-pedido" className="font-semibold underline" style={{ color: "var(--primary)" }}>&laquo;Mi pedido&raquo;</Link>: ah&iacute; nuestro equipo ya tiene los datos de tu pedido. Si no puedes abrirlo, <Link href="/contact" className="font-semibold underline" style={{ color: "var(--primary)" }}>cont&aacute;ctanos</Link> por nuestros canales de soporte e incluye:</>}
              </P>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 mt-4">
                {(isEN
                  ? ["Order number", "Email", "Payment method", "Problem description", "Screenshots"]
                  : ["N\u00ba de pedido", "Email", "M\u00e9todo de pago", "Descripci\u00f3n del problema", "Capturas"]
                ).map((item) => (
                  <div key={item} className="flex items-center gap-2 px-3.5 py-3 rounded-xl text-xs font-semibold"
                    style={{ background: "var(--surface)", border: "1px solid var(--border)", color: "var(--text)" }}>
                    <span className="w-1.5 h-1.5 rounded-full flex-shrink-0" style={{ background: "var(--primary)" }}/>
                    {item}
                  </div>
                ))}
              </div>
              <p className="text-[13px] leading-[1.85] mt-4" style={{ color: "var(--text-muted)" }}>
                {isEN
                  ? <>You can also file a complaint <strong>at any time</strong>, without contacting us first, in our <Link href="/libro-de-reclamaciones" className="font-semibold underline" style={{ color: "var(--primary)" }}>Complaints Book (Libro de Reclamaciones)</Link>. We reply in writing within <strong>15 working days</strong> at most.</>
                  : <>Tambi&eacute;n puedes registrar tu reclamo <strong>cuando quieras</strong>, sin necesidad de escribirnos antes, en nuestro <Link href="/libro-de-reclamaciones" className="font-semibold underline" style={{ color: "var(--primary)" }}>Libro de Reclamaciones</Link>. Te respondemos por escrito en un m&aacute;ximo de <strong>15 d&iacute;as h&aacute;biles</strong>.</>}
              </p>
            </Section>

          </div>

          {/* CTA */}
          <div className="mt-10 rounded-2xl p-8 text-center relative overflow-hidden"
            style={{ background: "linear-gradient(135deg, rgba(124,104,214,0.08), rgba(124,104,214,0.02))", border: "1px solid var(--border)" }}>
            <div className="relative z-10 flex flex-col md:flex-row items-center gap-6 justify-center">
              <p className="text-sm" style={{ color: "var(--text-muted)" }}>
                {isEN ? "See also:" : "Ver tambi\u00e9n:"}
              </p>
              <div className="flex gap-3">
                <Link href="/terms" className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-bold transition-all hover:scale-105"
                  style={{ background: "var(--card)", border: "1px solid var(--border)", color: "var(--text-muted)" }}>
                  {isEN ? "Terms" : "T\u00e9rminos"}
                </Link>
                <Link href="/privacy" className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-bold transition-all hover:scale-105"
                  style={{ background: "var(--card)", border: "1px solid var(--border)", color: "var(--text-muted)" }}>
                  {isEN ? "Privacy" : "Privacidad"}
                </Link>
                <Link href="/contact" className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-bold text-[var(--on-primary)] transition-all hover:scale-105"
                  style={{ background: "var(--primary)", boxShadow: "0 4px 16px rgba(124,104,214,0.25)" }}>
                  {isEN ? "Contact" : "Contacto"} <ArrowRight size={13}/>
                </Link>
              </div>
            </div>
          </div>

        </div>
      </main>
      <Footer/>
    </>
  );
}

function Section({ icon, title, children, iconColor, iconBg }: { icon: React.ReactNode; title: string; children: React.ReactNode; iconColor?: string; iconBg?: string }) {
  return (
    <section className="rounded-2xl p-6 relative overflow-hidden"
      style={{ background: "var(--card)", border: "1px solid var(--border)" }}>
      <div className="absolute -right-6 -top-6 w-20 h-20 rounded-full pointer-events-none"
        style={{ background: "radial-gradient(circle,rgba(124,104,214,0.04),transparent 70%)" }}/>
      <div className="flex items-center gap-3 mb-4 relative z-10">
        <div className="w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0"
          style={{
            background: iconBg ?? "linear-gradient(135deg, rgba(124,104,214,0.12), rgba(124,104,214,0.06))",
            border: `1px solid ${iconColor ? iconColor + "25" : "rgba(124,104,214,0.15)"}`,
            color: iconColor ?? "var(--primary)",
          }}>
          {icon}
        </div>
        <h2 className="text-base font-bold" style={{ color: "var(--text)" }}>{title}</h2>
      </div>
      <div className="relative z-10 ml-12">{children}</div>
    </section>
  );
}

function P({ children }: { children: React.ReactNode }) {
  return <p className="text-[13px] leading-[1.85]" style={{ color: "var(--text-muted)" }}>{children}</p>;
}
