// Cuentas (bots) de KidStore en Epic Games. Para recibir un pase como regalo, el cliente agrega
// cualquiera de ellas como amigo: Epic exige 48 h de amistad antes de poder enviar regalos.
// Para agregar más basta cambiar BOT_COUNT aquí y BOTS en el back (lib/bots.js): los textos toman de ahí el último.
export const BOT_COUNT = 30;
/** Con menos de estos agregados se le recomienda agregar más: cada uno solo envía 5 regalos cada 24 horas. (Igual en el back.) */
export const ENOUGH_BOTS = 5;
const range = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => `KIDSTORE${String(from + i).padStart(4, "0")}`);

/** Los diez últimos. Van primero para que las solicitudes nuevas no sigan cayendo en los mismos de siempre. */
const NEWEST = range(BOT_COUNT - 9, BOT_COUNT);
export const FORTNITE_BOTS = [...NEWEST, ...range(1, BOT_COUNT - 10)];
export const [FIRST_BOT] = range(1, 1);
export const LAST_BOT = NEWEST[NEWEST.length - 1];

/** El bot que se propone en un pedido: siempre el mismo para ese pedido, y repartidos entre los más nuevos. */
export const suggestedBot = (orderId: string | number) => NEWEST[Number(String(orderId).replace(/\D/g, "").slice(-9)) % NEWEST.length];
