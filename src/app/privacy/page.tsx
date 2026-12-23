"use client";

import Link from "next/link";
import Navbar from "@/components/layout/Navbar";
import Footer from "@/components/layout/Footer";
import { usePreferences } from "@/context/PreferencesContext";
import {
  ShieldCheck, Database, Eye, CreditCard, Cookie,
  UserCheck, Mail, AlertTriangle, ArrowRight, Lock, ClipboardCheck, Share2,
} from "lucide-react";
import { SeasonSky } from "@/seasons/decor";

export default function PrivacyPage() {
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
              <ShieldCheck size={30} className="text-white"/>
            </div>
            <h1 className="text-3xl md:text-4xl font-bold text-white mb-3 season-title">
              {isEN ? "Privacy Policy" : "Pol\u00edtica de Privacidad"}
            </h1>
            <p className="text-sm text-white/60 max-w-md mx-auto">
              {isEN ? "Your privacy is important to us" : "Tu privacidad es importante para nosotros"}
            </p>
            <p className="text-sm text-white/50 mt-2">
              {isEN ? "Last updated: December 23, 2026" : "Última actualización: 23 de diciembre de 2026"}
            </p>
          </div>
        </div>

        {/* ═══ Content ═══ */}
        <div className="max-w-[860px] mx-auto px-4 lg:px-8 py-10">

          {/* Intro + Notice */}
          <div className="rounded-2xl p-6 mb-4 relative overflow-hidden"
            style={{ background: "var(--card)", border: "1px solid var(--border)" }}>
            <p className="text-sm leading-[1.8]" style={{ color: "var(--text-muted)" }}>
              {isEN
                ? <><strong style={{ color: "var(--text)" }}>KidStore</strong> is committed to the security of our users&apos; data. We handle your information responsibly and transparently, in line with Peru&apos;s Personal Data Protection Law (<strong>Ley N.° 29733</strong>) and its regulations.</>
                : <><strong style={{ color: "var(--text)" }}>KidStore</strong> est&aacute; comprometido con la seguridad de los datos de nuestros usuarios. Manejamos tu informaci&oacute;n de forma responsable y transparente, conforme a la Ley de Protecci&oacute;n de Datos Personales del Per&uacute; (<strong>Ley N.&deg; 29733</strong>) y su reglamento.</>}
            </p>
          </div>

          <div className="flex items-start gap-3 rounded-xl p-4 mb-8"
            style={{ background: "rgba(245,158,11,0.06)", border: "1px solid rgba(245,158,11,0.15)" }}>
            <AlertTriangle size={16} className="flex-shrink-0 mt-0.5" style={{ color: "#F59E0B" }}/>
            <p className="text-xs leading-relaxed" style={{ color: "var(--text-muted)" }}>
              {isEN
                ? <><strong>Note:</strong> This policy may change over time. We recommend reviewing this page periodically.</>
                : <><strong>Aviso:</strong> Esta pol&iacute;tica puede cambiar con el tiempo. Te recomendamos revisar esta p&aacute;gina peri&oacute;dicamente.</>}
            </p>
          </div>

          <div className="space-y-5">

            <Section icon={<Database size={18}/>} title={isEN ? "Information we collect" : "Informaci\u00f3n que recopilamos"}>
              <Bullets items={isEN
                ? [
                    <><strong>Checkout details</strong>: your name, email and phone / WhatsApp</>,
                    <><strong>Game account data</strong> needed for delivery (username, UID, server or how you sign in)</>,
                    <><strong>Your payment screenshot</strong>, which you upload when you finish the purchase</>,
                    <><strong>Messages and images in your order chat</strong></>,
                    <><strong>Account access</strong> sent with the secure button (only for products that need it): stored encrypted, only our team sees it and it&apos;s deleted when the order ends (within 24 h at most)</>,
                    <><strong>Notification subscriptions</strong>, if you turn on notifications in your browser</>,
                    <><strong>Reviews you publish</strong>: short name, product, comment and, optionally, an image</>,
                    <>If you create an account: <strong>username, email and password</strong> (stored encrypted)</>,
                    <><strong>Purchase and recharge history</strong></>,
                    <><strong>Payment method used</strong> (we do not store card or bank data)</>,
                    <>If you file a complaint in our <strong>Complaints Book</strong>: name, ID document, address, phone, email and what you tell us (and your parent&apos;s or representative&apos;s contact details if you&apos;re a minor). We only use it to handle your complaint and keep it for at least 2 years, as the law requires</>,
                  ]
                : [
                    <><strong>Datos del pedido</strong>: tu nombre, correo y tel&eacute;fono / WhatsApp</>,
                    <><strong>Datos de tu cuenta de juego</strong> necesarios para la entrega (usuario, UID, servidor o con qu&eacute; inicias sesi&oacute;n)</>,
                    <><strong>La captura de tu pago</strong>, que subes al finalizar la compra</>,
                    <><strong>Los mensajes e im&aacute;genes del chat de tu pedido</strong></>,
                    <><strong>El acceso a tu cuenta</strong> que env&iacute;as con el bot&oacute;n seguro (solo en los productos que lo necesitan): se guarda cifrado, solo lo ve nuestro equipo y se borra al terminar el pedido (como m&aacute;ximo en 24 h)</>,
                    <><strong>Suscripciones a notificaciones</strong>, si activas los avisos en tu navegador</>,
                    <><strong>Las rese&ntilde;as que publicas</strong>: nombre corto, producto, comentario y, si quieres, una imagen</>,
                    <>Si creas una cuenta: <strong>usuario, correo y contrase&ntilde;a</strong> (guardada cifrada)</>,
                    <><strong>Historial de compras y recargas</strong></>,
                    <><strong>M&eacute;todo de pago utilizado</strong> (no almacenamos datos de tarjetas ni bancarios)</>,
                    <>Si registras un reclamo en nuestro <strong>Libro de Reclamaciones</strong>: nombre, documento, domicilio, tel&eacute;fono, correo y lo que nos cuentas (y los datos de contacto de tu padre, madre o representante si eres menor de edad). Solo los usamos para atender tu reclamo y los guardamos al menos 2 a&ntilde;os, como pide la ley</>,
                  ]
              }/>
            </Section>

            <Section icon={<Eye size={18}/>} title={isEN ? "How we use your information" : "C\u00f3mo usamos tu informaci\u00f3n"}>
              <Bullets items={isEN
                ? ["Verify your payment, and process and complete your orders", "Answer you in your order chat", "Maintain a transaction record", <>Send <strong>email notifications</strong> about payment approvals and deliveries and, if you turn them on, <strong>browser notifications</strong> about your order</>, "Publish your review on the website, if you choose to publish it", "Improve our products and services"]
                : ["Verificar tu pago, y procesar y completar tus pedidos", "Atenderte por el chat de tu pedido", "Mantener un registro de transacciones", <>Enviar <strong>notificaciones por correo</strong> sobre aprobaci&oacute;n de pagos y entregas y, si las activas, <strong>notificaciones del navegador</strong> sobre tu pedido</>, "Publicar tu reseña en la web, si eliges publicarla", "Mejorar nuestros productos y servicios"]
              }/>
            </Section>

            <Section icon={<CreditCard size={18}/>} title={isEN ? "Payment data" : "Datos de pago"}>
              <P>
                {isEN
                  ? <>All payments (<strong>Yape, Plin, BCP, Interbank, BBVA, PayPal, Binance Pay</strong>) are verified manually by our team. We keep the <strong>payment screenshot you upload</strong>, the amount and the method used, to verify the payment and keep the transaction record. KidStore <strong>never stores</strong> sensitive bank data, card numbers or wallet addresses.</>
                  : <>Todos los pagos (<strong>Yape, Plin, BCP, Interbank, BBVA, PayPal, Binance Pay</strong>) son verificados manualmente por nuestro equipo. Guardamos la <strong>captura del pago que subes</strong>, el monto y el m&eacute;todo usado, para verificar el pago y mantener el registro de la transacci&oacute;n. KidStore <strong>nunca almacena</strong> datos bancarios sensibles, n&uacute;meros de tarjeta ni direcciones de billetera.</>}
              </P>
              <div className="mt-3 rounded-xl p-4" style={{ background: "var(--surface)", border: "1px solid var(--border)" }}>
                <p className="text-xs leading-relaxed" style={{ color: "var(--text-subtle)" }}>
                  {isEN
                    ? <>For <strong>PayPal</strong> and <strong>Binance Pay</strong>, your financial data is processed exclusively by those platforms under their own privacy and security policies.</>
                    : <>Para <strong>PayPal</strong> y <strong>Binance Pay</strong>, tus datos financieros son procesados exclusivamente por esas plataformas bajo sus propias pol&iacute;ticas de privacidad y seguridad.</>}
                </p>
              </div>
            </Section>

            <Section icon={<Lock size={18}/>} title={isEN ? "Security" : "Seguridad"}>
              <P>
                {isEN
                  ? <>KidStore uses <strong>up-to-date security systems</strong>. Your KidStore password is stored <strong>encrypted</strong> and never shared. Never write your game password in messages or forms: account access is sent only with the <strong>secure button</strong> in your order chat; it&apos;s stored encrypted, only our team sees it and it&apos;s <strong>deleted when the order ends</strong> (within 24 h at most). We access game accounts <strong>only for the time needed</strong> to complete deliveries.</>
                  : <>KidStore utiliza <strong>sistemas de seguridad actualizados</strong>. Tu contrase&ntilde;a de KidStore se almacena de forma <strong>cifrada</strong> y nunca se comparte. Nunca escribas la contrase&ntilde;a de tu juego en mensajes ni formularios: el acceso a tu cuenta se env&iacute;a solo con el <strong>bot&oacute;n seguro</strong> del chat de tu pedido; se guarda cifrado, solo lo ve nuestro equipo y <strong>se borra al terminar el pedido</strong> (como m&aacute;ximo en 24 h). Accedemos a las cuentas de juego <strong>solo el tiempo necesario</strong> para completar las entregas.</>}
              </P>
            </Section>

            <Section icon={<Cookie size={18}/>} title="Cookies">
              <P>
                {isEN
                  ? <>We only use <strong>essential cookies and local storage</strong> for site functionality (session, cart, language and theme). We do <strong>not</strong> use advertising tracking cookies.</>
                  : <>Solo usamos <strong>cookies y almacenamiento local esenciales</strong> para el funcionamiento del sitio (sesi&oacute;n, carrito, idioma y tema). <strong>No</strong> usamos cookies de seguimiento publicitario.</>}
              </P>
            </Section>

            <Section icon={<Share2 size={18}/>} title={isEN ? "Who we share it with" : "Con qui\u00e9n la compartimos"}>
              <Bullets items={isEN
                ? [
                    <><strong>Automatic top-ups</strong>: we send the supplier that loads them only what&apos;s needed to check your account exists and deliver, which is your player ID or username, your server or Zone ID if required, the product and a reference with your order number. We don&apos;t send it your name, email, phone or payment screenshot</>,
                    <><strong>Services that keep the website running</strong> (hosting, email and browser notifications): they process your information only to provide us with that service</>,
                    <><strong>Authorities</strong>, when the law requires it</>,
                  ]
                : [
                    <><strong>Recargas autom&aacute;ticas</strong>: enviamos al proveedor que las carga solo lo necesario para comprobar que tu cuenta existe y hacer la entrega, que es tu ID de jugador o usuario, tu servidor o Zone ID si hace falta, el producto y una referencia con tu n&uacute;mero de pedido. No le enviamos tu nombre, correo, tel&eacute;fono ni la captura de tu pago</>,
                    <><strong>Servicios que hacen funcionar la web</strong> (alojamiento, correo y notificaciones del navegador): tratan tu informaci&oacute;n solo para darnos ese servicio</>,
                    <><strong>Autoridades</strong>, cuando la ley lo exige</>,
                  ]
              }/>
            </Section>

            <Section icon={<ClipboardCheck size={18}/>} title={isEN ? "Accuracy of your data" : "Exactitud de tus datos"}>
              <P>
                {isEN
                  ? <>You are responsible for giving us <strong>correct details that are yours</strong>, or that you have permission to use: your contact details and those of the game account that receives the order. If your email or phone is wrong, our messages and your order link may not reach you or may reach someone else. If you notice a mistake, ask us to correct it. See <Link href="/terms#datos" className="font-semibold underline" style={{ color: "var(--primary)" }}>what happens if a delivery detail is wrong</Link>.</>
                  : <>Eres responsable de darnos <strong>datos correctos y tuyos</strong>, o que tengas permiso de usar: los de contacto y los de la cuenta de juego que recibe el pedido. Si tu correo o tel&eacute;fono est&aacute; mal escrito, nuestros avisos y el enlace de tu pedido pueden no llegarte o llegarle a otra persona. Si notas un error, p&iacute;denos corregirlo. Mira <Link href="/terms#datos" className="font-semibold underline" style={{ color: "var(--primary)" }}>qu&eacute; pasa si un dato de la entrega est&aacute; mal</Link>.</>}
              </P>
            </Section>

            <Section icon={<UserCheck size={18}/>} title={isEN ? "Your rights" : "Tus derechos"}>
              <Bullets items={isEN
                ? [<>Under Ley N.° 29733 you have the <strong>ARCO rights</strong>: access, rectification, cancellation (deletion) and objection regarding your data. To exercise them, write to <a href="mailto:contacto@kidstoreperu.com" className="font-semibold underline" style={{ color: "var(--primary)" }}>contacto@kidstoreperu.com</a></>, <>We do <strong>not sell</strong> your information</>]
                : [<>Seg&uacute;n la Ley N.&deg; 29733 tienes los <strong>derechos ARCO</strong>: acceso, rectificaci&oacute;n, cancelaci&oacute;n y oposici&oacute;n sobre tus datos. Para ejercerlos, escr&iacute;benos a <a href="mailto:contacto@kidstoreperu.com" className="font-semibold underline" style={{ color: "var(--primary)" }}>contacto@kidstoreperu.com</a></>, <><strong>No vendemos</strong> tu informaci&oacute;n</>]
              }/>
            </Section>

            <Section icon={<Mail size={18}/>} title={isEN ? "Contact" : "Contacto"}>
              <P>
                {isEN
                  ? <>For privacy inquiries, write to <a href="mailto:contacto@kidstoreperu.com" className="font-semibold underline" style={{ color: "var(--primary)" }}>contacto@kidstoreperu.com</a> or <Link href="/contact" className="font-semibold underline" style={{ color: "var(--primary)" }}>contact us</Link> through our support channels.</>
                  : <>Para consultas sobre privacidad, escr&iacute;benos a <a href="mailto:contacto@kidstoreperu.com" className="font-semibold underline" style={{ color: "var(--primary)" }}>contacto@kidstoreperu.com</a> o <Link href="/contact" className="font-semibold underline" style={{ color: "var(--primary)" }}>cont&aacute;ctanos</Link> a trav&eacute;s de nuestros canales de soporte.</>}
              </P>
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
                <Link href="/refunds" className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-bold transition-all hover:scale-105"
                  style={{ background: "var(--card)", border: "1px solid var(--border)", color: "var(--text-muted)" }}>
                  {isEN ? "Refunds" : "Reembolsos"}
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

function Section({ icon, title, children }: { icon: React.ReactNode; title: string; children: React.ReactNode }) {
  return (
    <section className="rounded-2xl p-6 relative overflow-hidden"
      style={{ background: "var(--card)", border: "1px solid var(--border)" }}>
      <div className="absolute -right-6 -top-6 w-20 h-20 rounded-full pointer-events-none"
        style={{ background: "radial-gradient(circle,rgba(124,104,214,0.04),transparent 70%)" }}/>
      <div className="flex items-center gap-3 mb-4 relative z-10">
        <div className="w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0"
          style={{ background: "linear-gradient(135deg, rgba(124,104,214,0.12), rgba(124,104,214,0.06))", border: "1px solid rgba(124,104,214,0.15)", color: "var(--primary)" }}>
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

function Bullets({ items }: { items: React.ReactNode[] }) {
  return (
    <ul className="space-y-2.5">
      {items.map((item, i) => (
        <li key={i} className="flex items-start gap-3 text-[13px] leading-[1.7]" style={{ color: "var(--text-muted)" }}>
          <span className="w-1.5 h-1.5 rounded-full flex-shrink-0 mt-[9px]" style={{ background: "var(--primary)" }}/>
          <span>{item}</span>
        </li>
      ))}
    </ul>
  );
}
