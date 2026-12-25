// Fechas de los regalos de la tienda de Fortnite, en hora de Perú y dichas como se hablan. Igual que limaWhen del back
// (lib/giftRules.js): «en 30 h» deja de ser cierto en cuanto pasa un rato.
import { realNow } from "./clock";

const DAY = 86_400_000, LIMA = 5 * 3_600_000;
const DAYS = {
  ES: ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"],
  EN: ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"],
};
const MONTHS = {
  ES: ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"],
  EN: ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"],
};

/** «hoy a las 3:15 p. m.» · «mañana a la 1:00 a. m.» · «el sábado 26 de diciembre a las 7:00 p. m.» */
export function limaWhen(at: string | number, EN = false, now = realNow()): string {
  const d = new Date(new Date(at).getTime() - LIMA);
  if (Number.isNaN(d.getTime())) return "";
  const days = Math.floor(d.getTime() / DAY) - Math.floor((now - LIMA) / DAY), h = d.getUTCHours(), m = String(d.getUTCMinutes()).padStart(2, "0");
  const hour = `${h % 12 || 12}:${m}\u00a0${EN ? (h < 12 ? "AM" : "PM") : h < 12 ? "a.\u00a0m." : "p.\u00a0m."}`;
  const day = days === 0 ? (EN ? "today" : "hoy") : days === 1 ? (EN ? "tomorrow" : "mañana") : days === -1 ? (EN ? "yesterday" : "ayer")
    : EN ? `on ${DAYS.EN[d.getUTCDay()]}, ${MONTHS.EN[d.getUTCMonth()]} ${d.getUTCDate()}` : `el ${DAYS.ES[d.getUTCDay()]} ${d.getUTCDate()} de ${MONTHS.ES[d.getUTCMonth()]}`;
  return EN ? `${day} at ${hour}` : `${day} ${h % 12 === 1 ? "a la" : "a las"} ${hour}`;
}

/** Punto final de la frase, salvo que ya termine en «p. m.». */
export const dot = (s: string) => (s.endsWith(".") ? s : `${s}.`);
