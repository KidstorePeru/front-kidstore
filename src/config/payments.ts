// Formas de pago que se muestran en la web (portada, pie, fichas y compra), en este orden y con su logo real.
export const PAYMENT_METHODS = [
  { id: "yape",       name: "Yape",        logo: "/pagos/yape.png" },
  { id: "plin",       name: "Plin",        logo: "/pagos/plin.png" },
  { id: "bcp",        name: "BCP",         logo: "/pagos/bcp.png" },
  { id: "interbank",  name: "Interbank",   logo: "/pagos/interbank.png" },
  { id: "bbva",       name: "BBVA",        logo: "/pagos/bbva.png" },
  { id: "paypal",     name: "PayPal",      logo: "/pagos/paypal.png" },
  { id: "binance",    name: "Binance Pay", logo: "/pagos/binance.png" },
] as const;
/** Las que cobran en soles: las únicas para las Monedas de TikTok. */
export const SOLES_METHODS = PAYMENT_METHODS.filter((m) => m.id !== "paypal" && m.id !== "binance");
