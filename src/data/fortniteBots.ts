// Cuentas (bots) de KidStore en Epic Games. Para recibir un pase como regalo, el cliente agrega
// cualquiera de ellas como amigo: Epic exige 48 h de amistad antes de poder enviar regalos.
// Si cambia la cantidad: también en admin/quickReplies.ts, admin/AdminGuide.tsx y en el back (chatAuto.js, emails/templates.js).
const range = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => `KIDSTORE${String(from + i).padStart(4, "0")}`);

/** Los agregados el 27 dic 2026. Van primero para que las solicitudes nuevas no sigan cayendo en los mismos de siempre. */
const NEWEST = range(21, 30);
export const FORTNITE_BOTS = [...NEWEST, ...range(1, 20)];

/** El bot que se propone en un pedido: siempre el mismo para ese pedido, y repartidos entre los más nuevos. */
export const suggestedBot = (orderId: string | number) => NEWEST[Number(String(orderId).replace(/\D/g, "").slice(-9)) % NEWEST.length];
