// Monedas de TikTok en el panel: de quién es el turno en cada paso y cómo se dice. Las reglas (qué enlace, qué usuario y
// cuánto vale el QR) están en lib/tiktok.ts.
import { TIKTOK_CODE_KEEP_SECONDS, TIKTOK_CODE_SECONDS, TIKTOK_QR_SECONDS, TIKTOK_READY_SECONDS, tiktokCoins, type TiktokState, tiktokUser } from "@/lib/tiktok";
import type { ChatMessage } from "@/lib/orderChat";
import type { Tone } from "@/lib/tones";

/** `late`: tocó «Estoy listo» y pasaron los 15 minutos sin que le llegara un QR. En el chat llega como «start» con su `id` (tiene
 *  que volver a tocarlo) y en la lista de pedidos, como «late». Él cree que sigue esperando: nos toca escribirle. */
export type TiktokStep = TiktokState["step"] | "late";
/** `until`: hasta cuándo valen el QR o su «Estoy listo», con el reloj de este equipo (el del servidor puede ir distinto). */
export type TiktokLive = Omit<TiktokState, "step"> & { step: TiktokStep; until?: number };

/** ¿Faltan cargar monedas? (las que ya se marcaron con «Ya lo entregué», no) */
export const isTiktok = (o: { items: { slug?: string; done?: boolean }[] }) => o.items.some((i) => !i.done && tiktokCoins(i.slug ?? "") > 0);

/** El usuario del pedido, sin la @ («» si falta o no puede ser uno). */
export const tiktokUserOf = (o: { items: { slug?: string; details?: Record<string, string> | null }[] }) =>
  tiktokUser(o.items.find((i) => tiktokCoins(i.slug ?? "") > 0)?.details?.gameName) ?? "";

/** El paso que manda el servidor, solo si es uno de los que conocemos. */
export const tiktokStepOf = (v: unknown): TiktokStep | null => (typeof v === "string" && Object.hasOwn(TIKTOK_TAG, v) ? v as TiktokStep : null);

export function tiktokLive(t: TiktokState | null | undefined, now = Date.now()): TiktokLive | null {
  if (!t || !tiktokStepOf(t.step)) return null;
  if (t.step === "start" && t.id) return { ...t, step: "late" };
  return t.left == null ? t : { ...t, until: now + Math.max(0, t.left) * 1000 };
}
/** El paso ahora mismo: entre una respuesta y la siguiente (hasta 25 s) el QR, el «Estoy listo» y la casilla del código se vencen solos. */
export const stepNow = (t: TiktokLive, now: number): TiktokStep =>
  t.until == null || t.until > now ? t.step : t.step === "qr" ? "expired" : t.step === "waiting" ? "late" : t.step === "code" ? (t.inside ? "open" : "again") : t.step;
/** ¿Le escribió el equipo cuando ya había vencido su «Estoy listo» (mensaje `id`)? Igual en el back (lib/tiktokSteps.js): uno de antes
 *  («dame 5 minutos») no cuenta. */
export function wroteAfter(messages: Pick<ChatMessage, "id" | "at" | "from" | "kind" | "auto">[], id: number): boolean {
  const ready = messages.find((m) => m.id === id), end = ready ? Date.parse(ready.at) + TIKTOK_READY_SECONDS * 1000 : Infinity;
  return messages.some((m) => m.from === "admin" && !m.auto && (m.kind === "text" || m.kind === "image") && Date.parse(m.at) > end);
}
/** Segundos que quedan, nunca más de lo que dura. */
export const leftNow = (t: TiktokLive, now: number) =>
  Math.min(t.step === "qr" ? TIKTOK_QR_SECONDS : t.step === "code" ? TIKTOK_CODE_SECONDS : t.step === "code_sent" ? TIKTOK_CODE_KEEP_SECONDS : TIKTOK_READY_SECONDS, Math.max(0, Math.ceil(((t.until ?? now) - now) / 1000)));

/** Etiqueta de las listas (chats y pedidos). */
export const TIKTOK_TAG: Record<TiktokStep, { text: string; title: string; tone: Tone }> = {
  start:    { text: "Falta «Estoy listo»", title: "Le toca al cliente: tocar «Estoy listo» en la página de su pedido", tone: "gray" },
  late:     { text: "Se le pasó el tiempo", title: "Te toca a ti: su «Estoy listo» se venció sin que le llegara un QR. Escríbele para que lo toque otra vez", tone: "warn" },
  again:    { text: "Falta «Estoy listo»", title: "Hace falta otro QR. Le toca al cliente: volver a tocar «Estoy listo»", tone: "gray" },
  waiting:  { text: "Enviar QR", title: "Te toca a ti: el cliente está listo y espera el QR de TikTok", tone: "warn" },
  qr:       { text: "Con el QR", title: "Le toca al cliente: tiene el QR en pantalla y falta que lo apruebe", tone: "info" },
  expired:  { text: "QR vencido", title: "Le toca al cliente: el QR se le venció y tiene que pedir otro", tone: "gray" },
  approved: { text: "Ya aprobó", title: "Te toca a ti: dice que ya aprobó el QR, comprueba qué cuenta se abrió", tone: "warn" },
  code:     { text: "Falta su código", title: "Le toca al cliente: escribir en la página de su pedido el código que le mandó TikTok", tone: "info" },
  code_sent: { text: "Poner su código", title: "Te toca a ti: escribió el código de TikTok. Dura 5 minutos: ponlo o, si ya se borró, pídele otro", tone: "warn" },
  open:     { text: "Cargar monedas", title: "Te toca a ti: recarga, captura el @ y el saldo, quita tu tarjeta, cierra la sesión y márcalo Entregado", tone: "info" },
};
/** Lo que nos toca hacer en ese paso (razones de panel/waiting.ts); null = le toca al cliente. */
export const tiktokTurn = (step: TiktokStep): "qr" | "aprobo" | "clave" | "tarde" | "entregar" | null =>
  step === "waiting" ? "qr" : step === "late" ? "tarde" : step === "approved" ? "aprobo" : step === "code_sent" ? "clave" : step === "open" ? "entregar" : null;
/** Pasos en los que se le puede mandar un QR (el servidor comprueba además que siga listo). */
export const canSendQr = (step?: TiktokStep | null) => step === "waiting" || step === "qr" || step === "expired";
/** ¿Estamos dentro de su cuenta? Según la lista de pedidos, que solo trae el paso y si seguimos dentro. */
export const insideTiktok = (o: { status: string; tiktokStep?: TiktokStep | null; tiktokInside?: boolean }) => o.status === "procesando" && (!!o.tiktokInside || o.tiktokStep === "open");

/** Aviso nuevo del panel al pasar a un paso que nos toca. */
export const tiktokNews = (step: TiktokStep | null | undefined, before: TiktokStep | null | undefined): string | null =>
  step === before ? null : step === "waiting" ? "está listo: mándale el QR de TikTok" : step === "approved" ? "dice que ya aprobó el QR de TikTok"
    : step === "code_sent" ? "ya escribió el código de TikTok: ponlo antes de que venza" : null;

export const NO_QR = "No veo ningún QR en esa imagen. En tu ventana de TikTok, haz clic derecho en el QR → Copiar imagen, y pégala aquí.";
export const BAD_USER = "Ese no es un usuario de TikTok: va sin espacios, solo con letras, números, puntos y guiones bajos. No se cambió.";
export const OTHER_QR = "Ese QR no es el de iniciar sesión en TikTok. Ábrelo en tiktok.com/login/qrcode y captura ese.";
/** Por el chat quedaría guardado y lo abriría cualquiera que vea la conversación. */
export const QR_IN_CHAT = "Esa imagen es el QR para entrar a TikTok y no se manda por el chat.";
/** Por qué no salió (`status` 0: sin conexión · `late`: no contestó a tiempo). `retry`: el mismo QR todavía puede servir. */
export function tiktokError(r: { status: number; late?: boolean; code?: unknown; error?: unknown }, action: "qr" | "code" | "open" | "again" | "user"): { text: string; retry?: boolean } {
  const said = typeof r.error === "string" ? r.error : "", qr = action === "qr";
  if (r.late) return { text: qr ? "No hubo respuesta a tiempo: no sabemos si el QR le llegó. Mira arriba en qué paso está antes de mandar otro." : "No hubo respuesta a tiempo: no sabemos si se guardó. Mira en qué paso está antes de repetirlo." };
  if (!r.status) return { text: qr ? "Sin conexión: el QR no salió. Reintenta apenas vuelva la señal; si pasa más de un minuto, captura uno nuevo." : "Sin conexión: no se guardó. Inténtalo de nuevo.", retry: true };
  switch (r.code) {
    case "NOT_READY": return { text: "Ya no está esperando un QR: pasó mucho rato desde que tocó «Estoy listo». Pídele que lo toque otra vez y captura uno nuevo." };
    case "NO_QR_YET": case "CODE_LIMIT": return { text: said || "Ahora no se le puede pedir un código." };
    case "QR_BUSY": return { text: said || "Otro pedido tiene un QR de TikTok en pantalla ahora mismo. Espera a que lo apruebe o se venza.", retry: true };
    case "STEP_CHANGED": return { text: "El pedido acaba de cambiar de paso y no se hizo nada. Mira en qué quedó antes de seguir.", retry: qr };
    case "TOTP_NEEDED": return { text: `${said || "Para mandar un QR de TikTok, primero enciende el código de 6 cifras en Seguridad"}.`.replace(/\.\.$/, ".") };
    case "BAD_QR": return { text: OTHER_QR };
    case "BAD_USER": return { text: BAD_USER };
    default: return { text: said || `No se pudo ${qr ? "mandar el QR" : "guardar"} (error ${r.status}). Inténtalo de nuevo.`, retry: true };
  }
}

/** Minutos y segundos: «1:05». */
export const clock = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
/** Lo que hay que mirar en el banco antes de confirmar: aquí la recarga no se puede deshacer. */
export const SAW_MONEY = "Vi el dinero en mi app del banco o Yape";
/** Si el pedido se corta a medias, en su cuenta no puede quedar la sesión abierta ni una tarjeta nuestra. Cuando ya se marcó que
 *  se entró (paso «open») hay que confirmarlo: el servidor lo exige (409 TIKTOK_CLOSE). */
export const CLOSE_TIKTOK = "Si entraste a su cuenta de TikTok, quita tu tarjeta y cierra la sesión antes de seguir.";
export const CLOSED_TIKTOK = "Quité mi tarjeta y cerré la sesión";
