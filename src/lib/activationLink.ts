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

/** El link vale 24 horas desde que se le envió. */
export const linkExpired = (sentAt: string, now: number) => now - Date.parse(sentAt) >= 24 * 3_600_000;

/** Pasos que ve el cliente en la tarjeta del link (datos del proveedor; iguales en back lib/chatAuto.js → NITRO). */
export const NITRO_STEPS = {
  ES: [
    "Toca «Activar mi Nitro» (o abre el link) e inicia sesión con tu cuenta de Discord.",
    "Agrega un método de pago activo: Discord te cobra 0.99 US$ y te los reembolsa de inmediato.",
    "¡Listo! Disfruta 3 meses de Discord Nitro.",
  ],
  EN: [
    "Tap \"Activate my Nitro\" (or open the link) and sign in with your Discord account.",
    "Add an active payment method: Discord charges US$0.99 and refunds it right away.",
    "Done! Enjoy 3 months of Discord Nitro.",
  ],
} as const;

/** Condiciones de la prueba (tarjeta del link). La primera es la urgente: se muestra destacada. */
export const NITRO_RULES = {
  ES: [
    "El link vale 24 horas: actívalo apenas lo recibas.",
    "Tu cuenta debe tener al menos 1 mes de creada y nunca haber tenido una suscripción activa de Nitro.",
    "Solo se puede activar una vez por dirección IP o método de pago.",
    "Al terminar los 3 meses, Discord lo renueva a su precio normal. Si no quieres seguir, cancela antes en Ajustes de Discord.",
  ],
  EN: [
    "The link is valid for 24 hours: activate it as soon as you get it.",
    "Your account must be at least 1 month old and must never have had an active Nitro subscription.",
    "It can only be activated once per IP address or payment method.",
    "When the 3 months end, Discord renews it at its regular price. If you don't want to continue, cancel before then in Discord Settings.",
  ],
} as const;
