// Fecha y hora de Lima (UTC-5 todo el año) escritas a mano: igual en el servidor y en cualquier navegador
// (Intl cambia los espacios de «p. m.» según la versión y la página no coincidiría al cargar).
const ES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
const EN = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

/** «6 de enero, 7:00 p. m.» · "January 6, 7:00 PM". */
export function limaDateTime(ms: number, english: boolean): string {
  const d = new Date(ms - 5 * 3_600_000);
  const h = d.getUTCHours(), time = `${h % 12 || 12}:${String(d.getUTCMinutes()).padStart(2, "0")}`;
  return english ? `${EN[d.getUTCMonth()]} ${d.getUTCDate()}, ${time} ${h < 12 ? "AM" : "PM"}`
    : `${d.getUTCDate()} de ${ES[d.getUTCMonth()]}, ${time} ${h < 12 ? "a. m." : "p. m."}`;
}
