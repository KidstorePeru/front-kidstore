"use client";

import Link from "next/link";
import Navbar from "@/components/layout/Navbar";
import Footer from "@/components/layout/Footer";
import { usePreferences } from "@/context/PreferencesContext";
import { Shield, FileText, CreditCard, Package, Truck, RefreshCw, Mail, AlertCircle, Gamepad2, UserCheck, ArrowRight, ClipboardCheck } from "lucide-react";
import { SeasonSky } from "@/seasons/decor";

export default function TermsPage() {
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
              <Shield size={30} className="text-white"/>
            </div>
            <h1 className="text-3xl md:text-4xl font-bold text-white mb-3 season-title">
              {isEN ? "Terms & Conditions" : "T\u00e9rminos y Condiciones"}
            </h1>
            <p className="text-sm text-white/50">
              {isEN ? "Last updated: December 23, 2026" : "\u00daltima actualizaci\u00f3n: 23 de diciembre de 2026"}
            </p>
          </div>
        </div>

        {/* ═══ Content ═══ */}
        <div className="max-w-[860px] mx-auto px-4 lg:px-8 py-10">

          {/* Intro */}
          <div className="rounded-2xl p-6 mb-8 relative overflow-hidden"
            style={{ background: "var(--card)", border: "1px solid var(--border)" }}>
            <div className="absolute -right-8 -top-8 w-28 h-28 rounded-full pointer-events-none"
              style={{ background: "radial-gradient(circle,rgba(124,104,214,0.06),transparent 70%)" }}/>
            <p className="text-sm leading-[1.8] relative z-10" style={{ color: "var(--text-muted)" }}>
              {isEN
                ? <>These <strong style={{ color: "var(--text)" }}>Terms and Conditions</strong> govern the use of the KidStore website and the purchase of digital products offered. By accessing, browsing or purchasing, you accept these Terms.</>
                : <>Estos <strong style={{ color: "var(--text)" }}>T&eacute;rminos y Condiciones</strong> regulan el uso del sitio web KidStore y la compra de productos digitales ofrecidos. Al acceder, navegar o comprar, aceptas estos T&eacute;rminos.</>}
            </p>
          </div>

          {/* Sections */}
          <div className="space-y-5">

            {/* 1 */}
            <Section icon={<Gamepad2 size={18}/>} title={isEN ? "1. What we offer" : "1. Qu\u00e9 ofrecemos"}>
              <P isEN={isEN}
                en={<>KidStore is a <strong>digital store</strong> specializing in in-game currency top-ups and digital products for multiple games: <strong>Fortnite, Roblox, Genshin Impact, Honkai Star Rail, Zenless Zone Zero, Wuthering Waves, Marvel Rivals, Wild Rift, Pok&eacute;mon GO, Honor of Kings, Free Fire, Blood Strike, Mobile Legends, Stumble Guys, Teamfight Tactics</strong> and <strong>Discord</strong>.</>}
                es={<>KidStore es una <strong>tienda digital</strong> especializada en recargas de monedas in-game y productos digitales para m&uacute;ltiples juegos: <strong>Fortnite, Roblox, Genshin Impact, Honkai Star Rail, Zenless Zone Zero, Wuthering Waves, Marvel Rivals, Wild Rift, Pok&eacute;mon GO, Honor of Kings, Free Fire, Blood Strike, Mobile Legends, Stumble Guys, Teamfight Tactics</strong> y <strong>Discord</strong>.</>}/>
            </Section>

            {/* 2 */}
            <Section icon={<AlertCircle size={18}/>} title={isEN ? "2. No affiliation" : "2. No afiliaci\u00f3n"}>
              <P isEN={isEN}
                en={<>KidStore is <strong>not affiliated, sponsored or approved</strong> by Epic Games, miHoYo/HoYoverse, Riot Games, Niantic, Roblox Corporation, Psyonix, Discord Inc. or any other game developer. All trademarks are property of their respective owners.</>}
                es={<>KidStore <strong>no est&aacute; afiliado, patrocinado ni aprobado</strong> por Epic Games, miHoYo/HoYoverse, Riot Games, Niantic, Roblox Corporation, Psyonix, Discord Inc. ni ning&uacute;n otro desarrollador. Todas las marcas son propiedad de sus respectivos due&ntilde;os.</>}/>
            </Section>

            {/* 3 */}
            <Section icon={<UserCheck size={18}/>} title={isEN ? "3. Customer requirements" : "3. Requisitos del cliente"}>
              <Bullets isEN={isEN}
                en={[
                  <>Provide the <strong>correct account data</strong> required for each game (username, UID, server, etc.). Never write your password in messages or forms: if a product needs account access, you send it only with the <strong>secure button</strong> in your order chat (&ldquo;Track my order&rdquo;). It&rsquo;s encrypted, only our team sees it and it&rsquo;s deleted when the order ends (within 24 h at most)</>,
                  <>Have your account <strong>in good standing</strong> and eligible to receive products</>,
                  <>Meet any <strong>game-specific requirements</strong> (e.g., for Fortnite gifts: &ldquo;Receive gifts&rdquo; enabled and 48 h of friendship with our bot)</>,
                  <>Respond to our team if <strong>additional information</strong> is needed for delivery</>,
                ]}
                es={[
                  <>Proporcionar los <strong>datos de cuenta correctos</strong> seg&uacute;n cada juego (usuario, UID, servidor, etc.). Nunca escribas tu contrase&ntilde;a en mensajes ni formularios: si un producto necesita acceso a la cuenta, nos lo env&iacute;as solo con el <strong>bot&oacute;n seguro</strong> del chat de &laquo;Mi pedido&raquo;. Va cifrado, solo lo ve nuestro equipo y se borra al terminar el pedido (como m&aacute;ximo en 24 h)</>,
                  <>Tener tu cuenta <strong>en buen estado</strong> y habilitada para recibir productos</>,
                  <>Cumplir los <strong>requisitos espec&iacute;ficos</strong> de cada juego (ej.: para los regalos de Fortnite, la opci&oacute;n &laquo;Recibir regalos&raquo; activada y 48 h de amistad con nuestro bot)</>,
                  <>Responder a nuestro equipo si se necesita <strong>informaci&oacute;n adicional</strong> para la entrega</>,
                ]}/>
            </Section>

            {/* 4 */}
            <Section icon={<CreditCard size={18}/>} title={isEN ? "4. Payment methods" : "4. M\u00e9todos de pago"}>
              <P isEN={isEN}
                en={<>After paying, you upload your payment screenshot on the website. Our team <strong>verifies every payment manually</strong> before processing your order:</>}
                es={<>Despu&eacute;s de pagar, subes la captura del pago en la web. Nuestro equipo <strong>verifica cada pago manualmente</strong> antes de procesar tu pedido:</>}/>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-4">
                {[
                  { label: isEN ? "Peru" : "Per\u00fa", methods: "Yape, Plin" },
                  { label: isEN ? "Bank transfer" : "Transferencia", methods: "BCP, Interbank, BBVA" },
                  { label: isEN ? "International" : "Internacional", methods: "PayPal, Binance Pay" },
                ].map(g => (
                  <div key={g.label} className="rounded-xl p-4"
                    style={{ background: "var(--surface)", border: "1px solid var(--border)" }}>
                    <p className="text-[10px] font-bold uppercase tracking-wider mb-1" style={{ color: "var(--primary)" }}>{g.label}</p>
                    <p className="text-sm font-semibold" style={{ color: "var(--text)" }}>{g.methods}</p>
                  </div>
                ))}
              </div>
            </Section>

            {/* 5 */}
            <Section icon={<Package size={18}/>} title={isEN ? "5. Available products" : "5. Productos disponibles"}>
              <P isEN={isEN}
                en={<>We sell <strong>in-game currencies</strong> (V-Bucks, Robux, Genesis Crystals, Wild Cores, Lattice, Pok&eacute;Coins, Tokens, TFT Coins, etc.), <strong>battle passes</strong>, <strong>subscriptions</strong> (Fortnite Club, Welkin Moon, Discord Nitro) and <strong>server boosts</strong>. Each <Link href="/games" className="font-semibold underline" style={{ color: "var(--primary)" }}>game page</Link> shows the full product catalog.</>}
                es={<>Vendemos <strong>monedas in-game</strong> (V-Bucks, Robux, Cristales G&eacute;nesis, Wild Cores, Lattice, Pok&eacute;Monedas, Tokens, TFT Coins, etc.), <strong>pases de batalla</strong>, <strong>suscripciones</strong> (Club Fortnite, Welkin Moon, Discord Nitro) y <strong>mejoras de servidor</strong> de Discord. Cada <Link href="/games" className="font-semibold underline" style={{ color: "var(--primary)" }}>p&aacute;gina de juego</Link> muestra el cat&aacute;logo completo.</>}/>
            </Section>

            {/* 6 */}
            <Section icon={<FileText size={18}/>} title={isEN ? "6. Purchase process" : "6. Proceso de compra"}>
              <Bullets isEN={isEN} numbered
                en={[
                  "Select the game and product you want to buy",
                  "Fill in the data the page asks for (UID, username, server…)",
                  "Choose your payment method and pay",
                  "Upload your payment screenshot on the website when you finish the purchase",
                  "Follow your order on “Track my order”: status and a chat with our team (if we need account access, you send it there with the secure button)",
                  "You receive the product in your game account",
                ]}
                es={[
                  "Selecciona el juego y el producto que deseas comprar",
                  "Completa los datos que pide la p\u00e1gina (UID, usuario, servidor\u2026)",
                  "Elige tu m\u00e9todo de pago y paga",
                  "Sube la captura del pago en la web al finalizar la compra",
                  "Sigue tu pedido en \u00abMi pedido\u00bb: estado y chat con nuestro equipo (si necesitamos acceso a tu cuenta, lo env\u00edas ah\u00ed con el bot\u00f3n seguro)",
                  "Recibes el producto en tu cuenta del juego",
                ]}/>
            </Section>

            {/* 7 */}
            <Section icon={<Mail size={18}/>} title={isEN ? "7. Notifications" : "7. Notificaciones"}>
              <P isEN={isEN}
                en={<>You will receive <strong>email notifications</strong> when your payment is approved and when your order is delivered. Each order has its own page, <Link href="/mi-pedido" className="font-semibold underline" style={{ color: "var(--primary)" }}>&ldquo;Track my order&rdquo;</Link>, with its status and a <strong>chat with our team</strong>; if you turn on notifications, we also let you know about every update. With an account, you&rsquo;ll find all your orders in your <Link href="/profile?tab=pedidos" className="font-semibold underline" style={{ color: "var(--primary)" }}>profile</Link>. If you have a question or a problem with an order, message us first in that chat.</>}
                es={<>Recibir&aacute;s <strong>notificaciones por correo</strong> cuando tu pago sea aprobado y cuando tu pedido sea entregado. Cada pedido tiene su p&aacute;gina, <Link href="/mi-pedido" className="font-semibold underline" style={{ color: "var(--primary)" }}>&laquo;Mi pedido&raquo;</Link>, con su estado y un <strong>chat con nuestro equipo</strong>; si activas las notificaciones, tambi&eacute;n te avisamos de cada cambio. Con cuenta, encuentras todos tus pedidos en tu <Link href="/profile?tab=pedidos" className="font-semibold underline" style={{ color: "var(--primary)" }}>perfil</Link>. Si tienes una duda o un problema con un pedido, escr&iacute;benos primero por ese chat.</>}/>
            </Section>

            {/* 8 */}
            <Section icon={<Truck size={18}/>} title={isEN ? "8. Delivery & contingencies" : "8. Entrega y contingencias"}>
              <P isEN={isEN}
                en={<>Delivery times are <strong>estimated</strong> and may vary by product (typically <strong>5 minutes to 12 hours</strong>). Delivery times count <strong>during our business hours</strong> (Monday to Friday 9:00 AM &ndash; 11:00 PM; Saturday and Sunday 2:00 PM &ndash; 11:00 PM, Peru time): orders placed outside them are saved and handled when we open, and the website warns you about this before you pay. Delivery is considered complete when the product is credited to the account or server you gave us or, if it is delivered with a code or a link, when we send it to you in your order chat. If delivery cannot be completed due to causes beyond KidStore&rsquo;s control, we offer <strong>a retry, an exchange or your money back</strong> (or store credit, if you prefer). If we already delivered with a wrong detail you gave us, section 9 applies.</>}
                es={<>Los tiempos de entrega son <strong>estimados</strong> y pueden variar seg&uacute;n el producto (t&iacute;picamente entre <strong>5 minutos y 12 horas</strong>). Los tiempos cuentan <strong>dentro de nuestro horario de atenci&oacute;n</strong> (lunes a viernes de 9:00 a.&nbsp;m. a 11:00 p.&nbsp;m.; s&aacute;bados y domingos de 2:00 p.&nbsp;m. a 11:00 p.&nbsp;m., hora de Per&uacute;): los pedidos hechos fuera de ese horario quedan registrados y se atienden al abrir, y la web te lo avisa antes de pagar. La entrega se considera completada cuando el producto se acredita en la cuenta o el servidor que nos indicaste o, si se entrega con un c&oacute;digo o un link, cuando te lo enviamos por el chat de tu pedido. Si no puede completarse por causas ajenas a KidStore, ofrecemos <strong>un reintento, un cambio o la devoluci&oacute;n de tu dinero</strong> (o cr&eacute;dito en la tienda, si lo prefieres). Si ya entregamos con un dato equivocado que nos diste, se aplica la secci&oacute;n 9.</>}/>
            </Section>

            {/* 9 — Sin excluir los errores de KidStore: una cláusula así no vale (Ley N.° 29571, art. 50). */}
            <Section id="datos" icon={<ClipboardCheck size={18}/>} title={isEN ? "9. Wrong details and liability" : "9. Datos mal escritos y responsabilidad"}>
              <P isEN={isEN}
                en={<>We deliver your order <strong>with the details you give us, exactly as you entered them</strong>: ID, UID, Zone ID, server, username, link, email, and the product, region and quantity you choose. Checking them before paying is <strong>your responsibility</strong>, even when the page shows you the name of the account it found.</>}
                es={<>Entregamos tu pedido <strong>con los datos que nos das, tal como los escribiste</strong>: ID, UID, Zone ID, servidor, usuario, enlace, correo, y el producto, la regi&oacute;n y la cantidad que eliges. Revisarlos antes de pagar es <strong>tu responsabilidad</strong>, tambi&eacute;n cuando la p&aacute;gina te muestra el nombre de la cuenta que encontr&oacute;.</>}/>
              <div className="mt-3">
                <Bullets isEN={isEN}
                  en={[
                    <><strong>If we already delivered with a wrong detail you gave us</strong>, the order counts as delivered: KidStore <strong>is not liable</strong> for that mistake and there is no refund, exchange, store credit or new delivery. A top-up sent to another account can&rsquo;t be recovered</>,
                    <><strong>If you notice it before delivery</strong>, message us right away in the chat on <Link href="/mi-pedido" className="font-semibold underline" style={{ color: "var(--primary)" }}>&ldquo;Track my order&rdquo;</Link> and we&rsquo;ll correct it; if you wanted a different product or quantity, we&rsquo;ll sort it out with you. Many top-ups are sent as soon as we confirm your payment, and after that they can&rsquo;t be stopped</>,
                    <>We are also <strong>not liable</strong> for delays or failed deliveries caused by wrong or missing details, by not replying to our team, or by an account that doesn&rsquo;t meet the requirements shown on the product page. If the order hasn&rsquo;t been delivered yet, we&rsquo;ll ask you for what&rsquo;s missing to complete it; if it still can&rsquo;t be done, we cancel it and refund what you paid for whatever wasn&rsquo;t delivered</>,
                    <><strong>If the mistake is ours</strong> (we deliver to a different account from the one you gave us, a different product, or with a detail you asked us in the chat to correct before we sent it), we take care of it. Nothing in this section limits the rights that Peru&rsquo;s Consumer Protection Code (Ley N.&deg; 29571) gives you</>,
                  ]}
                  es={[
                    <><strong>Si ya entregamos con un dato equivocado que nos diste</strong>, el pedido cuenta como entregado: KidStore <strong>no se hace responsable</strong> de ese error y no corresponde reembolso, cambio, cr&eacute;dito de tienda ni un nuevo env&iacute;o. Una recarga enviada a otra cuenta no se puede recuperar</>,
                    <><strong>Si lo notas antes de la entrega</strong>, escr&iacute;benos de inmediato por el chat de <Link href="/mi-pedido" className="font-semibold underline" style={{ color: "var(--primary)" }}>&laquo;Mi pedido&raquo;</Link> y lo corregimos; si quer&iacute;as otro producto u otra cantidad, lo vemos contigo. Muchas recargas se env&iacute;an apenas confirmamos tu pago, y despu&eacute;s ya no se pueden detener</>,
                    <><strong>Tampoco nos hacemos responsables</strong> de los retrasos o entregas fallidas por datos incorrectos o incompletos, por no responder a nuestro equipo o porque tu cuenta no cumple los requisitos que indica la p&aacute;gina del producto. Si el pedido a&uacute;n no se entreg&oacute;, te pediremos lo que falte para completarlo; si aun as&iacute; no se puede, lo cancelamos y te devolvemos lo que pagaste por lo que no se entreg&oacute;</>,
                    <><strong>Si el error es nuestro</strong> (entregamos a una cuenta distinta de la que nos diste, un producto distinto, o con un dato que nos pediste corregir por el chat antes de que lo envi&aacute;ramos), lo resolvemos nosotros. Nada de esta secci&oacute;n limita los derechos que te da el C&oacute;digo de Protecci&oacute;n y Defensa del Consumidor (Ley N.&deg; 29571)</>,
                  ]}/>
              </div>
            </Section>

            {/* 10 */}
            <Section icon={<RefreshCw size={18}/>} title={isEN ? "10. Refunds" : "10. Reembolsos"}>
              <P isEN={isEN}
                en={<>Due to the digital nature of the products, <strong>all purchases are final</strong> once delivered. If there is a problem attributable to KidStore (non-delivery, wrong product, duplicate charge), we will resolve it with a retry, an exchange or your money back (or store credit, if you prefer). See our <Link href="/refunds" className="font-semibold underline" style={{ color: "var(--primary)" }}>Refund Policy</Link> for full details.</>}
                es={<>Por la naturaleza digital de los productos, <strong>todas las compras son finales</strong> una vez entregadas. Si hay un problema atribuible a KidStore (no entrega, producto equivocado, cobro duplicado), lo resolveremos con un reintento, un cambio o la devoluci&oacute;n de tu dinero (o cr&eacute;dito en la tienda, si lo prefieres). Consulta nuestra <Link href="/refunds" className="font-semibold underline" style={{ color: "var(--primary)" }}>Pol&iacute;tica de Reembolsos</Link> para m&aacute;s detalles.</>}/>
            </Section>

            {/* 11 */}
            <Section icon={<Mail size={18}/>} title={isEN ? "11. Contact and complaints" : "11. Contacto y reclamos"}>
              <P isEN={isEN}
                en={<>If you already placed an order, message us in its chat on <Link href="/mi-pedido" className="font-semibold underline" style={{ color: "var(--primary)" }}>&ldquo;Track my order&rdquo;</Link>. For other inquiries, <Link href="/contact" className="font-semibold underline" style={{ color: "var(--primary)" }}>contact us</Link> through our support channels: <strong>WhatsApp, Discord, Instagram, Facebook</strong> or <strong>TikTok</strong>, or by email at <a href="mailto:contacto@kidstoreperu.com" className="font-semibold underline" style={{ color: "var(--primary)" }}>contacto@kidstoreperu.com</a>. You can also file a complaint at any time, without contacting us first, in our <Link href="/libro-de-reclamaciones" className="font-semibold underline" style={{ color: "var(--primary)" }}>Complaints Book (Libro de Reclamaciones)</Link>; we reply in writing within 15 working days at most.</>}
                es={<>Si ya hiciste un pedido, escr&iacute;benos por su chat en <Link href="/mi-pedido" className="font-semibold underline" style={{ color: "var(--primary)" }}>&laquo;Mi pedido&raquo;</Link>. Para otras consultas, <Link href="/contact" className="font-semibold underline" style={{ color: "var(--primary)" }}>cont&aacute;ctanos</Link> por nuestros canales de soporte: <strong>WhatsApp, Discord, Instagram, Facebook</strong> o <strong>TikTok</strong>, o por correo a <a href="mailto:contacto@kidstoreperu.com" className="font-semibold underline" style={{ color: "var(--primary)" }}>contacto@kidstoreperu.com</a>. Tambi&eacute;n puedes registrar tu reclamo cuando quieras, sin necesidad de escribirnos antes, en nuestro <Link href="/libro-de-reclamaciones" className="font-semibold underline" style={{ color: "var(--primary)" }}>Libro de Reclamaciones</Link>; te respondemos por escrito en un m&aacute;ximo de 15 d&iacute;as h&aacute;biles.</>}/>
            </Section>

          </div>

          {/* CTA */}
          <div className="mt-10 rounded-2xl p-8 text-center relative overflow-hidden"
            style={{ background: "linear-gradient(135deg, rgba(124,104,214,0.08), rgba(124,104,214,0.02))", border: "1px solid var(--border)" }}>
            <div className="absolute -right-16 -top-16 w-48 h-48 rounded-full pointer-events-none"
              style={{ background: "radial-gradient(circle,rgba(124,104,214,0.08),transparent 70%)" }}/>
            <div className="relative z-10 flex flex-col md:flex-row items-center gap-6 justify-center">
              <p className="text-sm" style={{ color: "var(--text-muted)" }}>
                {isEN ? "Have questions about these terms?" : "\u00bfTienes preguntas sobre estos t\u00e9rminos?"}
              </p>
              <div className="flex gap-3">
                <Link href="/faq" className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-bold transition-all hover:scale-105"
                  style={{ background: "var(--card)", border: "1px solid var(--border)", color: "var(--text-muted)" }}>
                  {isEN ? "FAQ" : "FAQ"}
                </Link>
                <Link href="/contact" className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-bold text-[var(--on-primary)] transition-all hover:scale-105"
                  style={{ background: "var(--primary)", boxShadow: "0 4px 16px rgba(124,104,214,0.25)" }}>
                  {isEN ? "Contact us" : "Cont\u00e1ctanos"} <ArrowRight size={13}/>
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

/* ── Reusable building blocks ── */
function Section({ id, icon, title, children }: { id?: string; icon: React.ReactNode; title: string; children: React.ReactNode }) {
  return (
    <section id={id} className="rounded-2xl p-6 relative overflow-hidden scroll-mt-32 lg:scroll-mt-44"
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

function P({ isEN, en, es }: { isEN: boolean; en: React.ReactNode; es: React.ReactNode }) {
  return <p className="text-[13px] leading-[1.85]" style={{ color: "var(--text-muted)" }}>{isEN ? en : es}</p>;
}

function Bullets({ isEN, en, es, numbered }: { isEN: boolean; en: React.ReactNode[]; es: React.ReactNode[]; numbered?: boolean }) {
  const items = isEN ? en : es;
  return (
    <ul className="space-y-2.5">
      {items.map((item, i) => (
        <li key={i} className="flex items-start gap-3 text-[13px] leading-[1.7]" style={{ color: "var(--text-muted)" }}>
          {numbered ? (
            <span className="w-6 h-6 rounded-lg flex items-center justify-center flex-shrink-0 mt-0.5 text-[10px] font-bold"
              style={{ background: "rgba(124,104,214,0.08)", color: "var(--primary)", border: "1px solid rgba(124,104,214,0.12)" }}>
              {i + 1}
            </span>
          ) : (
            <span className="w-1.5 h-1.5 rounded-full flex-shrink-0 mt-[9px]" style={{ background: "var(--primary)" }}/>
          )}
          <span>{item}</span>
        </li>
      ))}
    </ul>
  );
}
