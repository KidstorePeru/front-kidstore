// Fondo fijo para un día de la tienda: «que hoy salgan los fondos que acabo de subir».
// Clave: archivo de src/assets/secciones tal como queda tras `npm run fondos` (sin tildes; AVIF → WebP).
// Valor: fecha de la tienda en UTC (rota a las 00:00 UTC = 19:00 de Lima). Ese día la sección usa ese
// fondo aunque tenga varias variantes; los demás días rota como siempre. Las fechas pasadas no hacen
// nada (se pueden borrar cuando se quiera).
export const SECTION_PINS: Record<string, string> = {
  // 21 dic 2026: fondos nuevos de la tienda de ese día
  "Autobus de combate.webp": "2026-12-21",
  "CARS.webp": "2026-12-21",
  "Diviertete 3.webp": "2026-12-21",
  "Drake.webp": "2026-12-21",
  "Dune Parte tres.webp": "2026-12-21",
  "El escuadron de companeros 2.webp": "2026-12-21",
  "Festival de invierno.webp": "2026-12-21",
  "FNCS 3.webp": "2026-12-21",
  "Ford Focus RS.webp": "2026-12-21",
  "Gestos emblematicos 2.webp": "2026-12-21",
  "Hatsune Miku 3.webp": "2026-12-21",
  "Kung Fu Panda.webp": "2026-12-21",
  "Look del dia 5.webp": "2026-12-21",
  "Marvel 4.jpg": "2026-12-21",
  "MrBeast.webp": "2026-12-21",
  "No te preocupes 7.webp": "2026-12-21",
  "Padre de familia.webp": "2026-12-21",
  "Post Malone.webp": "2026-12-21",
  "Reanimal.webp": "2026-12-21",
  "Ripper.webp": "2026-12-21",
  "TFUE.jpg": "2026-12-21",
  "The Elf on the Shelf.webp": "2026-12-21",
  "Tienda de papeles.webp": "2026-12-21",
};
