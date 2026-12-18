// Prueba de Discord Nitro de 3 meses (dic 2026): se entrega con un link de activación por el chat.
// Mismo formato que el servidor (back-kidstore-main/src/lib/activationLink.js).

export const MAX_ACTIVATION_LINK = 500;

/** La primera dirección https del texto (sin la puntuación final), o null si no hay una válida. */
export function parseActivationLink(text: string): string | null {
  const m = String(text || "").match(/https:\/\/[^\s<>"']+/i);
  if (!m) return null;
  const url = m[0].replace(/[.,;:!?)\]]+$/, "");
  if (url.length > MAX_ACTIVATION_LINK) return null;
  try {
    const u = new URL(url);
    return u.protocol === "https:" && u.hostname.includes(".") ? url : null;
  } catch {
    return null;
  }
}

/** Pasos que ve el cliente en la tarjeta del link. */
export const NITRO_STEPS = {
  ES: [
    "Toca «Activar mi Nitro» e inicia sesión con tu cuenta de Discord.",
    "Acepta el regalo y agrega tu medio de pago: Discord hace un cobro temporal de 1 US$ que luego se reembolsa.",
    "¡Listo! Disfrutas 3 meses de Nitro.",
  ],
  EN: [
    "Tap \"Activate my Nitro\" and sign in with your Discord account.",
    "Accept the gift and add your payment method: Discord places a temporary US$1 charge that is refunded afterwards.",
    "Done! Enjoy 3 months of Nitro.",
  ],
} as const;
