export const es = {
  // ── Product shared ────────────────────────────────────
  product: {
    buyNow:          "Comprar ahora",
    inCart:          "En carrito",
  },

  // ── Cart Drawer ───────────────────────────────────────
  cart: {
    title:         "Carrito de compras",
    empty:         "Tu carrito está vacío",
    clear:         "Vaciar",
    total:         "Total",
    checkout:      "Pagar ahora",
    keepShopping:  "Seguir comprando",
    items:         "producto",
    itemsPlural:   "productos",
    maxOne:        "Los objetos de la tienda de Fortnite se compran de uno en uno.",
    onePerAccount: "Es uno por cuenta. Para otra cuenta, agrégalo desde su página con el otro ID.",
    onePerOrder: "Es uno por cuenta. Para otra cuenta, haz otro pedido.",
  },

  // ── Checkout ──────────────────────────────────────────
  checkout: {
    title:            "Finalizar compra",
    home:             "Inicio",
    shop:             "Tienda",
    orderSummary:     "Resumen del pedido",
    paymentMethod:    "Método de pago",
    name:             "Nombre completo",
    email:            "Correo electrónico",
    phone:            "WhatsApp / Teléfono",
    namePlaceholder:  "Tu nombre",
    emailPlaceholder: "tu@correo.com",
    subtotal:         "Subtotal",
    digitalShipping:  "Envío digital",
    free:             "Gratis",
    total:            "Total a pagar",
    sslNote:          "Cifrado SSL. No vendemos tu información.",
    thankYou:         "¡Gracias por tu compra!",
    gameDataNote:     "Los usamos para tu entrega, tal como los pusiste. Si nos das un dato equivocado y ya entregamos, no se puede recuperar ni reembolsar.",
    sendReceipt:      "Enviar comprobante por WhatsApp",
    backToShop:       "Volver al catálogo",
    status:           "Estado",
    pending:          "Pendiente",
    product:          "producto",
    productsPlural:   "productos",
    feePaypal:        "Comisión PayPal (5.4%)",
    feePaypalFixed:   "Comisión fija PayPal",
    feeBinance:       "Comisión Binance Pay (3%)",
    prefilledNote:    "Datos pre-rellenados desde tu cuenta. Puedes editarlos si lo necesitas.",
    binanceUsePayId:  "Usa el Pay ID o escanea el QR desde la app de Binance.",
    instrYape:        "Envía el pago y adjunta el comprobante al finalizar.",
    instrPlin:        "Escanea el QR con tu app bancaria y adjunta el comprobante.",
    instrTransfer:    "Envía el comprobante con el N° de operación por WhatsApp o Instagram.",
    instrPaypal:      "Envía el pago a nuestra cuenta PayPal y adjunta el comprobante.",
    instrBinance:     "Escanea el QR o usa el Pay ID para enviar el pago por Binance Pay.",
    paypalNote:       "Pago por un producto digital de KidStore para mi cuenta de juego.",
    descYape:         "Paga con Yape y contáctanos por WhatsApp o Messenger.",
    descPlin:         "Paga con Plin y contáctanos por WhatsApp o Messenger.",
    descTransfer:     "Paga con BCP, Interbank y BBVA. Adjunta el comprobante por WhatsApp.",
    descPaypal:       "Paga con PayPal. Se suma un recargo por pago en dólares más la comisión de PayPal (5.4% + US$0.30).",
    descBinance:      "Paga con Binance Pay. Comisión del 3% sobre el total en USD.",
  },

  // ── Wishlist ──────────────────────────────────────────
  wishlist: {
    title:        "Lista de deseos",
    empty:        "Tu lista de deseos está vacía",
    goToShop:     "Explorar juegos",
    noSaved:      "Sin productos guardados",
    savedItem:    "producto guardado",
    savedItems:   "productos guardados",
    clearList:    "Vaciar lista",
  },

  // ── Footer ────────────────────────────────────────────
  footer: {
    tagline:        "Tu tienda de confianza para recargas de videojuegos.",
    store:          "Tienda",
    support:        "Soporte",
    legal:          "Legal",
    copyright:      "KidStore. Todos los derechos reservados.", // el © y el año los pone el Footer
    storeLinks:     ["Todos los juegos", "Fortnite", "Roblox", "Genshin Impact"],
    supportLinks:   ["FAQ", "Contacto", "Cómo comprar", "Seguir mi pedido", "Reseñas de clientes"],
    legalLinks:     ["Términos y Condiciones", "Política de Privacidad", "Política de Reembolsos"],
    contact:        "Contacto",
    complaintsBook: "Libro de Reclamaciones",
    followUs:       "Síguenos",
    paymentMethods: "Métodos de pago",
  },

  // ── Category ─────────────────────────────────────────────
  category: {
    gameAvailable:  "juego disponible en esta categoría",
    gamesAvailable: "juegos disponibles en esta categoría",
    comingSoon:     "Próximamente",
    comingSoonDesc: "Estamos trabajando para agregar juegos de esta categoría.",
  },
};

export type Translations = typeof es;