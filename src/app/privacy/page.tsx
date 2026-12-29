"use client";

import Link from "next/link";
import { AlertTriangle, ClipboardCheck, Cookie, CreditCard, Database, Eye, Lock, Mail, Share2, UserCheck } from "lucide-react";
import LegalPage, { Bullets, P, Section } from "@/components/legal/LegalPage";
import { gameKey } from "@/config/visibility";
import { usePreferences } from "@/context/PreferencesContext";
import { useVisibility } from "@/context/VisibilityContext";
import { toneBox } from "@/lib/tones";

export default function PrivacyPage() {
  const isEN = usePreferences().lang === "EN";
  const tiktok = useVisibility().isVisible(gameKey("tiktok"));
  return (
    <LegalPage EN={isEN} title={isEN ? "Privacy Policy" : "Política de Privacidad"} lead={isEN ? "Your privacy is important to us" : "Tu privacidad es importante para nosotros"}
      updated={tiktok ? (isEN ? "Last updated: December 29, 2026" : "Última actualización: 29 de diciembre de 2026") : isEN ? "Last updated: December 28, 2026" : "Última actualización: 28 de diciembre de 2026"}
      related={{
        title: isEN ? "See also:" : "Ver también:",
        links: [{ href: "/terms", label: isEN ? "Terms" : "Términos" }, { href: "/refunds", label: isEN ? "Refunds" : "Reembolsos" }],
        contact: isEN ? "Contact" : "Contacto",
      }}>
      <p>
        {isEN
          ? <><strong>KidStore</strong> is committed to the security of our users&apos; data. We handle your information responsibly and transparently, in line with Peru&apos;s Personal Data Protection Law (<strong>Ley N.° 29733</strong>) and its regulations.</>
          : <><strong>KidStore</strong> est&aacute; comprometido con la seguridad de los datos de nuestros usuarios. Manejamos tu informaci&oacute;n de forma responsable y transparente, conforme a la Ley de Protecci&oacute;n de Datos Personales del Per&uacute; (<strong>Ley N.&deg; 29733</strong>) y su reglamento.</>}
      </p>
      <p className="flex items-start gap-3 rounded-xl p-4" style={toneBox("warn")}>
        <AlertTriangle size={19} className="mt-1 flex-shrink-0" aria-hidden />
        <span className="text-muted">
          {isEN
            ? <><strong>Note:</strong> This policy may change over time. We recommend reviewing this page periodically.</>
            : <><strong>Aviso:</strong> Esta pol&iacute;tica puede cambiar con el tiempo. Te recomendamos revisar esta p&aacute;gina peri&oacute;dicamente.</>}
        </span>
      </p>
      <Section icon={<Database size={18}/>} title={isEN ? "Information we collect" : "Información que recopilamos"}>
        <Bullets items={isEN
          ? [
              <><strong>Checkout details</strong>: your name, email and phone / WhatsApp</>,
              <><strong>Game account data</strong> needed for delivery (username, UID, server or how you sign in)</>,
              <><strong>Your payment screenshot</strong>, which you upload when you finish the purchase</>,
              <><strong>Messages and images in your order chat</strong></>,
              <><strong>Account access</strong> sent with the secure button (only for products that need it): stored encrypted, only our team sees it and it&apos;s deleted when the order ends (within 24 h at most)</>,
              ...(tiktok ? [<><strong>TikTok Coins</strong>: your TikTok username, the QR code that opens the session and, if TikTok asks for it, the code it sends you. The QR expires in less than 2 minutes and the code in 5. Both are stored encrypted and deleted when they&apos;re used, when they&apos;re replaced or, if they aren&apos;t used, shortly after they expire. We don&apos;t ask for or keep your TikTok password</>] : []),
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
              ...(tiktok ? [<><strong>Monedas de TikTok</strong>: tu usuario de TikTok, el c&oacute;digo QR que abre la sesi&oacute;n y, si TikTok lo pide, el c&oacute;digo que te manda. El QR vence en menos de 2 minutos y el c&oacute;digo, en 5. Los dos se guardan cifrados y se borran al usarse, al reemplazarse o, si no se usan, poco despu&eacute;s de vencer. No te pedimos ni guardamos tu contrase&ntilde;a de TikTok</>] : []),
              <><strong>Suscripciones a notificaciones</strong>, si activas los avisos en tu navegador</>,
              <><strong>Las rese&ntilde;as que publicas</strong>: nombre corto, producto, comentario y, si quieres, una imagen</>,
              <>Si creas una cuenta: <strong>usuario, correo y contrase&ntilde;a</strong> (guardada cifrada)</>,
              <><strong>Historial de compras y recargas</strong></>,
              <><strong>M&eacute;todo de pago utilizado</strong> (no almacenamos datos de tarjetas ni bancarios)</>,
              <>Si registras un reclamo en nuestro <strong>Libro de Reclamaciones</strong>: nombre, documento, domicilio, tel&eacute;fono, correo y lo que nos cuentas (y los datos de contacto de tu padre, madre o representante si eres menor de edad). Solo los usamos para atender tu reclamo y los guardamos al menos 2 a&ntilde;os, como pide la ley</>,
            ]
        }/>
      </Section>

      <Section icon={<Eye size={18}/>} title={isEN ? "How we use your information" : "Cómo usamos tu información"}>
        <Bullets items={isEN
          ? ["Verify your payment, and process and complete your orders", "Answer you in your order chat", "Maintain a transaction record", <>Send <strong>email notifications</strong> about payment approvals and deliveries, a single reminder to leave your review and, if you turn them on, <strong>browser notifications</strong> about your order</>, "Publish your review on the website, if you choose to publish it", "Improve our products and services"]
          : ["Verificar tu pago, y procesar y completar tus pedidos", "Atenderte por el chat de tu pedido", "Mantener un registro de transacciones", <>Enviar <strong>notificaciones por correo</strong> sobre aprobaci&oacute;n de pagos y entregas, un &uacute;nico recordatorio para dejar tu rese&ntilde;a y, si las activas, <strong>notificaciones del navegador</strong> sobre tu pedido</>, "Publicar tu reseña en la web, si eliges publicarla", "Mejorar nuestros productos y servicios"]
        }/>
      </Section>

      <Section icon={<CreditCard size={18}/>} title={isEN ? "Payment data" : "Datos de pago"}>
        <P>
          {isEN
            ? <>All payments (<strong>Yape, Plin, BCP, Interbank, BBVA, PayPal, Binance Pay</strong>) are verified manually by our team. We keep the <strong>payment screenshot you upload</strong>, the amount and the method used, to verify the payment and keep the transaction record. KidStore <strong>never stores</strong> sensitive bank data, card numbers or wallet addresses.</>
            : <>Todos los pagos (<strong>Yape, Plin, BCP, Interbank, BBVA, PayPal, Binance Pay</strong>) son verificados manualmente por nuestro equipo. Guardamos la <strong>captura del pago que subes</strong>, el monto y el m&eacute;todo usado, para verificar el pago y mantener el registro de la transacci&oacute;n. KidStore <strong>nunca almacena</strong> datos bancarios sensibles, n&uacute;meros de tarjeta ni direcciones de billetera.</>}
        </P>
        <P>
          {isEN
            ? <>For <strong>PayPal</strong> and <strong>Binance Pay</strong>, your financial data is processed exclusively by those platforms under their own privacy and security policies.</>
            : <>Para <strong>PayPal</strong> y <strong>Binance Pay</strong>, tus datos financieros son procesados exclusivamente por esas plataformas bajo sus propias pol&iacute;ticas de privacidad y seguridad.</>}
        </P>
      </Section>

      <Section icon={<Lock size={18}/>} title={isEN ? "Security" : "Seguridad"}>
        <P>
          {isEN
            ? <>KidStore uses <strong>up-to-date security systems</strong>. Your KidStore password is stored <strong>encrypted</strong> and never shared. Never write your game password in messages or forms: account access is sent only with the <strong>secure button</strong> in your order chat; it&apos;s stored encrypted, only our team sees it and it&apos;s <strong>deleted when the order ends</strong> (within 24 h at most). We access game accounts <strong>only for the time needed</strong> to complete deliveries. We also keep <strong>encrypted backups</strong> of our database for up to 6 months, so information you ask us to delete may remain in them until they expire. Access sent with the secure button is never included.</>
            : <>KidStore utiliza <strong>sistemas de seguridad actualizados</strong>. Tu contrase&ntilde;a de KidStore se almacena de forma <strong>cifrada</strong> y nunca se comparte. Nunca escribas la contrase&ntilde;a de tu juego en mensajes ni formularios: el acceso a tu cuenta se env&iacute;a solo con el <strong>bot&oacute;n seguro</strong> del chat de tu pedido; se guarda cifrado, solo lo ve nuestro equipo y <strong>se borra al terminar el pedido</strong> (como m&aacute;ximo en 24 h). Accedemos a las cuentas de juego <strong>solo el tiempo necesario</strong> para completar las entregas. Tambi&eacute;n guardamos <strong>copias de seguridad cifradas</strong> de nuestra base de datos durante un m&aacute;ximo de 6 meses, as&iacute; que lo que nos pidas borrar puede seguir en ellas hasta que venzan. El acceso que env&iacute;as con el bot&oacute;n seguro nunca va en esas copias.</>}
        </P>
      </Section>

      <Section icon={<Cookie size={18}/>} title="Cookies">
        <P>
          {isEN
            ? <>We only use <strong>essential cookies and local storage</strong> for site functionality (session, cart, language and theme). We do <strong>not</strong> use advertising tracking cookies.</>
            : <>Solo usamos <strong>cookies y almacenamiento local esenciales</strong> para el funcionamiento del sitio (sesi&oacute;n, carrito, idioma y tema). <strong>No</strong> usamos cookies de seguimiento publicitario.</>}
        </P>
      </Section>

      <Section icon={<Share2 size={18}/>} title={isEN ? "Who we share it with" : "Con quién la compartimos"}>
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
            ? <>You are responsible for giving us <strong>correct details that are yours</strong>, or that you have permission to use: your contact details and those of the game account that receives the order. If your email or phone is wrong, our messages and your order link may not reach you or may reach someone else. If you notice a mistake, ask us to correct it. See <Link href="/terms#datos">what happens if a delivery detail is wrong</Link>.</>
            : <>Eres responsable de darnos <strong>datos correctos y tuyos</strong>, o que tengas permiso de usar: los de contacto y los de la cuenta de juego que recibe el pedido. Si tu correo o tel&eacute;fono est&aacute; mal escrito, nuestros avisos y el enlace de tu pedido pueden no llegarte o llegarle a otra persona. Si notas un error, p&iacute;denos corregirlo. Mira <Link href="/terms#datos">qu&eacute; pasa si un dato de la entrega est&aacute; mal</Link>.</>}
        </P>
      </Section>

      <Section icon={<UserCheck size={18}/>} title={isEN ? "Your rights" : "Tus derechos"}>
        <Bullets items={isEN
          ? [<>Under Ley N.° 29733 you have the <strong>ARCO rights</strong>: access, rectification, cancellation (deletion) and objection regarding your data. To exercise them, write to <a href="mailto:contacto@kidstoreperu.com">contacto@kidstoreperu.com</a></>, <>We do <strong>not sell</strong> your information</>]
          : [<>Seg&uacute;n la Ley N.&deg; 29733 tienes los <strong>derechos ARCO</strong>: acceso, rectificaci&oacute;n, cancelaci&oacute;n y oposici&oacute;n sobre tus datos. Para ejercerlos, escr&iacute;benos a <a href="mailto:contacto@kidstoreperu.com">contacto@kidstoreperu.com</a></>, <><strong>No vendemos</strong> tu informaci&oacute;n</>]
        }/>
      </Section>

      <Section icon={<Mail size={18}/>} title={isEN ? "Contact" : "Contacto"}>
        <P>
          {isEN
            ? <>For privacy inquiries, write to <a href="mailto:contacto@kidstoreperu.com">contacto@kidstoreperu.com</a> or <Link href="/contact">contact us</Link> through our support channels.</>
            : <>Para consultas sobre privacidad, escr&iacute;benos a <a href="mailto:contacto@kidstoreperu.com">contacto@kidstoreperu.com</a> o <Link href="/contact">cont&aacute;ctanos</Link> a trav&eacute;s de nuestros canales de soporte.</>}
        </P>
      </Section>
    </LegalPage>
  );
}
