"use client";

import Link from "next/link";
import { AlertTriangle, Ban, Bell, CheckCircle, ClipboardCheck, Coins, CreditCard, MessageCircle, XCircle } from "lucide-react";
import LegalPage, { Cases, Chips, P, Section } from "@/components/legal/LegalPage";
import { usePreferences } from "@/context/PreferencesContext";
import { toneBox } from "@/lib/tones";

export default function RefundsPage() {
  const isEN = usePreferences().lang === "EN";
  return (
    <LegalPage EN={isEN} title={isEN ? "Refund Policy" : "Política de Reembolsos"} updated={isEN ? "Last updated: December 23, 2026" : "Última actualización: 23 de diciembre de 2026"}
      related={{
        title: isEN ? "See also:" : "Ver también:",
        links: [{ href: "/terms", label: isEN ? "Terms" : "Términos" }, { href: "/privacy", label: isEN ? "Privacy" : "Privacidad" }],
        contact: isEN ? "Contact" : "Contacto",
      }}>
      <p className="flex items-start gap-3 rounded-xl p-4" style={toneBox("danger")}>
        <AlertTriangle size={19} className="mt-1 flex-shrink-0" aria-hidden />
        <span className="text-muted">
          {isEN
            ? <><strong>Important:</strong> By purchasing on KidStore, you accept this policy.</>
            : <><strong>Importante:</strong> Al comprar en KidStore, aceptas esta pol&iacute;tica.</>}
        </span>
      </p>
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
        <Chips items={["PayPal", "Binance Pay"]}/>
      </Section>

      {/* 3. Other methods */}
      <Section icon={<CreditCard size={18}/>} title={isEN ? "3. Other payment methods" : "3. Otros métodos de pago"}>
        <P>
          {isEN
            ? <>Payments via <strong>Yape, Plin, BCP, Interbank</strong> and <strong>BBVA</strong> are <strong>non-refundable</strong> once the product has been delivered, unless the mistake is ours. If the payment has not yet been approved by our team, you can request cancellation.</>
            : <>Los pagos por <strong>Yape, Plin, BCP, Interbank</strong> y <strong>BBVA</strong> <strong>no son reembolsables</strong> una vez que el producto ha sido entregado, salvo que el error sea nuestro. Si el pago a&uacute;n no ha sido aprobado por nuestro equipo, puedes solicitar la cancelaci&oacute;n.</>}
        </P>
        <Chips items={["Yape", "Plin", "BCP", "Interbank", "BBVA"]}/>
      </Section>

      {/* 4. Money back (or credit) */}
      <Section icon={<Coins size={18}/>} title={isEN ? "4. How we refund you" : "4. Cómo te devolvemos"}>
        <P>
          {isEN
            ? <>We return <strong>what you paid for whatever wasn&rsquo;t delivered</strong>, through the payment method you used or another one we agree on with you. You&rsquo;ll see the refund on your order page and get an email. If you prefer, you can take <strong>store credit</strong> to use on KidStore instead: it&rsquo;s your choice, and credit is not redeemable for cash.</>
            : <>Te devolvemos <strong>lo que pagaste por lo que no se entreg&oacute;</strong>, por el mismo medio con el que pagaste o por otro que acordemos contigo. Ver&aacute;s la devoluci&oacute;n en la p&aacute;gina de tu pedido y te llegar&aacute; un correo. Si lo prefieres, puedes recibir en su lugar <strong>cr&eacute;dito de tienda</strong> para usar en KidStore: t&uacute; eliges, y ese cr&eacute;dito no es canjeable por dinero.</>}
        </P>
      </Section>

      {/* 5. When we refund — YES */}
      <Section icon={<CheckCircle size={18}/>} title={isEN ? "5. When we refund you" : "5. Cuándo te devolvemos el dinero"} color="ok">
        <Cases Icon={CheckCircle} color="ok" items={(isEN
          ? [
              { label: "Non-delivery",       desc: "We couldn’t complete your order with a retry or an exchange, or they no longer work for you" },
              { label: "Product error",      desc: "We delivered a different item from the one you bought and can’t exchange it, or an exchange no longer works for you" },
              { label: "Duplicate charge",   desc: "You were charged twice for the same order: we return the extra charge" },
              { label: "Prior cancellation", desc: "The order has not yet been processed by our team" },
            ]
          : [
              { label: "No entrega",             desc: "No pudimos completar tu pedido con un reintento o un cambio, o ya no te sirven" },
              { label: "Error de producto",      desc: "Te entregamos un producto distinto al que compraste y no podemos cambiarlo, o el cambio ya no te sirve" },
              { label: "Duplicación de cobro", desc: "Se te cobró dos veces el mismo pedido: te devolvemos el cobro de más" },
              { label: "Cancelación previa",   desc: "El pedido aún no fue procesado por nuestro equipo" },
            ]
        )}/>
      </Section>

      {/* 6. When NOT */}
      <Section icon={<XCircle size={18}/>} title={isEN ? "6. When there is no refund" : "6. Cuándo no hay reembolso"} color="danger">
        <P>
          {isEN
            ? <>Unless the mistake is ours (section 5), there is no refund when:</>
            : <>Salvo que el error sea nuestro (secci&oacute;n 5), no hay reembolso cuando:</>}
        </P>
        <Cases Icon={XCircle} color="danger" items={(isEN
          ? [
              "The order appears as delivered in your game account",
              "You gave us a wrong detail (ID, UID, Zone ID, server, username…) or chose the wrong product, and we already delivered with it",
              "The game developer restricted or sanctioned your account after we delivered",
              "You change your mind once the order has been processed",
              "The product has already been used or consumed in-game",
            ]
          : [
              "El pedido figura como entregado en tu cuenta del juego",
              "Nos diste un dato equivocado (ID, UID, Zone ID, servidor, usuario…) o elegiste otro producto por error, y ya entregamos con eso",
              "El desarrollador del juego restringió o sancionó tu cuenta después de la entrega",
              "Cambias de opinión cuando el pedido ya fue procesado",
              "El producto ya fue usado o consumido dentro del juego",
            ]
        ).map((desc) => ({ desc }))}/>
      </Section>

      {/* 7. Wrong details */}
      <Section icon={<ClipboardCheck size={18}/>} title={isEN ? "7. If you gave us a wrong detail" : "7. Si nos diste un dato equivocado"}>
        <P>
          {isEN
            ? <>We deliver with the details you give us, exactly as you entered them. Check them before paying: KidStore <strong>is not liable</strong> for mistakes in the details you provide.</>
            : <>Entregamos con los datos que nos das, tal como los escribiste. Rev&iacute;salos antes de pagar: KidStore <strong>no se hace responsable</strong> de los errores en los datos que t&uacute; proporcionas.</>}
        </P>
        <Cases items={(isEN
          ? [
              { label: "Not delivered yet", desc: "Message us right away in your order chat and we’ll correct it. Many top-ups are sent as soon as we confirm your payment, and after that they can’t be stopped." },
              { label: "Already delivered", desc: "It can’t be recovered: there is no refund, exchange, store credit or new delivery." },
              { label: "The mistake is ours", desc: "If we deliver to a different account from the one you gave us, a different product, or with a detail you asked us in the chat to correct before we sent it, we take care of it." },
            ]
          : [
              { label: "Aún no se entrega", desc: "Escríbenos de inmediato por el chat de tu pedido y lo corregimos. Muchas recargas se envían apenas confirmamos tu pago, y después ya no se pueden detener." },
              { label: "Ya se entregó", desc: "No se puede recuperar: no corresponde reembolso, cambio, crédito de tienda ni un nuevo envío." },
              { label: "El error es nuestro", desc: "Si entregamos a una cuenta distinta de la que nos diste, un producto distinto, o con un dato que nos pediste corregir por el chat antes de que lo enviáramos, lo resolvemos nosotros." },
            ]
        )}/>
      </Section>

      {/* 8. Notifications */}
      <Section icon={<Bell size={18}/>} title={isEN ? "8. Notifications" : "8. Notificaciones"}>
        <P>
          {isEN
            ? <>You will receive an <strong>email notification</strong> when your payment is approved and another when your order is delivered. You can also follow your order and talk to our team in its chat on <Link href="/mi-pedido">&ldquo;Track my order&rdquo;</Link>.</>
            : <>Recibir&aacute;s una <strong>notificaci&oacute;n por correo</strong> cuando tu pago sea aprobado y otra cuando tu pedido sea entregado. Tambi&eacute;n puedes seguir tu pedido y hablar con nuestro equipo en su chat de <Link href="/mi-pedido">&laquo;Mi pedido&raquo;</Link>.</>}
        </P>
      </Section>

      {/* 9. How to request */}
      <Section icon={<MessageCircle size={18}/>} title={isEN ? "9. How to request a refund" : "9. Cómo solicitar un reembolso"}>
        <P>
          {isEN
            ? <>Write to us first in your <strong>order chat</strong> on <Link href="/mi-pedido">&ldquo;Track my order&rdquo;</Link>: our team already has your order details there. If you can&rsquo;t open it, <Link href="/contact">contact us</Link> through our support channels and include:</>
            : <>Escr&iacute;benos primero por el <strong>chat de tu pedido</strong> en <Link href="/mi-pedido">&laquo;Mi pedido&raquo;</Link>: ah&iacute; nuestro equipo ya tiene los datos de tu pedido. Si no puedes abrirlo, <Link href="/contact">cont&aacute;ctanos</Link> por nuestros canales de soporte e incluye:</>}
        </P>
        <Chips items={(isEN
          ? ["Order number", "Email", "Payment method", "Problem description", "Screenshots"]
          : ["Nº de pedido", "Email", "Método de pago", "Descripción del problema", "Capturas"]
        )}/>
        <P>
          {isEN
            ? <>You can also file a complaint <strong>at any time</strong>, without contacting us first, in our <Link href="/libro-de-reclamaciones">Complaints Book (Libro de Reclamaciones)</Link>. We reply in writing within <strong>15 working days</strong> at most.</>
            : <>Tambi&eacute;n puedes registrar tu reclamo <strong>cuando quieras</strong>, sin necesidad de escribirnos antes, en nuestro <Link href="/libro-de-reclamaciones">Libro de Reclamaciones</Link>. Te respondemos por escrito en un m&aacute;ximo de <strong>15 d&iacute;as h&aacute;biles</strong>.</>}
        </P>
      </Section>
    </LegalPage>
  );
}
