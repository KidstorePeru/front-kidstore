// Regalos de la tienda de Fortnite, antes de cobrar: ¿le podemos enviar ese objeto a ese jugador? El servidor le pregunta al
// panel de regalos (POST /gift-check). Con los regalos automáticos apagados no dice nada y todo sigue como siempre.
import { api } from "./api";
import { realNow } from "./clock";
import { limaWhen } from "./limaWhen";

/** De qué plataforma es el nombre del jugador, como se guarda en el carrito (checkout/itemDetails: PLATFORM_LABELS). */
export type GiftPlatform = "epic" | "playstation" | "xbox";
export const GIFT_NAMES: { id: GiftPlatform; label: string }[] = [{ id: "epic", label: "Epic Games" }, { id: "playstation", label: "PlayStation" }, { id: "xbox", label: "Xbox" }];
export const giftPlatformOf = (v?: string): GiftPlatform => (/^(psn?\b|play\s?station)/i.test(v ?? "") ? "playstation" : /^(xbl|xbox)/i.test(v ?? "") ? "xbox" : "epic");
export const giftPlatformLabel = (v?: string) => GIFT_NAMES.find((p) => p.id === giftPlatformOf(v))!.label;

/** Los de la amistad salen de Fortnite; «not_found», «ambiguous» y «format» son del nombre; «unavailable_api» = no se pudo preguntar. */
export type GiftStatus = "ready" | "waiting_friendship" | "pending_acceptance" | "not_added" | "unavailable" | "unknown" | "not_found" | "ambiguous" | "format" | "unavailable_api";
export interface GiftVerdict { id: string; name: string; ok: boolean | null; reason?: "gone" | "leaves" | "soon" | "owned" | "coming" | "off"; leavesAt: string | null; from: string | null }
export interface GiftAnswer {
  status: GiftStatus;
  /** Lo que dice el panel de regalos, escrito para el cliente (en español). */
  message?: string;
  readyAt?: string | null;
  accounts?: string[];
  /** Segundos para poder preguntarle otra vez a Fortnite. */
  wait?: number;
  items?: GiftVerdict[];
  /** No hubo respuesta de nuestro servidor: ni siquiera se sabe si se comprueban. */
  offline?: true;
}
export interface GiftGroup { player: string; platform: GiftPlatform; offers: string[] }

/** Un nombre de Fortnite va de 3 a 16 letras; los de PlayStation y Xbox, parecido. Con menos no se pregunta mientras lo
 *  escribe; al comprar sí: quien dice si vale es el servidor. */
export const MIN_NAME = 3;
export const groupKey = (g: GiftGroup) => `${g.platform}|${g.player.trim().toLowerCase()}|${[...g.offers].sort().join()}`;

/** ¿Están encendidos? Lo dice cada respuesta del servidor y vale unos minutos. Con ellos apagados, comprar no espera nada. */
let power: { on: boolean; at: number } | null = null, asking: Promise<void> | null = null;
export const giftsPower = () => (power && Date.now() - power.at < 5 * 60_000 ? power.on : null);
/** Se pregunta sin nombre: contesta enseguida y no gasta el cupo de Fortnite. */
export const learnPower = (): Promise<void> => (giftsPower() !== null ? Promise.resolve() : (asking ??= checkGift({ player: "", platform: "epic", offers: [] }).then(() => {}).finally(() => { asking = null; })));

/** null = los regalos van a mano, como siempre: no hay nada que comprobar. */
export async function checkGift(g: GiftGroup, refresh = false): Promise<GiftAnswer | null> {
  const { data } = await api<{ enabled?: boolean } & Partial<GiftAnswer>>("/gift-check", {
    method: "POST", timeoutMs: 15_000, // el servidor corta a los 14 s la pregunta a tu panel
    body: JSON.stringify({ player: g.player.trim(), platform: g.platform, offers: g.offers.slice(0, 20), ...(refresh ? { refresh: true } : {}) }),
  });
  if (!data) return { status: "unavailable_api", offline: true };
  power = { on: !!data.enabled, at: Date.now() };
  if (!data.enabled) return null;
  return { ...data, status: data.status ?? "unavailable_api" };
}

/** El nombre no sirve: hay que corregirlo antes de pagar. */
export const badName = (a?: GiftAnswer | null) => !!a && ["not_found", "ambiguous", "format"].includes(a.status);
/** Ese objeto no le puede llegar (null = sí, o no se sabe: no se frena la compra). */
export const lateItem = (a: GiftAnswer | null | undefined, id: string) => a?.items?.find((i) => i.id === id && i.ok === false) ?? null;
/** Lo mismo, para el resumen de la compra y para el aviso del botón de pagar. */
export function lateShort(v: GiftVerdict, EN: boolean): string {
  if (v.reason === "off") return EN ? "That account doesn't accept gifts" : "Esa cuenta no acepta regalos";
  return v.reason === "owned" ? (EN ? "Already on that account: remove it to continue" : "Ya está en esa cuenta: quítalo para continuar")
    : v.reason === "coming" ? (EN ? "Already on its way: remove it to continue" : "Ya va en camino: quítalo para continuar")
    : EN ? "It can't reach you in time: remove it to continue" : "No alcanza a llegarte: quítalo para continuar";
}
export const lateBlock = (v: GiftVerdict, name: string, EN: boolean) => `${lateTitle(v, EN, name)} ${v.reason === "off" ? (EN ? "Turn them on and check again, or change the username." : "Actívalos y vuelve a comprobar, o cambia el usuario.") : EN ? "Remove it from your cart to continue." : "Quítalo del carrito para continuar."}`;
/** Le toca agregar una cuenta: no tiene ninguna, o la que agregó está llena y no lo va a aceptar. */
export const needsAdd = (a: Pick<GiftAnswer, "status" | "accounts">) => a.status === "not_added" || (a.status === "pending_acceptance" && !!a.accounts?.length);
/** Preguntó otra vez y no hubo respuesta clara: vale más lo que ya se sabía. Solo cambia lo que él pudo arreglar mientras
 *  tanto (aceptar regalos), si vino; y se le pide un momento antes de volver a pulsar. */
export const keepKnown = (had: GiftAnswer, now: GiftAnswer, asked: boolean): GiftAnswer => ({
  ...had, wait: now.wait ?? (asked ? 15 : undefined), items: had.items?.map((i) => (i.reason === "off" ? now.items?.find((x) => x.id === i.id) ?? i : i)),
});
/** Algo que tiene que saber ANTES de pagar: el regalo no saldrá apenas pague. */
export const mustRead = (a?: GiftAnswer | null) => !!a && ["not_added", "pending_acceptance", "waiting_friendship", "unavailable"].includes(a.status);
/** Ese aviso, si está a la vista ("" = no hay, o lo tapa otro problema), con lo que dice ahora: si cambia, tiene que volver a
 *  leerlo antes de pagar. `ids`: lo que compra para ese jugador. */
export const noticeKey = (a: GiftAnswer | null | undefined, ids: string[]): string => {
  const late = ids.map((id) => lateItem(a, id));
  return !a || !mustRead(a) || late.every(Boolean) || late.some((v) => v?.reason === "off") ? "" : `${a.status}${needsAdd(a) ? "+" : ""}`;
};
/** No se pudo saber: se puede comprar igual, y vale la pena preguntar otra vez. */
export const noAnswer = (a?: Pick<GiftAnswer, "status"> | null) => !!a && ["unknown", "unavailable_api"].includes(a.status);

/** Por qué no sirve el nombre y qué hacer. */
export function nameProblem(a: GiftAnswer, player: string, platform: GiftPlatform, EN: boolean): string {
  const where = giftPlatformLabel(platform);
  if (a.status === "ambiguous") return EN ? "More than one player has that name. Choose where it's from." : "Hay más de un jugador con ese nombre. Elige de qué plataforma es.";
  if (a.status === "format") return EN ? "That can't be a player name. Copy it as it appears in Fortnite." : "Ese no puede ser un nombre de jugador. Cópialo como aparece en Fortnite.";
  return EN ? `We can't find “${player.trim()}” on ${where}. Copy the name as it appears in Fortnite, or choose another platform.`
    : `No encontramos a «${player.trim()}» en ${where}. Copia el nombre como aparece en Fortnite o elige otra plataforma.`;
}

/** Ese objeto no le puede llegar, en pocas palabras. `name`: si hay varios a la vista, cuál. */
export function lateTitle(v: GiftVerdict, EN: boolean, name = ""): string {
  const it = name ? (EN ? `“${name}”` : `«${name}»`) : EN ? "This item" : "Este objeto";
  if (v.reason === "owned") return EN ? `${it} is already on that account.` : `${it} ya está en esa cuenta.`;
  if (v.reason === "coming") return EN ? `${it} is already on its way to that account.` : `${it} ya va en camino a esa cuenta.`;
  if (v.reason === "off") return EN ? "That account doesn't accept gifts." : "Esa cuenta no acepta regalos.";
  return EN ? `${it} can't reach you in time.` : `${it} no alcanza a llegarte.`;
}
/** Por qué ese objeto no le puede llegar. `many`: ese jugador recibe más cosas (cambiar el usuario las movería todas). */
export function lateReason(v: GiftVerdict, EN: boolean, many = false): string {
  if ((v.reason === "owned" || v.reason === "coming") && many) return EN ? "Fortnite only lets you have it once. Remove it and, if it's for someone else, add it again with their username." : "Fortnite solo deja tenerlo una vez. Quítalo y, si es para otra persona, agrégalo otra vez con su usuario.";
  if (v.reason === "owned" || v.reason === "coming") return EN ? "Fortnite only lets you have it once. Pick another item or, if it's for someone else, change the username." : "Fortnite solo deja tenerlo una vez. Elige otro objeto o, si es para otra persona, cambia el usuario.";
  if (v.reason === "off") return EN ? "Turn on receiving gifts in your Fortnite settings, then check again." : "Activa la opción de recibir regalos en los ajustes de Fortnite y vuelve a comprobar.";
  if (v.reason === "gone") return EN ? "It already left the Fortnite shop." : "Ya salió de la tienda de Fortnite.";
  const when = v.leavesAt ? limaWhen(v.leavesAt, EN) : "";
  if (v.reason === "soon") return EN ? `It leaves the shop ${when}: there's no time to send it.` : `Sale de la tienda ${when}: ya no hay tiempo de enviarlo.`;
  return EN ? `It leaves the shop ${when ? `${when} (Peru time)` : "too soon"}, before Fortnite's 48 hours of friendship are up.`
    : `Sale de la tienda ${when ? `${when} (hora de Perú)` : "muy pronto"}, antes de que se cumplan las 48 horas de amistad que exige Fortnite.`;
}

/** Qué decirle, con lo que contestó el panel de regalos. En español va su mensaje tal cual; en inglés, el mismo dicho por
 *  nosotros. `more`: lo que su mensaje no dice y al cliente le sirve. */
export function giftSays(a: Pick<GiftAnswer, "status" | "message" | "readyAt" | "accounts">, EN: boolean, paid = false): { text: string; more?: string } {
  const when = a.readyAt && Date.parse(a.readyAt) > realNow() ? limaWhen(a.readyAt, EN) : "";
  const pay = paid ? "" : EN ? "You can pay now: " : "Puedes pagar ahora: ";
  const cap = (s: string) => (pay ? pay + s : s.charAt(0).toUpperCase() + s.slice(1));
  switch (a.status) {
    case "ready": return { text: !EN && a.message ? a.message : EN ? "All set: we can already send your gift." : "¡Todo listo! Ya podemos enviarte tu regalo.",
      more: paid ? undefined : EN ? "It goes out as soon as we confirm your payment." : "Sale apenas confirmemos tu pago." };
    case "waiting_friendship": return { text: !EN && a.message ? a.message : EN ? "Almost there: Fortnite requires 48 hours of friendship before a gift." : "Ya casi: Fortnite exige 48 horas de amistad antes de regalar.",
      more: when ? (EN ? cap(`your gift goes out on its own ${when} (Peru time).`) : cap(`tu regalo sale solo ${when} (hora de Perú).`)) : undefined };
    case "pending_acceptance": if (needsAdd(a)) return { text: !EN && a.message ? a.message : EN ? "The account you added has a full friend list. Also add one of these: Fortnite requires 48 hours of friendship before a gift." : "La cuenta que agregaste tiene la lista de amigos llena. Agrega también a una de estas: Fortnite exige 48 horas de amistad antes de regalar.",
      more: EN ? cap("your gift goes out on its own when they're up.") : cap("tu regalo sale solo cuando se cumplan.") };
      return { text: !EN && a.message ? a.message : EN ? "We got your friend request: we accept it in a few minutes, and Fortnite's 48 hours start from there." : "Recibimos tu solicitud de amistad: la aceptamos en unos minutos y desde ahí cuentan 48 horas.",
      more: EN ? cap("your gift goes out on its own when they're up.") : cap("tu regalo sale solo cuando se cumplan.") };
    case "not_added": return { text: !EN && a.message ? a.message : EN ? "Add one of these accounts as a friend in Fortnite. Fortnite requires 48 hours of friendship before a gift." : "Agrega como amigo en Fortnite a una de estas cuentas. Fortnite exige 48 horas de amistad antes de poder enviar regalos.",
      more: EN ? cap("your gift goes out on its own when they're up.") : cap("tu regalo sale solo cuando se cumplan.") };
    case "unavailable": return { text: !EN && a.message ? a.message : a.readyAt ? (EN ? "We're friends in Fortnite, but our accounts reached today's gift limit." : "Ya somos amigos, pero hoy nuestras cuentas llegaron a su límite de regalos.")
      : EN ? "We're friends in Fortnite, but we can't send it right now." : "Ya somos amigos, pero en este momento no podemos enviarlo.",
      more: EN ? cap("your gift goes out as soon as we can send it.") : cap("tu regalo sale apenas se pueda.") };
    default: return { text: EN ? "We couldn't check your username with Fortnite right now." : "Ahora no pudimos comprobar tu usuario con Fortnite.",
      more: paid ? undefined : EN ? "You can buy anyway: double-check it's spelled correctly." : "Puedes comprar igual: revisa que esté bien escrito." };
  }
}

/* ── Ya compró: su regalo en «Mi pedido» (POST /orders/track/:token/gift y la lectura del chat) ── */
export interface GiftForCustomer {
  player: string; platform: string;
  /** «checking» = todavía no se le preguntó a Fortnite. */
  status: GiftStatus | "checking"; message: string; readyAt: string | null; accounts: string[];
  /** Hasta cuándo puede agregar la cuenta sin que el objeto salga antes de la tienda. */
  addBefore: string | null;
  wait?: number;
  /** Pidió comprobar otra vez y no se pudo: esto es lo de antes. */
  unsure?: boolean;
  /** «team» = lo envía el equipo a mano · late: sale de la tienda antes de poder enviárselo. */
  items: { name: string; state: "sent" | "sending" | "waiting" | "team"; late?: boolean }[];
}
const waits = (g: GiftForCustomer) => g.items.some((i) => i.state === "waiting");
/** Ya no da tiempo de NINGUNO de los que faltan: salen de la tienda antes de cumplir las 48 horas. */
export const tooLate = (g: GiftForCustomer) => waits(g) && g.items.every((i) => i.state !== "waiting" || !!i.late);
/** Le toca a él: agregar una de nuestras cuentas. */
export const mustAdd = (gifts: GiftForCustomer[]) => gifts.some((g) => needsAdd(g as Pick<GiftAnswer, "status" | "accounts">) && waits(g) && !tooLate(g));
const clear = (g: GiftForCustomer) => !["checking", "unknown", "unavailable_api"].includes(g.status);
/** Preguntó otra vez y de algún jugador ya no se sabe nada: vale más lo que ya se le mostraba (a qué cuentas agregar). */
export const lostTrack = (before: GiftForCustomer[] | null, after: GiftForCustomer[]) => !!before?.some((b) => {
  const a = after.find((g) => g.player.toLowerCase() === b.player.toLowerCase() && g.platform === b.platform);
  // Si en su lugar vino otro nombre, es que el equipo lo corrigió: eso sí se muestra.
  return clear(b) && waits(b) && (a ? waits(a) && !clear(a) : after.length < before.length);
});

/** Título de la tarjeta según lo que falta. */
export function giftTitle(gifts: GiftForCustomer[], EN: boolean, paid = true): string {
  const all = gifts.flatMap((g) => g.items), fine = all.filter((i) => !i.late), items = fine.length ? fine : all, many = items.length > 1;
  if (mustAdd(gifts)) return EN ? "Add one of our accounts in Fortnite" : "Agrega a una de nuestras cuentas en Fortnite";
  if (gifts.some(tooLate)) return EN ? "There's no time left for this gift" : "Ya no hay tiempo para este regalo";
  if (items.every((i) => i.state === "sent")) return EN ? (many ? "Your gifts were sent" : "Your gift was sent") : many ? "Tus regalos ya se enviaron" : "Tu regalo ya se envió";
  if (items.some((i) => i.state === "sending")) return EN ? "Your gift is on its way" : "Tu regalo está saliendo";
  if (!items.some((i) => i.state === "waiting")) return EN ? "We're sending your gift" : "Estamos enviando tu regalo";
  const g = gifts.find(waits)!;
  if (g.status === "pending_acceptance") return EN ? "We got your friend request" : "Recibimos tu solicitud de amistad";
  if (!paid && g.status !== "waiting_friendship") return EN ? (many ? "Your gifts go out once we confirm your payment" : "Your gift goes out once we confirm your payment") : many ? "Tus regalos salen al confirmar tu pago" : "Tu regalo sale al confirmar tu pago";
  if (g.status === "waiting_friendship") return EN ? (many ? "Your gifts go out on their own" : "Your gift goes out on its own") : many ? "Tus regalos salen solos" : "Tu regalo sale solo";
  return EN ? (many ? "We're sending your gifts" : "We're sending your gift") : many ? "Estamos enviando tus regalos" : "Estamos enviando tu regalo";
}
