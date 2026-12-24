// Lo que el cliente escribe o pega en un campo de la ficha. Con \u{…} a propósito: aquí no queda escrito ningún
// carácter invisible.
export { isBlank } from "@/lib/orderChat";

// Se cuelan al copiar un nombre o un ID y el equipo buscaría otra cosa. Los mismos que quita el servidor (lib/cleanText.js):
// el relleno U+3164 se queda, porque hay nombres de jugador que lo llevan.
const HIDDEN = /[\u0000-\u001F\u007F-\u009F\u00AD\u061C\u180E\u200B\u200C\u200E\u200F\u202A-\u202E\u2060-\u2064\u2066-\u206F\uFEFF\u{E0000}-\u{E007F}]/gu;
export const typed = (v: string) => v.replace(HIDDEN, "");

/** Más largo no se guarda en el pedido. Un enlace puede traer el nombre del pase detrás del número. */
export const MAX_TEXT = 120, MAX_LINK = 300;

/** ID de jugador hecho solo de números (con o sin espacios). */
export const isPlayerId = (v: string) => /^\d{5,20}$/.test(v.replace(/\s/g, ""));
