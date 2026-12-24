// Guarda el pedido en el backend (que además envía los correos: recibo al cliente y aviso al equipo).
import { api } from "@/lib/api";
import type { Paying } from "@/lib/checkoutDraft";
import type { PreparedProof } from "@/lib/paymentProof";
import { isShopGift, PLATFORM_LABELS } from "./itemDetails";
import { paysInUsd, type PaymentId } from "./payment";

export type SaveResult = { ok: true; token?: string } | { ok: false; error?: string; code?: string; proofMissing?: boolean };

/** El pedido tal como lo espera el servidor. */
function buildOrder(paying: Paying, proof: PreparedProof | null, lang: string) {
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
    if (od?.platform && !formData.platform)  formData.platform = platform(od.platform);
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
  for (let attempt = 0; attempt < 3; attempt++) {
    if (attempt > 0) await new Promise(r => setTimeout(r, 1000 * attempt));
    const { data, error, status, code, timedOut } = await api<{ token?: string }>("/orders", { method: "POST", body, timeoutMs: 90_000 });
    if (!error) return { ok: true, token: data?.token ?? undefined };
    if (status >= 400 && status < 500) {
      return { ok: false, error, code, proofMissing: code === "PROOF_REQUIRED" || /captura|comprobante/i.test(error) };
    }
    if (timedOut) break; // ya esperó 90 s: que decida el cliente (el número del pedido no cambia al reintentar)
  }
  return { ok: false };
}

/** El servidor responde en español: en inglés se muestra el mismo aviso traducido. */
export function proofErrorText(msg: string, EN: boolean): string {
  if (!EN || !msg) return msg;
  if (/demasiado grande/i.test(msg)) return "The payment screenshot is too large (max 3 MB).";
  if (/JPG, PNG o WEBP/i.test(msg)) return "The payment screenshot must be an image (JPG, PNG or WEBP).";
  if (/Sube la captura/i.test(msg)) return "Upload a screenshot of your payment to confirm the order.";
  if (/No pudimos guardar tu comprobante/i.test(msg)) return "We couldn't save your screenshot. Try again in a few minutes.";
  return "The payment screenshot isn't valid. Try another image.";
}
