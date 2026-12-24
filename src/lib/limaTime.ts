import { chatDay } from "./orderChat";

/** Hora de Lima. El «a. m.» no se separa de su hora al partir la línea. */
export const lima = (t: string | number, o: Intl.DateTimeFormatOptions) =>
  new Date(t).toLocaleString("es-PE", { timeZone: "America/Lima", ...o }).replace(/(\d)\s([ap])\.\s?m\./, "$1\u00a0$2.\u00a0m.");
export const dateTime = (t: string | number) => lima(t, { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
export const time = (t: string | number) => lima(t, { hour: "numeric", minute: "2-digit" });
/** «hoy, 2:08 a. m.», «lun. 21 dic., 9:15 p. m.» */
export const when = (iso: string, now?: number) => `${chatDay(iso, false, now).replace(/^(Hoy|Ayer)$/, (d) => d.toLowerCase())}, ${time(iso)}`;
