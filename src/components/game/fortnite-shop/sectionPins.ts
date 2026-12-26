// Qué fondo manda cuando no toca la rotación de siempre (sectionMeta.ts → sectionBackground).
// Los archivos son los de src/assets/secciones tal como quedan tras `npm run fondos` (sin tildes; AVIF → WebP).

/** Fondo fijo para un día de la tienda: «que hoy salgan los fondos que acabo de subir».
 *  Archivo → fecha de la tienda en UTC (rota a las 00:00 UTC = 19:00 de Lima). Ese día la sección usa ese fondo aunque
 *  tenga varias variantes; los demás días rota como siempre. Las fechas pasadas no hacen nada: se pueden borrar. */
export const SECTION_PINS: Record<string, string> = {};

/** Fortnite viste casi toda la tienda con un mismo fondo (Navidad 2026) y lo marca en el id de cada sección:
 *  «KPop1XmasTakeover», «WF122626Xmas». Esas secciones usan ese fondo y ningún otro, también las que lleguen después sin
 *  imagen propia. Las que no llevan la marca (y todas, cuando Fortnite la quite) siguen con los suyos, y ahí los de esta
 *  temporada no salen. */
export const TAKEOVER = {
  id: /xmas/i,
  /** El fondo de esas secciones. Sus copias con otro nombre («Drake.jpg», «Marvel 5.jpg»…) cuentan como el mismo. */
  file: "Festival de invierno.jpg",
  /** «Lo más vendido» lleva el suyo mientras dure, tenga o no la marca. */
  best: "LO MAS VENDIDO DE HOY 2.jpg",
};
