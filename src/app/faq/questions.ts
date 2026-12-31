// Preguntas frecuentes: las mismas se ven en la página, se buscan y van en los datos para Google (FAQPage).
import {
  AlertCircle, Clock, Coins, CreditCard, Gamepad2, Headphones, PackageSearch, RefreshCw, Shield, ShoppingCart, UserCheck, type LucideIcon,
} from "lucide-react";
import { gameKey, productKey, tabKey } from "@/config/visibility";

export interface Faq {
  Icon: LucideIcon;
  category: "general" | "payment" | "delivery" | "security";
  /** Otras palabras con las que la gente busca esto (no se muestran). */
  keys: string;
  q: string;
  /** Texto: párrafos, listas con «• » y pasos con «1. ». */
  a: string;
}

/* Qué vendemos de cada juego. La lista de la FAQ y su número salen de aquí y muestran solo los juegos visibles en la
   tienda. tests/google.test.mjs comprueba que no falte ninguno del catálogo. */
export const GAME_LINES: { slug: string; es: string; en: string }[] = [
  { slug: "fortnite",           es: "Fortnite (Pavos, paquetes, pases, Club y regalos de la tienda)", en: "Fortnite (V-Bucks, bundles, passes, Crew and Item Shop gifts)" },
  { slug: "roblox",             es: "Roblox (Robux, Roblox Plus)",                            en: "Roblox (Robux, Roblox Plus)" },
  { slug: "genshin-impact",     es: "Genshin Impact (Cristales de Génesis, Crononúcleos, Welkin)", en: "Genshin Impact (Genesis Crystals, Chronal Nexus, Welkin)" },
  { slug: "honkai-star-rail",   es: "Honkai: Star Rail (Esquirlas Oníricas, Pase del Expreso)", en: "Honkai: Star Rail (Oneiric Shards, Express Supply Pass)" },
  { slug: "zenless-zone-zero",  es: "Zenless Zone Zero (Fotogramas, Inter-Knot Membership)",   en: "Zenless Zone Zero (Monochrome, Inter-Knot Membership)" },
  { slug: "wuthering-waves",    es: "Wuthering Waves (Lunita, Suscripción Mensual)",          en: "Wuthering Waves (Lunite, Monthly Subscription)" },
  { slug: "marvel-rivals",      es: "Marvel Rivals (Lattices)",                               en: "Marvel Rivals (Lattices)" },
  { slug: "league-of-legends",  es: "League of Legends (RP, cuentas de LAN y LAS)",           en: "League of Legends (RP, LAN and LAS accounts)" },
  { slug: "brawl-stars",        es: "Brawl Stars (Gemas y Brawl Pass)",                       en: "Brawl Stars (Gems and Brawl Pass)" },
  { slug: "wild-rift",          es: "Wild Rift (Wild Cores, paquetes)",                       en: "Wild Rift (Wild Cores, bundles)" },
  { slug: "pokemon-go",         es: "Pokémon GO (Pokémonedas, pases)",                        en: "Pokémon GO (PokéCoins, passes)" },
  { slug: "honor-of-kings",     es: "Honor of Kings (Tokens)",                                en: "Honor of Kings (Tokens)" },
  { slug: "free-fire",          es: "Free Fire (Diamantes, Pase Booyah, tarjetas semanal y mensual)", en: "Free Fire (Diamonds, Booyah Pass, weekly and monthly memberships)" },
  { slug: "blood-strike",       es: "Blood Strike (Oro)",                                     en: "Blood Strike (Gold)" },
  { slug: "mobile-legends",     es: "Mobile Legends (Diamantes, Pase Semanal)",               en: "Mobile Legends (Diamonds, Weekly Pass)" },
  { slug: "stumble-guys",       es: "Stumble Guys (Gemas)",                                   en: "Stumble Guys (Gems)" },
  { slug: "team-fight-tactics", es: "Teamfight Tactics (TFT Coins)",                          en: "Teamfight Tactics (TFT Coins)" },
  { slug: "discord",            es: "Discord (Nitro, mejoras de servidor)",                   en: "Discord (Nitro, Server Boosts)" },
  { slug: "rocket-league",      es: "Rocket League (Créditos)",                               en: "Rocket League (Credits)" },
  { slug: "tiktok",             es: "TikTok (Monedas, cuentas de Perú)",                     en: "TikTok (Coins, accounts from Peru)" },
];

/** Lo que el panel oculta (juegos, pestañas o productos) no aparece ni cuenta. */
export function faqList(EN: boolean, isVisible: (key: string) => boolean): Faq[] {
  const lines = GAME_LINES.filter((l) => isVisible(gameKey(l.slug)));
  const xbox = isVisible(productKey("fortnite", "club-xbox")), group = isVisible(tabKey("roblox", "grupo"));
  const rocket = isVisible(gameKey("rocket-league")), tiktok = isVisible(gameKey("tiktok"));
  const nitro = isVisible(productKey("discord", "discord-nitro-boost-mensual")) || isVisible(productKey("discord", "discord-nitro-boost-1-ano"));
  const gameLines = lines.map((l) => `• ${EN ? l.en : l.es}`).join("\n");
  return [
  {
    Icon: Gamepad2, category: "general",
    keys: "catálogo lista recargas pavos robux diamantes monedas nitro venden precios catalog list",
    q: EN ? "What games and products do you sell?" : "¿Qué juegos y productos venden?",
    a: EN
      ? `We sell in-game currency top-ups and digital products for ${lines.length} games and platforms:\n\n${gameLines}`
      : `Vendemos recargas de monedas de juegos y productos digitales para ${lines.length} juegos y plataformas:\n\n${gameLines}`,
  },
  {
    Icon: Clock, category: "delivery",
    keys: "cuánto demora demoran tiempo entrega minutos horas rápido cuando llega plazo delivery time how long",
    q: EN ? "How long does delivery take after paying?" : "¿Cuánto tarda la entrega después de pagar?",
    a: EN
      ? "Once we verify your payment, delivery takes between 5 minutes and 12 hours depending on the product (most arrive in minutes; Robux via account up to 7 h; Discord up to 12 h; Fortnite passes and shop gifts once you’ve been friends with our bot for 48 h).\n\nWe let you know by email and in your order chat (“Track my order”)."
      : "Una vez que verificamos tu pago, la entrega toma entre 5 minutos y 12 horas según el producto (la mayoría en minutos; Robux por cuenta hasta 7 h; Discord hasta 12 h; pases y regalos de Fortnite al cumplir 48 h de amistad con el bot).\n\nTe avisamos por correo y en el chat de «Mi pedido».",
  },
  {
    Icon: UserCheck, category: "delivery",
    keys: "datos requisitos id uid usuario servidor epic correo contraseña clave acceso amistad requirements password",
    q: EN ? "What information do I need to place an order?" : "¿Qué información necesito para hacer un pedido?",
    a: EN
      ? `It depends on the product:\n\n• Fortnite passes and Item Shop gifts: your Epic name and adding several of our bots (Epic requires 48 h of friendship before gifting)\n• Fortnite V-Bucks and bundles: access to your Epic account, sent with the secure button\n• Fortnite Crew (Global): nothing when you buy it; once we verify your payment you choose a code to activate it yourself at kidstoreperu.net, or we activate it with your Epic account access${xbox ? "\n• Fortnite Crew via Xbox: access to your Xbox account linked to Epic, sent with the secure button" : ""}\n• Genshin / Honkai: Star Rail / ZZZ: how you sign in, your in-game name, your server and your account access (secure button)\n• Wuthering Waves: your Kuro account access (secure button), or just your UID and server\n• Roblox: just your Roblox username (your account must be 18+ with 2-step verification turned on); Robux via account and Roblox Plus need how you sign in and your account access instead (secure button)${group ? ", and Robux via group need 14 days in our group" : ""}\n• Marvel Rivals / Honor of Kings / Free Fire / Blood Strike / Stumble Guys: just your UID or Player ID\n• Mobile Legends: just your User ID and your Zone ID\n• Pokémon GO: how you sign in and your account access (secure button)\n• League of Legends: your server (LAN or LAS), how you sign in and your account access (secure button)\n• Brawl Stars: your Supercell ID email (secure button) and the code you get when we sign in; no password\n• Wild Rift / TFT: how you sign in to the game and your account access (secure button)${rocket ? "\n• Rocket League: how you sign in to Epic Games and your account access (secure button)" : ""}${tiktok ? "\n• TikTok: your username and your phone with the TikTok app, to approve from it when we load the Coins; no password (accounts from Peru, 18 or older)" : ""}\n• Discord: ${nitro ? "Nitro (1 month and 1 year) needs your account access (secure button); the 3-month Nitro trial doesn’t" : "for the 3-month Nitro trial you don’t give us your account access"}: we send you an activation link (valid for 24 hours; your account must be at least 1 month old and never have had an active Nitro subscription, you need an active payment method — Discord charges US$0.99 and refunds it right away — and it can only be activated once per IP address or payment method; when the 3 months end, Discord renews it at its regular price unless you cancel before then in Discord Settings); server boosts only need your server’s invite link\n\nNever write your password in messages or forms: account access is sent only with the secure button in your order chat. Each product page explains exactly what data is needed.`
      : `Depende del producto:\n\n• Pases y regalos de la tienda de Fortnite: tu nombre de Epic y agregar a varios de nuestros bots (Epic exige 48 h de amistad para regalar)\n• Pavos y paquetes de Fortnite: el acceso a tu cuenta de Epic, con el botón seguro\n• Club de Fortnite Global: nada al comprarlo; cuando verificamos tu pago eliges un código para activarlo tú mismo en kidstoreperu.net, o que lo activemos con el acceso a tu cuenta de Epic${xbox ? "\n• Club de Fortnite vía Xbox: el acceso a tu cuenta de Xbox vinculada a Epic, con el botón seguro" : ""}\n• Genshin / Honkai: Star Rail / ZZZ: con qué inicias sesión, tu nombre en el juego, tu servidor y el acceso a tu cuenta (botón seguro)\n• Wuthering Waves: el acceso a tu cuenta de Kuro (botón seguro), o solo tu UID y servidor\n• Roblox: solo tu usuario de Roblox (tu cuenta debe ser de 18 años o más y tener activada la verificación en dos pasos); los Robux vía cuenta y Roblox Plus necesitan, en cambio, con qué inicias sesión y el acceso a tu cuenta (botón seguro)${group ? ", y los Robux vía grupo, 14 días en nuestro grupo" : ""}\n• Marvel Rivals / Honor of Kings / Free Fire / Blood Strike / Stumble Guys: solo tu UID o ID de jugador\n• Mobile Legends: solo tu ID y tu Zone ID\n• Pokémon GO: con qué inicias sesión y el acceso a tu cuenta (botón seguro)\n• League of Legends: tu servidor (LAN o LAS), con qué inicias sesión y el acceso a tu cuenta (botón seguro)\n• Brawl Stars: el correo de tu Supercell ID (botón seguro) y el código que te llegue cuando entremos; sin contraseña\n• Wild Rift / TFT: con qué inicias sesión en el juego y el acceso a tu cuenta (botón seguro)${rocket ? "\n• Rocket League: con qué inicias sesión en Epic Games y el acceso a tu cuenta (botón seguro)" : ""}${tiktok ? "\n• TikTok: tu usuario y tu celular con la app de TikTok, para aprobar desde ahí cuando carguemos las Monedas; sin contraseña (cuentas de Perú, desde 18 años)" : ""}\n• Discord: ${nitro ? "el Nitro de 1 mes y de 1 año necesita el acceso a tu cuenta (botón seguro); la prueba de Nitro de 3 meses no" : "para la prueba de Nitro de 3 meses no nos das el acceso a tu cuenta"}: te enviamos un link de activación (vale 24 horas; tu cuenta debe tener al menos 1 mes de creada y nunca haber tenido una suscripción activa de Nitro, necesitas un método de pago activo — Discord te cobra 0.99 US$ y te los reembolsa de inmediato — y solo se puede activar una vez por dirección IP o método de pago; al terminar los 3 meses, Discord lo renueva a su precio normal si no lo cancelas antes en Ajustes de Discord); las mejoras de servidor, solo el enlace de invitación de tu servidor\n\nNunca escribas tu contraseña en mensajes ni formularios: el acceso a tu cuenta se envía solo con el botón seguro del chat de «Mi pedido». Cada página de producto explica exactamente qué datos se necesitan.`,
  },
  {
    Icon: AlertCircle, category: "delivery",
    keys: "equivocado equivoqué error corregir cambiar otra cuenta id incorrecto datos malos mistake wrong",
    q: EN ? "What if I enter my ID or another detail wrong?" : "¿Qué pasa si escribo mal mi ID u otro dato?",
    a: EN
      ? "We deliver with the details you give us, exactly as you entered them, so check them before paying.\n\n• Not delivered yet: message us right away in your order chat (“Track my order”) and we’ll correct it. Many top-ups are sent as soon as we confirm your payment, and after that they can’t be stopped.\n• Already delivered: a top-up sent to another account can’t be recovered. KidStore isn’t liable for that mistake, and there is no refund, exchange, store credit or new delivery.\n• The mistake is ours: we take care of it."
      : "Entregamos con los datos que nos das, tal como los escribiste, así que revísalos antes de pagar.\n\n• Aún no se entrega: escríbenos de inmediato por el chat de «Mi pedido» y lo corregimos. Muchas recargas se envían apenas confirmamos tu pago, y después ya no se pueden detener.\n• Ya se entregó: una recarga enviada a otra cuenta no se puede recuperar. KidStore no se hace responsable de ese error y no corresponde reembolso, cambio, crédito de tienda ni un nuevo envío.\n• El error es nuestro: lo resolvemos nosotros.",
  },
  {
    Icon: CreditCard, category: "payment",
    keys: "medios formas pagar pago yape plin transferencia depósito banco tarjeta bcp interbank bbva paypal binance cripto card",
    q: EN ? "What payment methods do you accept?" : "¿Qué métodos de pago aceptan?",
    a: EN
      ? `We accept the following payment methods:\n\n• Peru: Yape, Plin\n• Bank transfer: BCP, Interbank, BBVA\n• International: PayPal, Binance Pay${tiktok ? "\n\nTikTok Coins are paid in soles only: Yape, Plin or bank transfer." : ""}\n\nAfter paying, you upload your payment screenshot on the website and our team verifies it manually. Once approved, we process your order right away.`
      : `Aceptamos los siguientes métodos de pago:\n\n• Perú: Yape, Plin\n• Transferencia bancaria: BCP, Interbank, BBVA\n• Internacional: PayPal, Binance Pay${tiktok ? "\n\nLas Monedas de TikTok se pagan solo en soles: Yape, Plin o transferencia." : ""}\n\nDespués de pagar, subes la captura del pago en la web y nuestro equipo la verifica manualmente. Una vez aprobada, procesamos tu pedido de inmediato.`,
  },
  {
    Icon: ShoppingCart, category: "general",
    keys: "comprar pasos cómo compro comprobante captura voucher constancia buy steps",
    q: EN ? "How does the purchase process work?" : "¿Cómo funciona el proceso de compra?",
    a: EN
      ? "1. Choose the game and the product, and fill in the details the page asks for (UID, username, server…)\n2. Choose your payment method and pay\n3. Upload your payment screenshot on the website when you finish the purchase\n4. Follow your order on “Track my order”: you see its status and have a chat with our team (if we need access to your account, you send it there with the secure button)\n5. You receive your product, and we let you know by email and in the chat"
      : "1. Elige el juego y el producto, y completa los datos que pide la página (UID, usuario, servidor…)\n2. Elige tu método de pago y paga\n3. Sube la captura del pago en la web al finalizar la compra\n4. Sigue tu pedido en «Mi pedido»: ves su estado y tienes un chat con nuestro equipo (si necesitamos acceso a tu cuenta, lo envías ahí con el botón seguro)\n5. Recibes tu producto y te avisamos por correo y en el chat",
  },
  {
    Icon: PackageSearch, category: "delivery",
    keys: "seguimiento estado rastrear chat número de pedido enlace link código dónde está mi pedido track status",
    q: EN ? "How do I track my order and send the access?" : "¿Cómo sigo mi pedido y envío el acceso?",
    a: EN
      ? `When you finish your purchase (after uploading the payment screenshot), your order opens on “Track my order”. There you see its status at all times and have a chat with our team. We also email you the link and, if you turn on notifications, we let you know about every update.\n\nIf your product needs access to your account, send it only with the secure button in that chat: it’s encrypted, only our team sees it and it’s deleted when the order ends (within 24 h at most). If you get a verification code, send it in the same chat.${tiktok ? " For TikTok Coins, codes don’t go in the chat: you type them in the box that shows up on your order page." : ""} Never write your password in a message or a form.`
      : `Al terminar tu compra (después de subir la captura del pago) se abre tu pedido en «Mi pedido». Ahí ves su estado en todo momento y tienes un chat con nuestro equipo. También te enviamos el enlace por correo y, si activas las notificaciones, te avisamos de cada cambio.\n\nSi tu producto necesita acceso a tu cuenta, envíalo solo con el botón seguro de ese chat: va cifrado, solo lo ve nuestro equipo y se borra al terminar el pedido (como máximo en 24 h). Si te llega un código de verificación, mándalo por el mismo chat.${tiktok ? " Con las Monedas de TikTok, los códigos no van en el chat: los escribes en la casilla que te sale en la página de tu pedido." : ""} Nunca escribas tu contraseña en un mensaje ni en un formulario.`,
  },
  {
    Icon: Shield, category: "security",
    keys: "seguro confiable estafa contraseña clave password robo hackeo cuenta privacidad scam safe trust",
    q: EN ? "Is it safe to share my account data?" : "¿Es seguro compartir mis datos de cuenta?",
    a: EN
      ? `Yes. Never write your password in messages or forms. If your product needs access to your account, you send it only with the secure button in your order chat (“Track my order”): it’s encrypted, only our team sees it and it’s deleted when the order ends (within 24 h at most). We use it only to complete the delivery: we never change passwords, make unauthorized purchases or share your account access with third parties.\n\nWe don’t need access to your account for: Marvel Rivals, Honor of Kings, Free Fire, Blood Strike, Mobile Legends and Stumble Guys (UID or Player ID), Wuthering Waves via UID, Robux with just your username${group ? " or via group" : ""}, the 3-month Discord Nitro trial (activation link), Discord server boosts (invite link), and Fortnite passes and Item Shop gifts (sent as a gift from one of our bots).${tiktok ? "\n\nFor TikTok Coins we don’t ask for your password either: you approve from your app and, if TikTok sends you a code, you type it only on your order page. That opens a session on your account, which we close when we’re done. We explain the risks on its page before you buy." : ""}`
      : `Sí. Nunca escribas tu contraseña en mensajes ni formularios. Si tu producto necesita acceso a tu cuenta, nos lo envías solo con el botón seguro del chat de «Mi pedido»: va cifrado, solo lo ve nuestro equipo y se borra al terminar el pedido (como máximo en 24 h). Lo usamos solo para completar la entrega: nunca cambiamos contraseñas, hacemos compras no autorizadas ni compartimos el acceso a tu cuenta con terceros.\n\nNo necesitamos acceso a tu cuenta para: Marvel Rivals, Honor of Kings, Free Fire, Blood Strike, Mobile Legends y Stumble Guys (UID o ID de jugador), Wuthering Waves vía UID, Robux con solo tu usuario${group ? " o vía grupo" : ""}, la prueba de Discord Nitro de 3 meses (link de activación), mejoras de servidor de Discord (enlace de invitación) y los pases y regalos de la tienda de Fortnite (se envían como regalo desde uno de nuestros bots).${tiktok ? "\n\nPara las Monedas de TikTok tampoco te pedimos tu contraseña: apruebas desde tu app y, si TikTok te manda un código, lo escribes solo en la página de tu pedido. Eso abre una sesión en tu cuenta, que cerramos al terminar. En su página te contamos los riesgos antes de comprar." : ""}`,
  },
  {
    Icon: RefreshCw, category: "payment",
    keys: "devolución devolver dinero reembolso reclamo queja cancelar cancelación refund money back complaint",
    q: EN ? "Can I request a refund?" : "¿Puedo pedir un reembolso?",
    a: EN
      ? "Due to the digital nature of the products, all purchases are final once delivered. However, if there’s a problem attributable to KidStore (non-delivery, wrong product, duplicate charge), we’ll resolve it with a retry, an exchange or your money back (or store credit, if you prefer).\n\nIf you have a problem with an order, message us first in your order chat (“Track my order”). If your payment hasn’t been approved yet, you can request a cancellation. See our Refund Policy for full details. You can also file a complaint at any time, without contacting us first, in our Complaints Book (Libro de Reclamaciones), linked at the bottom of every page."
      : "Debido a la naturaleza digital de los productos, todas las compras son finales una vez entregadas. Sin embargo, si hay un problema atribuible a KidStore (no entrega, producto equivocado, cobro duplicado), lo resolveremos con un reintento, un cambio o la devolución de tu dinero (o crédito en la tienda, si lo prefieres).\n\nSi tienes un problema con un pedido, escríbenos primero por el chat de «Mi pedido». Si tu pago aún no ha sido aprobado, puedes solicitar la cancelación. Consulta nuestra Política de Reembolsos para más detalles. También puedes registrar tu reclamo cuando quieras, sin necesidad de escribirnos antes, en nuestro Libro de Reclamaciones, enlazado al final de cada página.",
  },
  {
    Icon: Coins, category: "payment",
    keys: "soles dólares moneda tipo de cambio comisión recargo precio currency fee price",
    q: EN ? "Are the prices in Peruvian Soles (PEN)?" : "¿Los precios están en Soles peruanos (PEN)?",
    a: EN
      ? "Yes, all base prices are in Peruvian Soles (S/). You can also see them in US dollars (USD) with the currency selector in the navbar; the conversion uses the daily exchange rate.\n\nPayPal and Binance Pay payments are charged in USD: PayPal adds a surcharge for paying in dollars plus its fee (5.4% + US$0.30), and Binance Pay a 3% fee. You’ll see the exact amount in the summary before paying."
      : "Sí, todos los precios base están en Soles peruanos (S/). También puedes verlos en dólares (USD) con el selector de moneda de la barra de navegación; la conversión usa el tipo de cambio del día.\n\nLos pagos con PayPal y Binance Pay se cobran en USD: PayPal suma un recargo por pago en dólares más su comisión (5.4% + US$0.30) y Binance Pay, una comisión del 3%. El monto exacto lo ves en el resumen antes de pagar.",
  },
  {
    Icon: Headphones, category: "general",
    keys: "horario hora abierto cerrado domingo sábado atención soporte contacto whatsapp hablar persona hours open support",
    q: EN ? "What are your business hours?" : "¿En qué horario atienden?",
    a: EN
      ? "Monday to Friday from 9:00 AM to 11:00 PM, and Saturday and Sunday from 2:00 PM to 11:00 PM (Peru time, GMT-5).\n\nYou can order at any time: orders placed outside these hours are saved and handled when we open, and delivery times start counting from then (sometimes we get to them earlier, but we can’t promise it).\n\nIf you already placed an order, message us in your order chat (“Track my order”). For anything else, you can contact us via WhatsApp, Discord, Instagram, Facebook or TikTok. WhatsApp usually has the fastest response time."
      : "De lunes a viernes de 9:00 a. m. a 11:00 p. m., y sábados y domingos de 2:00 p. m. a 11:00 p. m. (hora de Perú, GMT-5).\n\nPuedes comprar a cualquier hora: los pedidos hechos fuera de este horario quedan registrados y los atendemos al abrir, y el tiempo de entrega cuenta desde ese momento (a veces los atendemos antes, pero no podemos prometerlo).\n\nSi ya hiciste un pedido, escríbenos por el chat de «Mi pedido». Para cualquier otra consulta, puedes contactarnos por WhatsApp, Discord, Instagram, Facebook o TikTok. WhatsApp suele tener el tiempo de respuesta más rápido.",
  },
  ];
}
