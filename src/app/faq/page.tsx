"use client";

import { useState } from "react";
import Link from "next/link";
import Navbar from "@/components/layout/Navbar";
import Footer from "@/components/layout/Footer";
import { usePreferences } from "@/context/PreferencesContext";
import { useVisibility } from "@/context/VisibilityContext";
import { gameKey } from "@/config/visibility";
import { games } from "@/data";
import {
  HelpCircle, ChevronDown, MessageCircle, ArrowRight,
  Clock, CreditCard, Gamepad2, Coins, ShoppingCart,
  UserCheck, Package, RefreshCw, Headphones,
  Zap, Shield, Search, PackageSearch, AlertCircle,
} from "lucide-react";
import { SeasonSky } from "@/seasons/decor";

interface FaqItem {
  icon: React.ReactNode;
  q: string;
  a: string;
  category: string;
}

/* Qué vendemos de cada juego. La lista de la FAQ muestra solo los juegos visibles en la tienda.
   Rocket League no está (oculto en producción): si vuelve a venderse, añadir aquí su línea. */
const GAME_LINES: { slug: string; es: string; en: string }[] = [
  { slug: "fortnite",           es: "Fortnite (Pavos, paquetes, pases, Club y regalos de la tienda)", en: "Fortnite (V-Bucks, bundles, passes, Crew and Item Shop gifts)" },
  { slug: "roblox",             es: "Roblox (Robux, Roblox Plus)",                            en: "Roblox (Robux, Roblox Plus)" },
  { slug: "genshin-impact",     es: "Genshin Impact (Cristales Génesis, Crononúcleos, Welkin)", en: "Genshin Impact (Genesis Crystals, Chronal Nexus, Welkin)" },
  { slug: "honkai-star-rail",   es: "Honkai: Star Rail (Esquirlas Oníricas, Pase del Expreso)", en: "Honkai: Star Rail (Oneiric Shards, Express Supply Pass)" },
  { slug: "zenless-zone-zero",  es: "Zenless Zone Zero (Fotogramas, Inter-Knot Membership)",   en: "Zenless Zone Zero (Monochrome, Inter-Knot Membership)" },
  { slug: "wuthering-waves",    es: "Wuthering Waves (Lunita, Suscripción Mensual)",          en: "Wuthering Waves (Lunite, Monthly Subscription)" },
  { slug: "marvel-rivals",      es: "Marvel Rivals (Lattices)",                               en: "Marvel Rivals (Lattices)" },
  { slug: "wild-rift",          es: "Wild Rift (Wild Cores, paquetes)",                       en: "Wild Rift (Wild Cores, bundles)" },
  { slug: "pokemon-go",         es: "Pokémon GO (Pokémonedas, pases, entradas)",              en: "Pokémon GO (PokéCoins, passes, tickets)" },
  { slug: "honor-of-kings",     es: "Honor of Kings (Tokens)",                                en: "Honor of Kings (Tokens)" },
  { slug: "free-fire",          es: "Free Fire (Diamantes, Pase Booyah, tarjetas semanal y mensual)", en: "Free Fire (Diamonds, Booyah Pass, weekly and monthly memberships)" },
  { slug: "blood-strike",       es: "Blood Strike (Oro)",                                     en: "Blood Strike (Gold)" },
  { slug: "mobile-legends",     es: "Mobile Legends (Diamantes, Pase Semanal)",               en: "Mobile Legends (Diamonds, Weekly Pass)" },
  { slug: "stumble-guys",       es: "Stumble Guys (Gemas)",                                   en: "Stumble Guys (Gems)" },
  { slug: "team-fight-tactics", es: "Teamfight Tactics (TFT Coins)",                          en: "Teamfight Tactics (TFT Coins)" },
  { slug: "discord",            es: "Discord (Nitro, mejoras de servidor)",                   en: "Discord (Nitro, Server Boosts)" },
];

/** Yape, Plin, BCP, Interbank, BBVA, PayPal y Binance Pay. */
const PAYMENT_METHODS = 7;

/* ── Accordion Item ── */
function FaqAccordion({ item }: { item: FaqItem }) {
  const [open, setOpen] = useState(false);

  return (
    <div className="group rounded-2xl overflow-hidden transition-all duration-300"
      style={{
        background: "var(--card)",
        border: `1px solid ${open ? "rgba(124,104,214,0.4)" : "var(--border)"}`,
        boxShadow: open
          ? "0 8px 32px rgba(124,104,214,0.1), 0 0 0 1px rgba(124,104,214,0.05)"
          : "0 2px 8px rgba(0,0,0,0.03)",
      }}>
      <button
        onClick={() => setOpen(!open)}
        className="w-full flex items-center gap-4 px-6 py-5 text-left transition-all"
        aria-expanded={open}>

        {/* Icon box */}
        <div className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 transition-all duration-300"
          style={{
            background: open
              ? "linear-gradient(135deg, rgba(124,104,214,0.15), rgba(124,104,214,0.08))"
              : "var(--surface)",
            border: `1px solid ${open ? "rgba(124,104,214,0.25)" : "var(--border)"}`,
            color: open ? "var(--primary)" : "var(--text-subtle)",
            boxShadow: open ? "0 4px 12px rgba(124,104,214,0.1)" : "none",
          }}>
          {item.icon}
        </div>

        {/* Question */}
        <div className="flex-1 min-w-0">
          <span className="text-sm font-bold leading-snug block" style={{ color: "var(--text)" }}>
            {item.q}
          </span>
        </div>

        {/* Chevron in circle */}
        <div className="w-7 h-7 rounded-full flex items-center justify-center flex-shrink-0 transition-all duration-300"
          style={{
            background: open ? "rgba(124,104,214,0.1)" : "var(--surface)",
            border: `1px solid ${open ? "rgba(124,104,214,0.2)" : "var(--border)"}`,
          }}>
          <ChevronDown size={14}
            className="transition-transform duration-300"
            style={{
              color: open ? "var(--primary)" : "var(--text-subtle)",
              transform: open ? "rotate(180deg)" : "rotate(0deg)",
            }}/>
        </div>
      </button>

      {/* Answer: filas de grid 0fr → 1fr (sin altura máxima, así no se corta en el celular) */}
      <div className="grid transition-all duration-300"
        style={{ gridTemplateRows: open ? "1fr" : "0fr", opacity: open ? 1 : 0 }}>
        <div className="overflow-hidden min-h-0">
        <div className="px-6 pb-6 pt-0">
          <div className="ml-14 rounded-xl p-5 relative overflow-hidden"
            style={{
              background: "linear-gradient(135deg, var(--surface), var(--card))",
              border: "1px solid var(--border)",
            }}>
            {/* Subtle corner glow */}
            <div className="absolute -right-8 -top-8 w-24 h-24 rounded-full pointer-events-none"
              style={{ background: "radial-gradient(circle,rgba(124,104,214,0.05),transparent 70%)" }}/>
            <p className="text-[13px] leading-[1.8] whitespace-pre-line relative z-10" style={{ color: "var(--text-muted)" }}>
              {item.a}
            </p>
          </div>
        </div>
        </div>
      </div>
    </div>
  );
}

/* ── Page ── */
export default function FaqPage() {
  const { lang } = usePreferences();
  const isEN = lang === "EN";
  const [filter, setFilter] = useState("all");
  const [search, setSearch] = useState("");

  const categories = [
    { id: "all",      label: isEN ? "All"       : "Todas",     icon: <HelpCircle size={13}/> },
    { id: "general",  label: "General",                        icon: <Gamepad2 size={13}/> },
    { id: "payment",  label: isEN ? "Payments"   : "Pagos",    icon: <CreditCard size={13}/> },
    { id: "delivery", label: isEN ? "Delivery"   : "Entrega",  icon: <Package size={13}/> },
    { id: "security", label: isEN ? "Security"   : "Seguridad", icon: <Shield size={13}/> },
  ];

  // Juegos que se ven en la tienda (los ocultos desde el panel no aparecen ni cuentan).
  const { isVisible } = useVisibility();
  const visibleGames = games.filter((g) => isVisible(gameKey(g.slug)));
  const shownLines = GAME_LINES.filter((l) => visibleGames.some((g) => g.slug === l.slug));
  const gameLines = shownLines.map((l) => `\u2022 ${isEN ? l.en : l.es}`).join("\n");

  const faqs: FaqItem[] = [
    {
      icon: <Gamepad2 size={17}/>,
      category: "general",
      q: isEN
        ? "What games and products do you sell?"
        : "\u00bfQu\u00e9 juegos y productos venden?",
      a: isEN
        ? `We sell in-game currency top-ups and digital products for ${shownLines.length} games and platforms:\n\n${gameLines}`
        : `Vendemos recargas de monedas in-game y productos digitales para ${shownLines.length} juegos y plataformas:\n\n${gameLines}`,
    },
    {
      icon: <Clock size={17}/>,
      category: "delivery",
      q: isEN
        ? "How long does delivery take after paying?"
        : "\u00bfCu\u00e1nto tarda la entrega despu\u00e9s de pagar?",
      a: isEN
        ? "Once we verify your payment, delivery takes between 5 minutes and 12 hours depending on the product (most arrive in minutes; Robux via account up to 7 h; Discord up to 12 h; Fortnite passes and shop gifts once you\u2019ve been friends with our bot for 48 h).\n\nWe let you know by email and in your order chat (\u201cTrack my order\u201d)."
        : "Una vez que verificamos tu pago, la entrega toma entre 5 minutos y 12 horas seg\u00fan el producto (la mayor\u00eda en minutos; Robux por cuenta hasta 7 h; Discord hasta 12 h; pases y regalos de Fortnite al cumplir 48 h de amistad con el bot).\n\nTe avisamos por correo y en el chat de \u00abMi pedido\u00bb.",
    },
    {
      icon: <UserCheck size={17}/>,
      category: "delivery",
      q: isEN
        ? "What information do I need to place an order?"
        : "\u00bfQu\u00e9 informaci\u00f3n necesito para hacer un pedido?",
      a: isEN
        ? "It depends on the product:\n\n\u2022 Fortnite passes and Item Shop gifts: your Epic name and adding one of our bots (Epic requires 48 h of friendship before gifting)\n\u2022 Fortnite V-Bucks and bundles: access to your Epic account, sent with the secure button\n\u2022 Fortnite Crew (Global): nothing when you buy it; once we verify your payment you choose a code to activate it yourself at kidstoreperu.net, or we activate it with your Epic account access\n\u2022 Fortnite Crew via Xbox: access to your Xbox account linked to Epic, sent with the secure button\n\u2022 Genshin / Honkai: Star Rail / ZZZ: your HoYoverse account access (secure button), your in-game name and your server\n\u2022 Wuthering Waves: your Kuro account access (secure button), or just your UID and server\n\u2022 Roblox: just your Roblox username (your account must be 18+ with 2-step verification turned on); Robux via account and Roblox Plus also need your account access, and Robux via group need 14 days in our group\n\u2022 Marvel Rivals / Honor of Kings / Free Fire / Blood Strike / Stumble Guys: just your UID or Player ID\n\u2022 Mobile Legends: just your User ID and your Zone ID\n\u2022 Pok\u00e9mon GO: how you sign in and your account access (secure button)\n\u2022 Wild Rift / TFT: how you sign in to the game and your account access (secure button)\n\u2022 Discord: Nitro (1 month and 1 year) needs your account access (secure button); the 3-month Nitro trial doesn\u2019t: we send you an activation link (valid for 24 hours; your account must be at least 1 month old and never have had an active Nitro subscription, you need an active payment method \u2014 Discord charges US$0.99 and refunds it right away \u2014 and it can only be activated once per IP address or payment method); server boosts only need your server\u2019s invite link\n\nNever write your password in messages or forms: account access is sent only with the secure \ud83d\udd12 button in your order chat. Each product page explains exactly what data is needed."
        : "Depende del producto:\n\n\u2022 Pases y regalos de la tienda de Fortnite: tu nombre de Epic y agregar a uno de nuestros bots (Epic exige 48 h de amistad para regalar)\n\u2022 Pavos y paquetes de Fortnite: el acceso a tu cuenta de Epic, con el bot\u00f3n seguro\n\u2022 Club de Fortnite Global: nada al comprarlo; cuando verificamos tu pago eliges un c\u00f3digo para activarlo t\u00fa mismo en kidstoreperu.net, o que lo activemos con el acceso a tu cuenta de Epic\n\u2022 Club de Fortnite v\u00eda Xbox: el acceso a tu cuenta de Xbox vinculada a Epic, con el bot\u00f3n seguro\n\u2022 Genshin / Honkai: Star Rail / ZZZ: el acceso a tu cuenta de HoYoverse (bot\u00f3n seguro), tu nombre en el juego y tu servidor\n\u2022 Wuthering Waves: el acceso a tu cuenta de Kuro (bot\u00f3n seguro), o solo tu UID y servidor\n\u2022 Roblox: solo tu usuario de Roblox (tu cuenta debe ser de 18 a\u00f1os o m\u00e1s y tener activada la verificaci\u00f3n en dos pasos); los Robux v\u00eda cuenta y Roblox Plus necesitan adem\u00e1s el acceso a tu cuenta, y los Robux v\u00eda grupo, 14 d\u00edas en nuestro grupo\n\u2022 Marvel Rivals / Honor of Kings / Free Fire / Blood Strike / Stumble Guys: solo tu UID o ID de jugador\n\u2022 Mobile Legends: solo tu ID y tu Zone ID\n\u2022 Pok\u00e9mon GO: con qu\u00e9 inicias sesi\u00f3n y el acceso a tu cuenta (bot\u00f3n seguro)\n\u2022 Wild Rift / TFT: con qu\u00e9 inicias sesi\u00f3n en el juego y el acceso a tu cuenta (bot\u00f3n seguro)\n\u2022 Discord: el Nitro de 1 mes y de 1 a\u00f1o necesita el acceso a tu cuenta (bot\u00f3n seguro); la prueba de Nitro de 3 meses no: te enviamos un link de activaci\u00f3n (vale 24 horas; tu cuenta debe tener al menos 1 mes de creada y nunca haber tenido una suscripci\u00f3n activa de Nitro, necesitas un m\u00e9todo de pago activo \u2014 Discord te cobra 0.99 US$ y te los reembolsa de inmediato \u2014 y solo se puede activar una vez por direcci\u00f3n IP o m\u00e9todo de pago); las mejoras de servidor, solo el enlace de invitaci\u00f3n de tu servidor\n\nNunca escribas tu contrase\u00f1a en mensajes ni formularios: el acceso a tu cuenta se env\u00eda solo con el bot\u00f3n seguro \ud83d\udd12 del chat de \u00abMi pedido\u00bb. Cada p\u00e1gina de producto explica exactamente qu\u00e9 datos se necesitan.",
    },
    {
      icon: <AlertCircle size={17}/>,
      category: "delivery",
      q: isEN
        ? "What if I enter my ID or another detail wrong?"
        : "\u00bfQu\u00e9 pasa si escribo mal mi ID u otro dato?",
      a: isEN
        ? "We deliver with the details you give us, exactly as you entered them, so check them before paying.\n\n\u2022 Not delivered yet: message us right away in your order chat (\u201cTrack my order\u201d) and we\u2019ll correct it. Many top-ups are sent as soon as we confirm your payment, and after that they can\u2019t be stopped.\n\u2022 Already delivered: a top-up sent to another account can\u2019t be recovered. KidStore isn\u2019t liable for that mistake, and there is no refund, exchange, store credit or new delivery.\n\u2022 The mistake is ours: we take care of it."
        : "Entregamos con los datos que nos das, tal como los escribiste, as\u00ed que rev\u00edsalos antes de pagar.\n\n\u2022 A\u00fan no se entrega: escr\u00edbenos de inmediato por el chat de \u00abMi pedido\u00bb y lo corregimos. Muchas recargas se env\u00edan apenas confirmamos tu pago, y despu\u00e9s ya no se pueden detener.\n\u2022 Ya se entreg\u00f3: una recarga enviada a otra cuenta no se puede recuperar. KidStore no se hace responsable de ese error y no corresponde reembolso, cambio, cr\u00e9dito de tienda ni un nuevo env\u00edo.\n\u2022 El error es nuestro: lo resolvemos nosotros.",
    },
    {
      icon: <CreditCard size={17}/>,
      category: "payment",
      q: isEN
        ? "What payment methods do you accept?"
        : "\u00bfQu\u00e9 m\u00e9todos de pago aceptan?",
      a: isEN
        ? "We accept the following payment methods:\n\n\u2022 Peru: Yape, Plin\n\u2022 Bank transfer: BCP, Interbank, BBVA\n\u2022 International: PayPal, Binance Pay\n\nAfter paying, you upload your payment screenshot on the website and our team verifies it manually. Once approved, we process your order right away."
        : "Aceptamos los siguientes m\u00e9todos de pago:\n\n\u2022 Per\u00fa: Yape, Plin\n\u2022 Transferencia bancaria: BCP, Interbank, BBVA\n\u2022 Internacional: PayPal, Binance Pay\n\nDespu\u00e9s de pagar, subes la captura del pago en la web y nuestro equipo la verifica manualmente. Una vez aprobada, procesamos tu pedido de inmediato.",
    },
    {
      icon: <ShoppingCart size={17}/>,
      category: "general",
      q: isEN
        ? "How does the purchase process work?"
        : "\u00bfC\u00f3mo funciona el proceso de compra?",
      a: isEN
        ? "1. Choose the game and the product, and fill in the details the page asks for (UID, username, server\u2026)\n2. Choose your payment method and pay\n3. Upload your payment screenshot on the website when you finish the purchase\n4. Follow your order on \u201cTrack my order\u201d: you see its status and have a chat with our team (if we need access to your account, you send it there with the secure \ud83d\udd12 button)\n5. You receive your product, and we let you know by email and in the chat"
        : "1. Elige el juego y el producto, y completa los datos que pide la p\u00e1gina (UID, usuario, servidor\u2026)\n2. Elige tu m\u00e9todo de pago y paga\n3. Sube la captura del pago en la web al finalizar la compra\n4. Sigue tu pedido en \u00abMi pedido\u00bb: ves su estado y tienes un chat con nuestro equipo (si necesitamos acceso a tu cuenta, lo env\u00edas ah\u00ed con el bot\u00f3n seguro \ud83d\udd12)\n5. Recibes tu producto y te avisamos por correo y en el chat",
    },
    {
      icon: <PackageSearch size={17}/>,
      category: "delivery",
      q: isEN
        ? "How do I track my order and send the access?"
        : "\u00bfC\u00f3mo sigo mi pedido y env\u00edo el acceso?",
      a: isEN
        ? "When you finish your purchase (after uploading the payment screenshot), your order opens on \u201cTrack my order\u201d. There you see its status at all times and have a chat with our team. We also email you the link and, if you turn on notifications, we let you know about every update.\n\nIf your product needs access to your account, send it only with the secure \ud83d\udd12 button in that chat: it\u2019s encrypted, only our team sees it and it\u2019s deleted when the order ends (within 24 h at most). If you get a verification code, send it in the same chat. Never write your password in a message or a form."
        : "Al terminar tu compra (despu\u00e9s de subir la captura del pago) se abre tu pedido en \u00abMi pedido\u00bb. Ah\u00ed ves su estado en todo momento y tienes un chat con nuestro equipo. Tambi\u00e9n te enviamos el enlace por correo y, si activas las notificaciones, te avisamos de cada cambio.\n\nSi tu producto necesita acceso a tu cuenta, env\u00edalo solo con el bot\u00f3n seguro \ud83d\udd12 de ese chat: va cifrado, solo lo ve nuestro equipo y se borra al terminar el pedido (como m\u00e1ximo en 24 h). Si te llega un c\u00f3digo de verificaci\u00f3n, m\u00e1ndalo por el mismo chat. Nunca escribas tu contrase\u00f1a en un mensaje ni en un formulario.",
    },
    {
      icon: <Shield size={17}/>,
      category: "security",
      q: isEN
        ? "Is it safe to share my account data?"
        : "\u00bfEs seguro compartir mis datos de cuenta?",
      a: isEN
        ? "Yes. Never write your password in messages or forms. If your product needs access to your account, you send it only with the secure \ud83d\udd12 button in your order chat (\u201cTrack my order\u201d): it\u2019s encrypted, only our team sees it and it\u2019s deleted when the order ends (within 24 h at most). We use it only to complete the delivery: we never change passwords, make unauthorized purchases or share your account access with third parties.\n\nWe don\u2019t need access to your account for: Marvel Rivals, Honor of Kings, Free Fire, Blood Strike, Mobile Legends and Stumble Guys (UID or Player ID), Wuthering Waves via UID, Robux with just your username or via group, the 3-month Discord Nitro trial (activation link), Discord server boosts (invite link), and Fortnite passes and Item Shop gifts (sent as a gift from one of our bots)."
        : "S\u00ed. Nunca escribas tu contrase\u00f1a en mensajes ni formularios. Si tu producto necesita acceso a tu cuenta, nos lo env\u00edas solo con el bot\u00f3n seguro \ud83d\udd12 del chat de \u00abMi pedido\u00bb: va cifrado, solo lo ve nuestro equipo y se borra al terminar el pedido (como m\u00e1ximo en 24 h). Lo usamos solo para completar la entrega: nunca cambiamos contrase\u00f1as, hacemos compras no autorizadas ni compartimos el acceso a tu cuenta con terceros.\n\nNo necesitamos acceso a tu cuenta para: Marvel Rivals, Honor of Kings, Free Fire, Blood Strike, Mobile Legends y Stumble Guys (UID o ID de jugador), Wuthering Waves v\u00eda UID, Robux con solo tu usuario o v\u00eda grupo, la prueba de Discord Nitro de 3 meses (link de activaci\u00f3n), mejoras de servidor de Discord (enlace de invitaci\u00f3n) y los pases y regalos de la tienda de Fortnite (se env\u00edan como regalo desde uno de nuestros bots).",
    },
    {
      icon: <RefreshCw size={17}/>,
      category: "payment",
      q: isEN
        ? "Can I request a refund?"
        : "\u00bfPuedo pedir un reembolso?",
      a: isEN
        ? "Due to the digital nature of the products, all purchases are final once delivered. However, if there\u2019s a problem attributable to KidStore (non-delivery, wrong product, duplicate charge), we\u2019ll resolve it with a retry, an exchange or your money back (or store credit, if you prefer).\n\nIf you have a problem with an order, message us first in your order chat (\u201cTrack my order\u201d). If your payment hasn\u2019t been approved yet, you can request a cancellation. See our Refund Policy for full details. You can also file a complaint at any time, without contacting us first, in our Complaints Book (Libro de Reclamaciones), linked at the bottom of every page."
        : "Debido a la naturaleza digital de los productos, todas las compras son finales una vez entregadas. Sin embargo, si hay un problema atribuible a KidStore (no entrega, producto equivocado, cobro duplicado), lo resolveremos con un reintento, un cambio o la devoluci\u00f3n de tu dinero (o cr\u00e9dito en la tienda, si lo prefieres).\n\nSi tienes un problema con un pedido, escr\u00edbenos primero por el chat de \u00abMi pedido\u00bb. Si tu pago a\u00fan no ha sido aprobado, puedes solicitar la cancelaci\u00f3n. Consulta nuestra Pol\u00edtica de Reembolsos para m\u00e1s detalles. Tambi\u00e9n puedes registrar tu reclamo cuando quieras, sin necesidad de escribirnos antes, en nuestro Libro de Reclamaciones, enlazado al final de cada p\u00e1gina.",
    },
    {
      icon: <Coins size={17}/>,
      category: "payment",
      q: isEN
        ? "Are the prices in Peruvian Soles (PEN)?"
        : "\u00bfLos precios est\u00e1n en Soles peruanos (PEN)?",
      a: isEN
        ? "Yes, all base prices are in Peruvian Soles (S/). You can also see them in US dollars (USD) with the currency selector in the navbar; the conversion uses the daily exchange rate.\n\nPayPal and Binance Pay payments are charged in USD: PayPal adds a surcharge for paying in dollars plus its fee (5.4% + US$0.30), and Binance Pay a 3% fee. You\u2019ll see the exact amount in the summary before paying."
        : "S\u00ed, todos los precios base est\u00e1n en Soles peruanos (S/). Tambi\u00e9n puedes verlos en d\u00f3lares (USD) con el selector de moneda de la barra de navegaci\u00f3n; la conversi\u00f3n usa el tipo de cambio del d\u00eda.\n\nLos pagos con PayPal y Binance Pay se cobran en USD: PayPal suma un recargo por pago en d\u00f3lares m\u00e1s su comisi\u00f3n (5.4% + US$0.30) y Binance Pay, una comisi\u00f3n del 3%. El monto exacto lo ves en el resumen antes de pagar.",
    },
    {
      icon: <Headphones size={17}/>,
      category: "general",
      q: isEN
        ? "What are your business hours?"
        : "\u00bfEn qu\u00e9 horario atienden?",
      a: isEN
        ? "Monday to Friday from 9:00 AM to 11:00 PM, and Saturday and Sunday from 2:00 PM to 11:00 PM (Peru time, GMT-5).\n\nYou can order at any time: orders placed outside these hours are saved and handled when we open, and delivery times start counting from then (sometimes we get to them earlier, but we can\u2019t promise it).\n\nIf you already placed an order, message us in your order chat (\u201cTrack my order\u201d). For anything else, you can contact us via WhatsApp, Discord, Instagram, Facebook or TikTok. WhatsApp usually has the fastest response time."
        : "De lunes a viernes de 9:00 a. m. a 11:00 p. m., y s\u00e1bados y domingos de 2:00 p. m. a 11:00 p. m. (hora de Per\u00fa, GMT-5).\n\nPuedes comprar a cualquier hora: los pedidos hechos fuera de este horario quedan registrados y los atendemos al abrir, y el tiempo de entrega cuenta desde ese momento (a veces los atendemos antes, pero no podemos prometerlo).\n\nSi ya hiciste un pedido, escr\u00edbenos por el chat de \u00abMi pedido\u00bb. Para cualquier otra consulta, puedes contactarnos por WhatsApp, Discord, Instagram, Facebook o TikTok. WhatsApp suele tener el tiempo de respuesta m\u00e1s r\u00e1pido.",
    },
  ];

  // Datos estructurados FAQPage: las mismas preguntas y respuestas que se ven en la página.
  const faqJsonLd = JSON.stringify({
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faqs.map((f) => ({
      "@type": "Question",
      name: f.q,
      acceptedAnswer: { "@type": "Answer", text: f.a },
    })),
  }).replace(/</g, "\\u003c");

  const filtered = faqs.filter(f => {
    const matchCat = filter === "all" || f.category === filter;
    const matchSearch = !search || f.q.toLowerCase().includes(search.toLowerCase());
    return matchCat && matchSearch;
  });

  return (
    <>
      <Navbar/>
      <main style={{ background: "var(--bg)", minHeight: "100vh" }}>
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: faqJsonLd }} />

        {/* ═══ Hero ═══ */}
        <div className="relative overflow-hidden season-band"
          style={{ background: "var(--brand-panel)" }}>
          <SeasonSky variant="band" />
          {/* Patterns */}
          <div className="absolute inset-0 pointer-events-none"
            style={{ backgroundImage: "radial-gradient(rgba(255,255,255,0.06) 1px,transparent 1px)", backgroundSize: "28px 28px" }}/>
          <div className="absolute -left-32 top-0 w-80 h-80 rounded-full pointer-events-none"
            style={{ background: "radial-gradient(circle,rgba(170,145,255,0.25),transparent 70%)" }}/>
          <div className="absolute -right-20 -bottom-20 w-60 h-60 rounded-full pointer-events-none"
            style={{ background: "radial-gradient(circle,rgba(206,116,58,0.15),transparent 70%)" }}/>

          <div className="max-w-[860px] mx-auto px-4 lg:px-8 py-16 md:py-20 text-center relative z-10">
            <div className="w-16 h-16 rounded-2xl flex items-center justify-center mx-auto mb-6"
              style={{ background: "rgba(255,255,255,0.1)", border: "1px solid rgba(255,255,255,0.15)", backdropFilter: "blur(8px)" }}>
              <HelpCircle size={30} className="text-white"/>
            </div>
            <h1 className="text-3xl md:text-4xl font-bold text-white mb-3 season-title">
              {isEN ? "Frequently Asked Questions" : "Preguntas Frecuentes"}
            </h1>
            <p className="text-sm md:text-base text-white/60 max-w-md mx-auto mb-8">
              {isEN
                ? "Everything you need to know before placing your order"
                : "Todo lo que necesitas saber antes de hacer tu pedido"}
            </p>

            {/* Search bar */}
            <div className="max-w-lg mx-auto relative">
              <Search size={16} className="absolute left-4 top-1/2 -translate-y-1/2 text-white/40"/>
              <input
                type="search"
                aria-label={isEN ? "Search questions" : "Buscar preguntas"}
                placeholder={isEN ? "Search questions..." : "Buscar preguntas..."}
                value={search}
                onChange={e => setSearch(e.target.value)}
                className="w-full pl-11 pr-4 py-3.5 rounded-xl text-sm outline-none text-white placeholder:text-white/30"
                style={{ background: "rgba(255,255,255,0.08)", border: "1px solid rgba(255,255,255,0.12)", backdropFilter: "blur(8px)" }}
              />
            </div>

            {/* Stats */}
            <div className="flex items-center justify-center gap-8 mt-8">
              {[
                { icon: <Zap size={14}/>,       val: String(faqs.length),         label: isEN ? "answers" : "respuestas" },
                { icon: <Gamepad2 size={14}/>,  val: String(visibleGames.length), label: isEN ? "games"   : "juegos" },
                { icon: <CreditCard size={14}/>,val: String(PAYMENT_METHODS),     label: isEN ? "payment methods" : "métodos de pago" },
              ].map(s => (
                <div key={s.label} className="flex items-center gap-2">
                  <span className="text-white/50">{s.icon}</span>
                  <span className="text-sm font-bold text-white">{s.val}</span>
                  <span className="text-xs text-white/40">{s.label}</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* ═══ Content ═══ */}
        <div className="max-w-[860px] mx-auto px-4 lg:px-8 py-10">

          {/* Category filter pills */}
          <div className="flex items-center gap-2 flex-wrap mb-8 -mt-6 relative z-20 justify-center">
            {categories.map(cat => (
              <button key={cat.id}
                onClick={() => setFilter(cat.id)}
                className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition-all duration-200 hover:-translate-y-0.5"
                style={{
                  background: filter === cat.id ? "var(--primary)" : "var(--card)",
                  border: `1px solid ${filter === cat.id ? "var(--primary)" : "var(--border)"}`,
                  color: filter === cat.id ? "var(--on-primary)" : "var(--text-muted)",
                  boxShadow: filter === cat.id ? "0 4px 16px rgba(124,104,214,0.25)" : "0 2px 8px rgba(0,0,0,0.04)",
                }}>
                {cat.icon}
                {cat.label}
              </button>
            ))}
          </div>

          {/* FAQ items */}
          <div className="space-y-3 mb-12">
            {filtered.length === 0 ? (
              <div className="text-center py-16 rounded-2xl"
                style={{ background: "var(--card)", border: "1px solid var(--border)" }}>
                <Search size={32} className="mx-auto mb-3" style={{ color: "var(--text-subtle)" }}/>
                <p className="text-sm font-semibold mb-1" style={{ color: "var(--text)" }}>
                  {isEN ? "No results found" : "No se encontraron resultados"}
                </p>
                <p className="text-xs" style={{ color: "var(--text-subtle)" }}>
                  {isEN ? "Try a different search or category" : "Intenta con otra b\u00fasqueda o categor\u00eda"}
                </p>
              </div>
            ) : (
              filtered.map((faq, i) => (
                <FaqAccordion key={i} item={faq}/>
              ))
            )}
          </div>

          {/* ═══ Contact CTA ═══ */}
          <div className="rounded-2xl p-8 md:p-10 relative overflow-hidden"
            style={{
              background: "linear-gradient(135deg, rgba(124,104,214,0.08), rgba(124,104,214,0.02))",
              border: "1px solid var(--border)",
            }}>
            <div className="absolute -right-16 -top-16 w-48 h-48 rounded-full pointer-events-none"
              style={{ background: "radial-gradient(circle,rgba(124,104,214,0.1),transparent 70%)" }}/>
            <div className="absolute -left-16 -bottom-16 w-40 h-40 rounded-full pointer-events-none"
              style={{ background: "radial-gradient(circle,rgba(206,116,58,0.08),transparent 70%)" }}/>

            <div className="relative z-10 flex flex-col md:flex-row items-center gap-6 md:gap-10">
              <div className="w-16 h-16 rounded-2xl flex items-center justify-center flex-shrink-0"
                style={{ background: "rgba(124,104,214,0.1)", border: "1px solid rgba(124,104,214,0.15)" }}>
                <MessageCircle size={28} style={{ color: "var(--primary)" }}/>
              </div>
              <div className="flex-1 text-center md:text-left">
                <h3 className="text-lg font-bold mb-1" style={{ color: "var(--text)" }}>
                  {isEN ? "Didn\u2019t find what you were looking for?" : "\u00bfNo encontraste lo que buscabas?"}
                </h3>
                <p className="text-sm" style={{ color: "var(--text-muted)" }}>
                  {isEN
                    ? "Our team is ready to help you. Contact us directly."
                    : "Nuestro equipo est\u00e1 listo para ayudarte. Cont\u00e1ctanos directamente."}
                </p>
              </div>
              <Link href="/contact"
                className="inline-flex items-center gap-2 px-7 py-3.5 rounded-xl text-sm font-bold text-[var(--on-primary)] transition-all hover:scale-105 hover:-translate-y-0.5 flex-shrink-0"
                style={{ background: "var(--primary)", boxShadow: "0 4px 24px rgba(124,104,214,0.3)" }}>
                {isEN ? "Contact support" : "Contactar soporte"}
                <ArrowRight size={15}/>
              </Link>
            </div>
          </div>
        </div>
      </main>
      <Footer/>
    </>
  );
}
