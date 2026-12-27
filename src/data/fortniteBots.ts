// Cuentas (bots) de KidStore en Epic Games. Para recibir un pase como regalo, el cliente agrega
// cualquiera de ellas como amigo: Epic exige 48 h de amistad antes de poder enviar regalos.
// Si cambia la cantidad: también en admin/quickReplies.ts, admin/AdminGuide.tsx y en el back (chatAuto.js, emails/templates.js).
export const FORTNITE_BOTS = Array.from({ length: 30 }, (_, i) => `KIDSTORE${String(i + 1).padStart(4, "0")}`);
