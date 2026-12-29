"use client";

import Link from "next/link";
import { AlertCircle, ClipboardCheck, CreditCard, FileText, Gamepad2, Mail, Package, QrCode, RefreshCw, Truck, UserCheck } from "lucide-react";
import LegalPage, { Bullets, Cases, P, Section } from "@/components/legal/LegalPage";
import { gameKey } from "@/config/visibility";
import { usePreferences } from "@/context/PreferencesContext";
import { useVisibility } from "@/context/VisibilityContext";
import { TIKTOK_MAX_COINS } from "@/lib/tiktok";

export default function TermsPage() {
  const isEN = usePreferences().lang === "EN";
  const tiktok = useVisibility().isVisible(gameKey("tiktok"));
  return (
    <LegalPage EN={isEN} title={isEN ? "Terms & Conditions" : "Términos y Condiciones"} updated={tiktok ? (isEN ? "Last updated: December 29, 2026" : "Última actualización: 29 de diciembre de 2026") : isEN ? "Last updated: December 23, 2026" : "Última actualización: 23 de diciembre de 2026"}
      related={{
        title: isEN ? "Have questions about these terms?" : "¿Tienes preguntas sobre estos términos?",
        links: [{ href: "/faq", label: "FAQ" }, { href: "/privacy", label: isEN ? "Privacy" : "Privacidad" }, { href: "/refunds", label: isEN ? "Refunds" : "Reembolsos" }],
        contact: isEN ? "Contact us" : "Contáctanos",
      }}>
      <p>
        {isEN
          ? <>These <strong>Terms and Conditions</strong> govern the use of the KidStore website and the purchase of digital products offered. By accessing, browsing or purchasing, you accept these Terms.</>
          : <>Estos <strong>T&eacute;rminos y Condiciones</strong> regulan el uso del sitio web KidStore y la compra de productos digitales ofrecidos. Al acceder, navegar o comprar, aceptas estos T&eacute;rminos.</>}
      </p>
      {/* 1 */}
      <Section icon={<Gamepad2 size={18}/>} title={isEN ? "1. What we offer" : "1. Qué ofrecemos"}>
        <P>
          {isEN
            ? <>KidStore is a <strong>digital store</strong> specializing in in-game currency top-ups and digital products for multiple games: <strong>Fortnite, Roblox, Genshin Impact, Honkai Star Rail, Zenless Zone Zero, Wuthering Waves, Marvel Rivals, League of Legends, Brawl Stars, Wild Rift, Pok&eacute;mon GO, Honor of Kings, Free Fire, Blood Strike, Mobile Legends, Stumble Guys, Teamfight Tactics</strong> and <strong>Discord</strong>.{tiktok && <> We also sell <strong>TikTok</strong> Coins for accounts from Peru.</>}</>
            : <>KidStore es una <strong>tienda digital</strong> especializada en recargas de monedas de juegos y productos digitales para m&uacute;ltiples juegos: <strong>Fortnite, Roblox, Genshin Impact, Honkai Star Rail, Zenless Zone Zero, Wuthering Waves, Marvel Rivals, League of Legends, Brawl Stars, Wild Rift, Pok&eacute;mon GO, Honor of Kings, Free Fire, Blood Strike, Mobile Legends, Stumble Guys, Teamfight Tactics</strong> y <strong>Discord</strong>.{tiktok && <> Tambi&eacute;n vendemos Monedas de <strong>TikTok</strong> para cuentas de Per&uacute;.</>}</>}
        </P>
      </Section>

      {/* 2 */}
      <Section icon={<AlertCircle size={18}/>} title={isEN ? "2. No affiliation" : "2. No afiliación"}>
        <P>
          {isEN
            ? <>KidStore is <strong>not affiliated, sponsored or approved</strong> by Epic Games, miHoYo/HoYoverse, Riot Games, Niantic, Roblox Corporation, Psyonix, Discord Inc.{tiktok ? ", TikTok" : ""} or any other game developer. All trademarks are property of their respective owners.</>
            : <>KidStore <strong>no est&aacute; afiliado, patrocinado ni aprobado</strong> por Epic Games, miHoYo/HoYoverse, Riot Games, Niantic, Roblox Corporation, Psyonix, Discord Inc.{tiktok ? ", TikTok" : ""} ni ning&uacute;n otro desarrollador. Todas las marcas son propiedad de sus respectivos due&ntilde;os.</>}
        </P>
      </Section>

      {/* 3 */}
      <Section icon={<UserCheck size={18}/>} title={isEN ? "3. Customer requirements" : "3. Requisitos del cliente"}>
        <Bullets items={isEN
          ? [
            <>Provide the <strong>correct account data</strong> required for each game (username, UID, server, etc.). Never write your password in messages or forms: if a product needs account access, you send it only with the <strong>secure button</strong> in your order chat (&ldquo;Track my order&rdquo;). It&rsquo;s encrypted, only our team sees it and it&rsquo;s deleted when the order ends (within 24 h at most)</>,
            <>Have your account <strong>in good standing</strong> and eligible to receive products</>,
            <>Meet any <strong>game-specific requirements</strong> (e.g., for Fortnite gifts: &ldquo;Receive gifts&rdquo; enabled and 48 h of friendship with our bot)</>,
            <>Respond to our team if <strong>additional information</strong> is needed for delivery</>,
          ]
          : [
            <>Proporcionar los <strong>datos de cuenta correctos</strong> seg&uacute;n cada juego (usuario, UID, servidor, etc.). Nunca escribas tu contrase&ntilde;a en mensajes ni formularios: si un producto necesita acceso a la cuenta, nos lo env&iacute;as solo con el <strong>bot&oacute;n seguro</strong> del chat de &laquo;Mi pedido&raquo;. Va cifrado, solo lo ve nuestro equipo y se borra al terminar el pedido (como m&aacute;ximo en 24 h)</>,
            <>Tener tu cuenta <strong>en buen estado</strong> y habilitada para recibir productos</>,
            <>Cumplir los <strong>requisitos espec&iacute;ficos</strong> de cada juego (ej.: para los regalos de Fortnite, la opci&oacute;n &laquo;Recibir regalos&raquo; activada y 48 h de amistad con nuestro bot)</>,
            <>Responder a nuestro equipo si se necesita <strong>informaci&oacute;n adicional</strong> para la entrega</>,
          ]}/>
      </Section>

      {/* 4 */}
      <Section icon={<CreditCard size={18}/>} title={isEN ? "4. Payment methods" : "4. Métodos de pago"}>
        <P>
          {isEN
            ? <>After paying, you upload your payment screenshot on the website. Our team <strong>verifies every payment manually</strong> before processing your order:</>
            : <>Despu&eacute;s de pagar, subes la captura del pago en la web. Nuestro equipo <strong>verifica cada pago manualmente</strong> antes de procesar tu pedido:</>}
        </P>
        <Cases items={[
          { label: isEN ? "Peru" : "Perú", desc: "Yape, Plin" },
          { label: isEN ? "Bank transfer" : "Transferencia", desc: "BCP, Interbank, BBVA" },
          { label: isEN ? "International" : "Internacional", desc: "PayPal, Binance Pay" },
        ]}/>
        {tiktok && <P>{isEN ? <><strong>TikTok</strong> Coins are paid in soles only: Yape, Plin or bank transfer (section 11).</> : <>Las Monedas de <strong>TikTok</strong> se pagan solo en soles: Yape, Plin o transferencia (secci&oacute;n 11).</>}</P>}
      </Section>

      {/* 5 */}
      <Section icon={<Package size={18}/>} title={isEN ? "5. Available products" : "5. Productos disponibles"}>
        <P>
          {isEN
            ? <>We sell <strong>in-game currencies</strong> (V-Bucks, Robux, Genesis Crystals, Wild Cores, Lattice, Pok&eacute;Coins, Tokens, TFT Coins, etc.), <strong>battle passes</strong>, <strong>subscriptions</strong> (Fortnite Club, Welkin Moon, Discord Nitro) and <strong>server boosts</strong>. Each <Link href="/games">game page</Link> shows the full product catalog.</>
            : <>Vendemos <strong>monedas de juegos</strong> (V-Bucks, Robux, Cristales de G&eacute;nesis, Wild Cores, Lattice, Pok&eacute;Monedas, Tokens, TFT Coins, etc.), <strong>pases de batalla</strong>, <strong>suscripciones</strong> (Club Fortnite, Welkin Moon, Discord Nitro) y <strong>mejoras de servidor</strong> de Discord. Cada <Link href="/games">p&aacute;gina de juego</Link> muestra el cat&aacute;logo completo.</>}
        </P>
      </Section>

      {/* 6 */}
      <Section icon={<FileText size={18}/>} title={isEN ? "6. Purchase process" : "6. Proceso de compra"}>
        <Bullets numbered items={isEN
          ? [
            "Select the game and product you want to buy",
            "Fill in the data the page asks for (UID, username, server…)",
            "Choose your payment method and pay",
            "Upload your payment screenshot on the website when you finish the purchase",
            "Follow your order on “Track my order”: status and a chat with our team (if we need account access, you send it there with the secure button)",
            "You receive the product in your game account",
          ]
          : [
            "Selecciona el juego y el producto que deseas comprar",
            "Completa los datos que pide la página (UID, usuario, servidor…)",
            "Elige tu método de pago y paga",
            "Sube la captura del pago en la web al finalizar la compra",
            "Sigue tu pedido en «Mi pedido»: estado y chat con nuestro equipo (si necesitamos acceso a tu cuenta, lo envías ahí con el botón seguro)",
            "Recibes el producto en tu cuenta del juego",
          ]}/>
      </Section>

      {/* 7 */}
      <Section icon={<Mail size={18}/>} title={isEN ? "7. Notifications" : "7. Notificaciones"}>
        <P>
          {isEN
            ? <>You will receive <strong>email notifications</strong> when your payment is approved and when your order is delivered. Each order has its own page, <Link href="/mi-pedido">&ldquo;Track my order&rdquo;</Link>, with its status and a <strong>chat with our team</strong>; if you turn on notifications, we also let you know about every update. With an account, you&rsquo;ll find all your orders in your <Link href="/profile?tab=pedidos">profile</Link>. If you have a question or a problem with an order, message us first in that chat.</>
            : <>Recibir&aacute;s <strong>notificaciones por correo</strong> cuando tu pago sea aprobado y cuando tu pedido sea entregado. Cada pedido tiene su p&aacute;gina, <Link href="/mi-pedido">&laquo;Mi pedido&raquo;</Link>, con su estado y un <strong>chat con nuestro equipo</strong>; si activas las notificaciones, tambi&eacute;n te avisamos de cada cambio. Con cuenta, encuentras todos tus pedidos en tu <Link href="/profile?tab=pedidos">perfil</Link>. Si tienes una duda o un problema con un pedido, escr&iacute;benos primero por ese chat.</>}
        </P>
      </Section>

      {/* 8 */}
      <Section icon={<Truck size={18}/>} title={isEN ? "8. Delivery & contingencies" : "8. Entrega y contingencias"}>
        <P>
          {isEN
            ? <>Delivery times are <strong>estimated</strong> and may vary by product (typically <strong>5 minutes to 12 hours</strong>). Delivery times count <strong>during our business hours</strong> (Monday to Friday 9:00 AM &ndash; 11:00 PM; Saturday and Sunday 2:00 PM &ndash; 11:00 PM, Peru time): orders placed outside them are saved and handled when we open, and the website warns you about this before you pay. Delivery is considered complete when the product is credited to the account or server you gave us or, if it is delivered with a code or a link, when we send it to you in your order chat. If delivery cannot be completed due to causes beyond KidStore&rsquo;s control, we offer <strong>a retry, an exchange or your money back</strong> (or store credit, if you prefer). If we already delivered with a wrong detail you gave us, section 9 applies.</>
            : <>Los tiempos de entrega son <strong>estimados</strong> y pueden variar seg&uacute;n el producto (t&iacute;picamente entre <strong>5 minutos y 12 horas</strong>). Los tiempos cuentan <strong>dentro de nuestro horario de atenci&oacute;n</strong> (lunes a viernes de 9:00 a.&nbsp;m. a 11:00 p.&nbsp;m.; s&aacute;bados y domingos de 2:00 p.&nbsp;m. a 11:00 p.&nbsp;m., hora de Per&uacute;): los pedidos hechos fuera de ese horario quedan registrados y se atienden al abrir, y la web te lo avisa antes de pagar. La entrega se considera completada cuando el producto se acredita en la cuenta o el servidor que nos indicaste o, si se entrega con un c&oacute;digo o un link, cuando te lo enviamos por el chat de tu pedido. Si no puede completarse por causas ajenas a KidStore, ofrecemos <strong>un reintento, un cambio o la devoluci&oacute;n de tu dinero</strong> (o cr&eacute;dito en la tienda, si lo prefieres). Si ya entregamos con un dato equivocado que nos diste, se aplica la secci&oacute;n 9.</>}
        </P>
      </Section>

      {/* 9 — Sin excluir los errores de KidStore: una cláusula así no vale (Ley N.° 29571, art. 50). */}
      <Section id="datos" icon={<ClipboardCheck size={18}/>} title={isEN ? "9. Wrong details and liability" : "9. Datos mal escritos y responsabilidad"}>
        <P>
          {isEN
            ? <>We deliver your order <strong>with the details you give us, exactly as you entered them</strong>: ID, UID, Zone ID, server, username, link, email, and the product, region and quantity you choose. Checking them before paying is <strong>your responsibility</strong>, even when the page shows you the name of the account it found.</>
            : <>Entregamos tu pedido <strong>con los datos que nos das, tal como los escribiste</strong>: ID, UID, Zone ID, servidor, usuario, enlace, correo, y el producto, la regi&oacute;n y la cantidad que eliges. Revisarlos antes de pagar es <strong>tu responsabilidad</strong>, tambi&eacute;n cuando la p&aacute;gina te muestra el nombre de la cuenta que encontr&oacute;.</>}
        </P>
        <Bullets items={isEN
          ? [
            <><strong>If we already delivered with a wrong detail you gave us</strong>, the order counts as delivered: KidStore <strong>is not liable</strong> for that mistake and there is no refund, exchange, store credit or new delivery. A top-up sent to another account can&rsquo;t be recovered</>,
            <><strong>If you notice it before delivery</strong>, message us right away in the chat on <Link href="/mi-pedido">&ldquo;Track my order&rdquo;</Link> and we&rsquo;ll correct it; if you wanted a different product or quantity, we&rsquo;ll sort it out with you. Many top-ups are sent as soon as we confirm your payment, and after that they can&rsquo;t be stopped</>,
            <>We are also <strong>not liable</strong> for delays or failed deliveries caused by wrong or missing details, by not replying to our team, or by an account that doesn&rsquo;t meet the requirements shown on the product page. If the order hasn&rsquo;t been delivered yet, we&rsquo;ll ask you for what&rsquo;s missing to complete it; if it still can&rsquo;t be done, we cancel it and refund what you paid for whatever wasn&rsquo;t delivered</>,
            <><strong>If the mistake is ours</strong> (we deliver to a different account from the one you gave us, a different product, or with a detail you asked us in the chat to correct before we sent it), we take care of it. Nothing in this section limits the rights that Peru&rsquo;s Consumer Protection Code (Ley N.&deg; 29571) gives you</>,
          ]
          : [
            <><strong>Si ya entregamos con un dato equivocado que nos diste</strong>, el pedido cuenta como entregado: KidStore <strong>no se hace responsable</strong> de ese error y no corresponde reembolso, cambio, cr&eacute;dito de tienda ni un nuevo env&iacute;o. Una recarga enviada a otra cuenta no se puede recuperar</>,
            <><strong>Si lo notas antes de la entrega</strong>, escr&iacute;benos de inmediato por el chat de <Link href="/mi-pedido">&laquo;Mi pedido&raquo;</Link> y lo corregimos; si quer&iacute;as otro producto u otra cantidad, lo vemos contigo. Muchas recargas se env&iacute;an apenas confirmamos tu pago, y despu&eacute;s ya no se pueden detener</>,
            <><strong>Tampoco nos hacemos responsables</strong> de los retrasos o entregas fallidas por datos incorrectos o incompletos, por no responder a nuestro equipo o porque tu cuenta no cumple los requisitos que indica la p&aacute;gina del producto. Si el pedido a&uacute;n no se entreg&oacute;, te pediremos lo que falte para completarlo; si aun as&iacute; no se puede, lo cancelamos y te devolvemos lo que pagaste por lo que no se entreg&oacute;</>,
            <><strong>Si el error es nuestro</strong> (entregamos a una cuenta distinta de la que nos diste, un producto distinto, o con un dato que nos pediste corregir por el chat antes de que lo envi&aacute;ramos), lo resolvemos nosotros. Nada de esta secci&oacute;n limita los derechos que te da el C&oacute;digo de Protecci&oacute;n y Defensa del Consumidor (Ley N.&deg; 29571)</>,
          ]}/>
      </Section>

      {/* 10 */}
      <Section icon={<RefreshCw size={18}/>} title={isEN ? "10. Refunds" : "10. Reembolsos"}>
        <P>
          {isEN
            ? <>Due to the digital nature of the products, <strong>all purchases are final</strong> once delivered. If there is a problem attributable to KidStore (non-delivery, wrong product, duplicate charge), we will resolve it with a retry, an exchange or your money back (or store credit, if you prefer). See our <Link href="/refunds">Refund Policy</Link> for full details.</>
            : <>Por la naturaleza digital de los productos, <strong>todas las compras son finales</strong> una vez entregadas. Si hay un problema atribuible a KidStore (no entrega, producto equivocado, cobro duplicado), lo resolveremos con un reintento, un cambio o la devoluci&oacute;n de tu dinero (o cr&eacute;dito en la tienda, si lo prefieres). Consulta nuestra <Link href="/refunds">Pol&iacute;tica de Reembolsos</Link> para m&aacute;s detalles.</>}
        </P>
      </Section>

      {/* 11: solo con el juego encendido en el panel. Lo mismo que se acepta al comprar (components/game/gameBuyConfigs.tsx). */}
      {tiktok && (
        <Section id="tiktok" icon={<QrCode size={18}/>} title={isEN ? "11. TikTok Coins" : "11. Monedas de TikTok"}>
          <P>
            {isEN
              ? <>We load them <strong>without your password</strong>: once your payment is confirmed, your order page shows you how to approve it from your TikTok app, with a button or a QR code. That <strong>opens a session on your account</strong>; we load your Coins and close it. If TikTok sends you a code to verify it&rsquo;s you, you type it on that same page.</>
              : <>Las cargamos <strong>sin tu contrase&ntilde;a</strong>: con tu pago confirmado, en la p&aacute;gina de tu pedido te sale c&oacute;mo aprobarlo desde tu app de TikTok, con un bot&oacute;n o un c&oacute;digo QR. Eso <strong>abre una sesi&oacute;n en tu cuenta</strong>; cargamos tus Monedas y la cerramos. Si TikTok te manda un c&oacute;digo para verificar que eres t&uacute;, lo escribes en esa misma p&aacute;gina.</>}
          </P>
          <Bullets items={isEN
            ? [
              <>You must be <strong>18 or older</strong>, and the account must be <strong>yours and from Peru</strong></>,
              <><strong>TikTok has no relationship with KidStore and its rules don&rsquo;t allow this kind of top-up</strong>: it could limit your Coins or your account. If that happens because of our top-up, we refund what you paid (see our <Link href="/refunds">Refund Policy</Link>)</>,
              <>If you <strong>earn money with your LIVEs</strong>, we recommend topping up yourself, from TikTok, so you don&rsquo;t put your account at risk</>,
              <>We arrange the delivery with you <strong>during our business hours</strong>: you need your phone with TikTok signed in to the account you gave us. You have less than 2 minutes to approve; if time runs out, we send you another request</>,
              <>They go in <strong>their own order</strong>, for a single username, up to {TIKTOK_MAX_COINS.toLocaleString("en-US")} Coins, and are paid in soles only</>,
            ]
            : [
              <>Debes tener <strong>18 a&ntilde;os o m&aacute;s</strong>, y la cuenta debe ser <strong>tuya y de Per&uacute;</strong></>,
              <><strong>TikTok no tiene relaci&oacute;n con KidStore y sus reglas no permiten este tipo de recarga</strong>: podr&iacute;a limitar tus Monedas o tu cuenta. Si pasa por nuestra recarga, te devolvemos lo que pagaste (mira nuestra <Link href="/refunds">Pol&iacute;tica de Reembolsos</Link>)</>,
              <>Si <strong>ganas dinero con tus LIVE</strong>, te recomendamos recargar t&uacute; mismo, desde TikTok, para no arriesgar tu cuenta</>,
              <>La entrega la coordinamos contigo <strong>en nuestro horario de atenci&oacute;n</strong>: necesitas tu celular con TikTok abierto en la cuenta que nos diste. Tienes menos de 2 minutos para aprobar; si se pasa, te lo enviamos otra vez</>,
              <>Van en <strong>un pedido aparte</strong>, para un solo usuario, hasta {TIKTOK_MAX_COINS.toLocaleString("de-DE")} Monedas, y se pagan solo en soles</>,
            ]}/>
        </Section>
      )}

      {/* 12 (11 sin TikTok) */}
      <Section icon={<Mail size={18}/>} title={`${tiktok ? 12 : 11}. ${isEN ? "Contact and complaints" : "Contacto y reclamos"}`}>
        <P>
          {isEN
            ? <>If you already placed an order, message us in its chat on <Link href="/mi-pedido">&ldquo;Track my order&rdquo;</Link>. For other inquiries, <Link href="/contact">contact us</Link> through our support channels: <strong>WhatsApp, Discord, Instagram, Facebook</strong> or <strong>TikTok</strong>, or by email at <a href="mailto:contacto@kidstoreperu.com">contacto@kidstoreperu.com</a>. You can also file a complaint at any time, without contacting us first, in our <Link href="/libro-de-reclamaciones">Complaints Book (Libro de Reclamaciones)</Link>; we reply in writing within 15 working days at most.</>
            : <>Si ya hiciste un pedido, escr&iacute;benos por su chat en <Link href="/mi-pedido">&laquo;Mi pedido&raquo;</Link>. Para otras consultas, <Link href="/contact">cont&aacute;ctanos</Link> por nuestros canales de soporte: <strong>WhatsApp, Discord, Instagram, Facebook</strong> o <strong>TikTok</strong>, o por correo a <a href="mailto:contacto@kidstoreperu.com">contacto@kidstoreperu.com</a>. Tambi&eacute;n puedes registrar tu reclamo cuando quieras, sin necesidad de escribirnos antes, en nuestro <Link href="/libro-de-reclamaciones">Libro de Reclamaciones</Link>; te respondemos por escrito en un m&aacute;ximo de 15 d&iacute;as h&aacute;biles.</>}
        </P>
      </Section>
    </LegalPage>
  );
}
