// Guarda el pedido en el backend (que además envía los correos: recibo al cliente y aviso al equipo).
import { api } from "@/lib/api";
import type { Paying } from "@/lib/checkoutDraft";
import type { PreparedProof } from "@/lib/paymentProof";
import { isShopGift, PLATFORM_LABELS } from "./itemDetails";
import { paysInUsd, type PaymentId } from "./payment";

/** `status` 0 = no hubo respuesta. */
export interface SaveFail { ok: false; status: number; code?: string; error?: string }
export type SaveResult = { ok: true; token?: string } | SaveFail;

/** El pedido tal como lo espera el servidor. */
export function buildOrder(paying: Paying, proof: PreparedProof | null, lang: string) {
  const { items, contact } = paying;
  const isMarvel = (tabLabel: string) => tabLabel === "Lattices"; // guarda su UID en `user`
  const platform = (id: string) => PLATFORM_LABELS[id] ?? id;

  // Cada producto lleva sus propios datos de cuenta (un pedido puede ser para cuentas distintas).
  const orderItems = items.map(i => {
    const od = i.orderData;
    const details: Record<string, string> = {};
    if (od?.uid) details.uid = od.uid;
    else if (od?.user && isMarvel(i.tabLabel)) details.uid = od.user;
    if (od?.user && isShopGift(i)) details.gameName = od.user; // regalo: usuario de Epic Games
    // Cualquier otro "user" (p. ej. el enlace del Game Pass de Robux): también por producto, así
    // un pedido con dos productos para cuentas distintas no pierde el dato del segundo.
    else if (od?.user && !isMarvel(i.tabLabel)) details.user = od.user;
    if (od?.gameName) details.gameName = od.gameName;
    if (od?.server) details.server = od.server;
    if (od?.link) details.link = od.link;
    if (od?.platform) details.platform = platform(od.platform);
    if (od?.terms) details.terms = od.terms; // aceptó el aviso de TikTok: el servidor lo exige
    return {
      id: i.slug, name: i.name, price: i.price, quantity: i.quantity, image: i.img,
      details: Object.keys(details).length ? details : undefined,
    };
  });

  // Datos del juego a nivel de pedido. Los regalos de la tienda de Fortnite llevan el usuario de Epic Games; el resto de
  // juegos usan "gameAccount" (cuenta/correo del juego).
  const formData: Record<string, string> = { name: contact.name, email: contact.email, phone: contact.phone };
  for (const item of items) {
    const od = item.orderData;
    const isShop = isShopGift(item);
    if (od?.user) {
      if (isMarvel(item.tabLabel)) { if (!formData.uid) formData.uid = od.user; }
      else if (isShop && !formData.epicUser)     formData.epicUser = od.user;
      else if (!isShop && !formData.gameAccount) formData.gameAccount = od.user;
    }
    if (od?.gameName && !formData.gameName)  formData.gameName = od.gameName;
    if (od?.uid && !formData.uid)            formData.uid = od.uid;
    if (od?.server && !formData.server)      formData.server = od.server;
    if (od?.link && !formData.link)          formData.link = od.link;
    // Se guarda el nombre ("Central de Entrenadores Pokémon", "Epic Games"…), no el código interno: así se lee en el panel y los correos.
    // La de un regalo de Fortnite va solo en su línea: la del pedido puede ser de otro juego.
    if (od?.platform && !isShop && !formData.platform)  formData.platform = platform(od.platform);
  }

  return {
    email: contact.email, // con cuenta o sin ella: el backend solo necesita el correo
    order: {
      orderId: Number(paying.number),
      checkoutKey: paying.key,
      total: paying.total,
      currency: paysInUsd(paying.method as PaymentId) ? "USD" : "PEN",
      paymentMethod: paying.method,
      status: "pending",
      lang: lang === "EN" ? "EN" : "ES",
      formData,
      items: orderItems,
      ...(proof ? { proof: { data: proof.data } } : {}),
    },
  };
}

/**
 * Devuelve ok:false si no se pudo: en ese caso NO se vacía el carrito ni se muestra el éxito.
 * Va directo al backend (CORS permite la web): así su límite por IP cuenta la IP del cliente y no la del servidor de
 * Next, que sumaría los pedidos de todos los clientes.
 */
export async function saveOrder(paying: Paying, proof: PreparedProof | null, lang: string): Promise<SaveResult> {
  const body = JSON.stringify(buildOrder(paying, proof, lang));

  // El backend deduplica por (email, orderId) — un reintento tras un guardado
  // que sí entró devuelve 200 y NO crea otra fila. Solo reintentamos ante
  // fallos de red, no ante un 4xx (payload inválido: no se arregla).
  let last: SaveFail = { ok: false, status: 0 };
  for (let attempt = 0; attempt < 3; attempt++) {
    if (attempt > 0) await new Promise(r => setTimeout(r, 1000 * attempt));
    const { data, error, status, code, timedOut } = await api<{ token?: string }>("/orders", { method: "POST", body, timeoutMs: 90_000 });
    if (!error) return { ok: true, token: data?.token ?? undefined };
    last = { ok: false, status, code, error };
    if (status >= 400 && status < 500) break;
    if (timedOut) break; // ya esperó 90 s: que decida el cliente (el número del pedido no cambia al reintentar)
  }
  return last;
}

export interface SaveProblem {
  text: string;
  /** La captura no sirve: hay que elegir otra. */
  badProof?: boolean;
  /** El servidor pide la captura (interruptor del panel encendido hace un momento). */
  needsProof?: boolean;
}

/** Monedas de TikTok: lo que el servidor no acepta. La web lo avisa antes de pagar; aquí llega si cambió algo mientras pagaba. */
const TIKTOK_PROBLEMS: Record<string, readonly [string, string]> = {
  TIKTOK_OFF: ["Las Monedas de TikTok no están disponibles por ahora. Cierra esta ventana y quítalas del carrito.",
    "TikTok Coins aren't available right now. Close this window and remove them from your cart."],
  TIKTOK_ALONE: ["Las Monedas de TikTok van en un pedido aparte. Cierra esta ventana y sepáralas de los demás productos.",
    "TikTok Coins need their own order. Close this window and separate them from the other products."],
  TIKTOK_PEN: ["Las Monedas de TikTok se pagan solo en soles. Cierra esta ventana y elige Yape, Plin o transferencia.",
    "TikTok Coins are paid in soles only. Close this window and choose Yape, Plin or bank transfer."],
  TIKTOK_USER: ["El usuario de TikTok no es válido o hay más de uno en el pedido. Cierra esta ventana, quita las Monedas y agrégalas otra vez con tu usuario.",
    "The TikTok username isn't valid or there's more than one in the order. Close this window, remove the Coins and add them again with your username."],
  TIKTOK_MAX: ["Tu pedido pasa el máximo de Monedas de TikTok. Cierra esta ventana y baja la cantidad.",
    "Your order is over the maximum of TikTok Coins. Close this window and lower the quantity."],
  TIKTOK_TERMS: ["Falta que aceptes las condiciones de las Monedas de TikTok. Cierra esta ventana, quítalas y agrégalas otra vez desde su página.",
    "You still need to accept the TikTok Coins conditions. Close this window, remove them and add them again from their page."],
};

/** Qué pasó y qué tiene que hacer. Casi todos ya pagaron cuando lo leen: nada de «actualiza la página» sin decirles que su
 *  dinero no se perdió. El servidor explica en español lo de la captura; en inglés se traduce aquí. */
export function saveProblem({ status, code, error = "" }: Omit<SaveFail, "ok">, EN: boolean): SaveProblem {
  const paid = EN ? " Already paid? Message us with your screenshot and we'll sort it out." : " ¿Ya pagaste? Escríbenos con tu captura y lo resolvemos.";
  if (status === 429) return { text: EN
    ? "Too many orders came from your connection. Wait a few minutes and press the button again: everything stays here."
    : "Llegaron muchos pedidos seguidos desde tu conexión. Espera unos minutos y pulsa el botón otra vez: aquí se queda todo." };
  if (status === 413 || /demasiado grande/i.test(error)) return { badProof: true, text: EN
    ? "Your screenshot is too heavy. Take a screenshot of your receipt and upload that image."
    : "Tu captura pesa demasiado. Hazle una captura de pantalla a tu comprobante y sube esa imagen." };
  if (code === "PROOF_REQUIRED") return { needsProof: true, text: EN ? "Upload a screenshot of your payment to confirm the order." : error };
  if (code === "BAD_PAYMENT") return { text: (EN ? "That payment method isn't available now. Close this window and choose another one."
    : "Esa forma de pago ya no está disponible. Cierra esta ventana y elige otra.") + paid };
  if (code === "BAD_ITEM") return { text: (EN ? "One product came through with an invalid detail. Close this window, remove it and add it again."
    : "Un producto llegó con un dato que no es válido. Cierra esta ventana, quítalo y agrégalo otra vez.") + paid };
  if (code && TIKTOK_PROBLEMS[code]) return { text: TIKTOK_PROBLEMS[code][EN ? 1 : 0] + paid };
  if (code === "TOTAL_MISMATCH") return { text: (EN ? "The total doesn't match your products. Close this window, refresh the page and check the new total."
    : "El total no cuadra con tus productos. Cierra esta ventana, actualiza la página y revisa el nuevo total.") + paid };
  if (status >= 400 && status < 500) {
    if (/captura|comprobante/i.test(error)) return { badProof: true, text: !EN ? error
      : /pequeña/i.test(error) ? "Your screenshot is too small to read: upload the full image of your payment."
      : /JPG, PNG o WEBP/i.test(error) ? "The payment screenshot must be an image (JPG, PNG or WEBP)."
      : "We couldn't open your screenshot: upload it again or take a new one." };
    if (/e-?mail|correo/i.test(error)) return { text: EN ? "There's something wrong with your email. Close this window and check it: your screenshot stays here."
      : "Hay algo mal en tu correo. Cierra esta ventana y revísalo: tu captura se queda aquí." };
    return { text: (EN ? "Part of your order didn't come through. Close this window, refresh the page and try again."
      : "Una parte de tu pedido no llegó bien. Cierra esta ventana, actualiza la página e inténtalo otra vez.") + paid };
  }
  if (status >= 500) return { text: EN
    ? "Our server couldn't save your order. Wait a moment and press the button again: it won't be duplicated."
    : "Nuestro servidor no pudo guardar tu pedido. Espera un momento y pulsa el botón otra vez: no se duplicará." };
  return { text: EN
    ? "We couldn't confirm that your order got through. Check your connection and press the button again: it won't be duplicated."
    : "No pudimos confirmar que tu pedido llegó. Revisa tu conexión y pulsa el botón otra vez: no se duplicará." };
}
