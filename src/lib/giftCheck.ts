// Regalos de la tienda de Fortnite, antes de cobrar: ¿le podemos enviar ese objeto a ese jugador? El servidor le pregunta al
// panel de regalos (POST /gift-check). Con los regalos automáticos apagados no dice nada y todo sigue como siempre.
import { BOT_COUNT, ENOUGH_BOTS } from "@/data/fortniteBots";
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
export interface GiftVerdict { id: string; name: string; ok: boolean | null; reason?: "gone" | "leaves" | "slots" | "soon" | "owned" | "coming" | "off"; leavesAt: string | null; from: string | null }
export interface GiftAnswer {
  status: GiftStatus;
  /** Lo que dice el panel de regalos, escrito para el cliente (en español). */
  message?: string;
  readyAt?: string | null;
  accounts?: string[];
  /** Cuántos de nuestros bots ya agregó, y cuántos de esos ya cumplieron las 48 h. */
  added?: number;
  bots?: number;
  /** El objeto puede irse de la tienda antes de que se libere un envío. */
  slotLate?: true;
  /** A esa hora ya habrá cumplido las 48 h, pero recién ahí hay un envío libre. */
  behind?: true;
  /** Segundos para poder preguntarle otra vez a Fortnite. */
  wait?: number;
  items?: GiftVerdict[];
  /** Los envíos están detenidos desde hace rato: su regalo va a tardar. */
  slow?: true;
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
/** Nada de lo que compra para ese jugador le puede llegar (`deliverable: false`): lo que dice el panel de regalos, escrito para
 *  el cliente. "" = algo sí le llega, o no lo dijo (en inglés va nuestro texto: el suyo viene en español). */
export const noneSays = (a: GiftAnswer | null | undefined, ids: string[], EN: boolean) => (!EN && ids.length > 0 && ids.every((id) => lateItem(a, id)) ? a?.message ?? "" : "");
/** Uno no le llega y habla de «una parte ahora y el resto después»: el resto es justo ese. Primero tiene que quitarlo. */
export const partIsLate = (a: GiftAnswer, ids: string[]) => /una parte/i.test(a.message ?? "") && ids.some((id) => ["leaves", "slots", "soon"].includes(lateItem(a, id)?.reason ?? ""));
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
  if (v.reason === "slots") return EN ? `It leaves the shop ${when ? `${when} (Peru time)` : "too soon"}, before another gift frees up for you: Fortnite allows 5 every 24 hours per account. With more bots added, this happens less.`
    : `Sale de la tienda ${when ? `${when} (hora de Perú)` : "muy pronto"}, antes de que se libere otro envío para ti: Fortnite permite 5 regalos cada 24 horas por cuenta. Con más bots agregados, esto pasa menos.`;
  return EN ? `It leaves the shop ${when ? `${when} (Peru time)` : "too soon"}, before Fortnite's 48 hours of friendship are up.`
    : `Sale de la tienda ${when ? `${when} (hora de Perú)` : "muy pronto"}, antes de que se cumplan las 48 horas de amistad que exige Fortnite.`;
}

/** «el bot que agregaste», «los bots que cumplieron sus 48 horas»… (back: giftTexts.js → BOT) */
function theBots(a: Pick<GiftAnswer, "bots" | "added">, EN: boolean): { bot: string; many: boolean } {
  const bots = a.bots ?? 0, many = (bots || (a.added ?? 2)) > 1;
  if (bots > 0 && (a.added ?? 0) > bots) return { many, bot: EN ? (many ? "the bots past their 48 hours" : "the bot past its 48 hours") : many ? "los bots que cumplieron sus 48 horas" : "el bot que cumplió sus 48 horas" };
  return { many, bot: EN ? (many ? "the bots you added" : "the bot you added") : many ? "los bots que agregaste" : "el bot que agregaste" };
}
/** Qué decirle, con lo que contestó el panel de regalos. En español va su mensaje tal cual; en inglés, el mismo dicho por
 *  nosotros. `more`: lo que su mensaje no dice y al cliente le sirve. `first`: van a horas distintas, y esa es la del primero. */
export function giftSays(a: Pick<GiftAnswer, "status" | "message" | "readyAt" | "accounts" | "bots" | "added" | "slotLate" | "behind" | "slow">, EN: boolean, paid = false, first = false): { text: string; more?: string } {
  const gift = EN ? (first ? "the first one" : "your gift") : first ? "el primero" : "tu regalo";
  const when = a.readyAt && Date.parse(a.readyAt) > realNow() ? limaWhen(a.readyAt, EN) : "";
  const pay = paid ? "" : EN ? "You can pay now: " : "Puedes pagar ahora: ";
  const cap = (s: string) => (pay ? pay + s : s.charAt(0).toUpperCase() + s.slice(1));
  switch (a.status) {
    case "ready": return { text: !EN && a.message ? a.message : EN ? "All set: we can already send your gift." : "¡Todo listo! Ya podemos enviarte tu regalo.",
      more: paid ? undefined : EN ? "It goes out as soon as we confirm your payment." : "Sale apenas confirmemos tu pago." };
    // Ya es amigo de alguno hace 48 h y ese no puede: sale con el siguiente que las cumpla (el servidor no manda mensaje).
    case "waiting_friendship": if ((a.bots ?? 0) > 0 && !a.message) return { text: EN ? `We have a lot of orders and ${theBots(a, EN).bot} can't send it right now: another one you added is about to complete its own.` : `Tenemos muchos pedidos y ${theBots(a, EN).bot} no ${theBots(a, EN).many ? "pueden" : "puede"} enviarlo ahora: otro de los que agregaste está por cumplir las suyas.`,
      more: when ? (EN ? cap(`${gift} can go out ${when} (Peru time).`) : cap(`${gift} puede salir ${when} (hora de Perú).`)) : undefined };
      if (/una parte/i.test(a.message ?? "")) return { text: EN ? "We can send part of your order now and the rest later, when Fortnite's 48 hours of friendship are up." : a.message!,
        more: when ? (EN ? cap(`the rest can go out from ${when.replace(/^on /, "")} (Peru time).`) : cap(`el resto puede salir desde ${when} (hora de Perú).`)) : undefined };
      // La hora ya cuenta los envíos que sus bots tienen usados y los regalos que van antes: es más tarde que las 48 horas.
      return { text: a.behind && when ? (EN ? `Almost there: the 48 hours of friendship are up before that, but ${theBots(a, EN).bot} won't have a gift left to send yet. Fortnite allows 5 every 24 hours per account.`
          : `Ya casi: las 48 horas de amistad se cumplen antes, pero ${theBots(a, EN).bot} todavía no ${theBots(a, EN).many ? "tendrán" : "tendrá"} un envío libre. Fortnite permite 5 regalos cada 24 horas por cuenta.`)
        : !EN && a.message ? a.message : EN ? "Almost there: Fortnite requires 48 hours of friendship before a gift." : "Ya casi: Fortnite exige 48 horas de amistad antes de regalar.",
      more: when ? (EN ? cap(`${gift} goes out on its own ${when} (Peru time).`) : cap(`${gift} sale solo ${when} (hora de Perú).`)) : undefined };
    case "pending_acceptance": if (needsAdd(a)) return { text: !EN && a.message ? a.message : EN ? "The account you added has a full friend list. Also add one of these: Fortnite requires 48 hours of friendship before a gift." : "La cuenta que agregaste tiene la lista de amigos llena. Agrega también a una de estas: Fortnite exige 48 horas de amistad antes de regalar.",
      more: EN ? cap("your gift goes out on its own when they're up.") : cap("tu regalo sale solo cuando se cumplan.") };
      return { text: !EN && a.message ? a.message : EN ? "We got your friend request: we accept it in a few minutes, and Fortnite's 48 hours start from there." : "Recibimos tu solicitud de amistad: la aceptamos en unos minutos y desde ahí cuentan 48 horas.",
      more: EN ? cap("your gift goes out on its own when they're up.") : cap("tu regalo sale solo cuando se cumplan.") };
    case "not_added": return { text: !EN && a.message ? a.message : EN ? "Add one of these accounts as a friend in Fortnite. Fortnite requires 48 hours of friendship before a gift." : "Agrega como amigo en Fortnite a una de estas cuentas. Fortnite exige 48 horas de amistad antes de poder enviar regalos.",
      more: EN ? cap("your gift goes out on its own when they're up.") : cap("tu regalo sale solo cuando se cumplan.") };
    // Aquí no va su mensaje: solo dice «ahora no podemos» o «en 5 h» (contadas desde que se preguntó). Lo mismo que el chat
    // (back: giftTexts.js → waitText). Si puede salir una parte ya, eso sí lo dice él.
    case "unavailable": {
      const { bot, many } = theBots(a, EN), Bot = bot.charAt(0).toUpperCase() + bot.slice(1);
      const full = EN ? `We have a lot of orders and ${bot} ${many ? "have" : "has"} no gifts left to send right now: Fortnite allows 5 gifts every 24 hours per account.`
        : `Tenemos muchos pedidos y ${bot} no ${many ? "tienen" : "tiene"} envíos ahora: Fortnite permite 5 regalos cada 24 horas por cuenta.`;
      if (a.slotLate) return { text: full, more: EN ? "What's left could leave the shop before another one frees up: our team will message you in the chat." : "Lo que falta podría irse de la tienda antes de que se libere otro: nuestro equipo te escribe por el chat." };
      if (/una parte/i.test(a.message ?? "")) return { text: EN ? "We can send part of your order now and the rest later." : a.message!,
        more: when ? (EN ? cap(`the rest can go out from ${when.replace(/^on /, "")} (Peru time).`) : cap(`el resto puede salir desde ${when} (hora de Perú).`)) : EN ? cap("the rest goes out as soon as possible.") : cap("el resto sale apenas se pueda.") };
      if (!a.readyAt) return { text: paid ? (EN ? `${Bot} can't send your gift yet: we're working on it.` : `${Bot} todavía no ${many ? "pueden" : "puede"} enviar tu regalo: lo estamos resolviendo.`)
        : EN ? `${Bot} can't send it right now.` : `${Bot} no ${many ? "pueden" : "puede"} enviarlo en este momento.`,
        more: EN ? cap("your gift goes out as soon as it's ready.") : cap("tu regalo sale apenas esté listo.") };
      return { text: full, more: when ? (EN ? cap(`another one frees up ${when} (Peru time), and ${gift} can go out from then.`) : cap(`se libera otro ${when} (hora de Perú) y desde ahí puede salir ${gift}.`))
        : EN ? cap("your gift goes out as soon as another one frees up.") : cap("tu regalo sale apenas se libere otro.") };
    }
    default: if (a.slow) return paid ? { text: EN ? "Your payment is confirmed and your order is saved: we'll send it as soon as we can." : "Tu pago está confirmado y tu pedido está guardado: te lo enviamos apenas se pueda." } // (que tarda ya lo dice el título: giftTitle)
      : { text: EN ? "Gifts are taking longer than usual right now." : "Ahora los regalos están tardando más de lo normal.", more: EN ? "You can buy anyway: your order is saved and we send it as soon as we can. Double-check your username." : "Puedes comprar igual: tu pedido queda guardado y te lo enviamos apenas se pueda. Revisa que tu usuario esté bien escrito." };
      return { text: EN ? "We couldn't check your username with Fortnite right now." : "Ahora no pudimos comprobar tu usuario con Fortnite.",
      more: paid ? undefined : EN ? "You can buy anyway: double-check it's spelled correctly." : "Puedes comprar igual: revisa que esté bien escrito." };
  }
}

/** Tiene pocos de nuestros bots: se le recomienda agregar más (el chat le dice lo mismo: back, giftTexts.js → botsTip). */
export function botsTip(a: Pick<GiftAnswer, "status" | "accounts" | "added" | "slotLate">, EN: boolean): string | null {
  const n = a.added ?? 0;
  if (n < 1 || n >= ENOUGH_BOTS || !["ready", "waiting_friendship", "pending_acceptance", "unavailable"].includes(a.status) || needsAdd(a) || a.slotLate) return null; // (a este no lo salva un bot nuevo: faltarían 48 h)
  return EN ? `You${n > 1 ? "" : " only"} have ${n} of our ${BOT_COUNT} bots. Add several more: each one sends just 5 gifts every 24 hours and, after 48 hours, if one can't send it, another will.`
    : `${n > 1 ? "Tienes" : "Solo tienes"} ${n} de nuestros ${BOT_COUNT} bots. Agrega varios más: cada uno envía solo 5 regalos cada 24 horas y, pasadas 48 horas, si uno no puede, otro te lo envía.`;
}

/* ── Ya compró: su regalo en «Mi pedido» (POST /orders/track/:token/gift y la lectura del chat) ── */
export interface GiftForCustomer {
  player: string; platform: string;
  /** «checking» = todavía no se le preguntó a Fortnite. */
  status: GiftStatus | "checking"; message: string; readyAt: string | null; accounts: string[]; bots?: number; added?: number; slotLate?: true; behind?: true;
  /** Hasta cuándo puede agregar la cuenta sin que el objeto salga antes de la tienda. */
  addBefore: string | null;
  wait?: number;
  /** Ya tendría que haber salido y los envíos están detenidos (se le dice eso, y no en qué va la amistad). */
  slow?: true;
  /** Pidió comprobar otra vez y no se pudo: esto es lo de antes. */
  unsure?: boolean;
  /** «team» = lo envía el equipo a mano · late: sale de la tienda antes de poder enviárselo · readyAt: desde cuándo puede salir ese. */
  items: { name: string; state: "sent" | "sending" | "waiting" | "team"; late?: boolean; readyAt?: string }[];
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

/** Sus bots no tienen envíos ahora: aunque se confirme el pago, no sale enseguida. */
export const inLine = (g: GiftForCustomer) => g.status === "unavailable" && !/una parte/i.test(g.message) && (!!g.slotLate || Date.parse(g.readyAt ?? "") > realNow());
/** Título de la tarjeta según lo que falta. */
export function giftTitle(gifts: GiftForCustomer[], EN: boolean, paid = true): string {
  const all = gifts.flatMap((g) => g.items), fine = all.filter((i) => !i.late), items = fine.length ? fine : all, left = items.filter((i) => i.state !== "sent"), many = (left.length || items.length) > 1;
  if (mustAdd(gifts)) return EN ? "Add one of our accounts in Fortnite" : "Agrega a una de nuestras cuentas en Fortnite";
  if (gifts.some(tooLate)) return EN ? "There's no time left for this gift" : "Ya no hay tiempo para este regalo";
  if (items.every((i) => i.state === "sent")) return EN ? (many ? "Your gifts were sent" : "Your gift was sent") : many ? "Tus regalos ya se enviaron" : "Tu regalo ya se envió";
  if (items.some((i) => i.state === "sending")) return EN ? "Your gift is on its way" : "Tu regalo está saliendo";
  if (!items.some((i) => i.state === "waiting")) return EN ? "We're sending your gift" : "Estamos enviando tu regalo";
  const g = gifts.find(waits)!;
  if (g.slow) return EN ? "Your order is taking longer than usual" : "Tu pedido va a tardar un poco más";
  if (g.status === "pending_acceptance") return EN ? "We got your friend request" : "Recibimos tu solicitud de amistad";
  if (!paid && inLine(g)) return EN ? (many ? "Your gifts are waiting for a free send" : "Your gift is waiting for a free send") : many ? "Tus regalos esperan un envío libre" : "Tu regalo espera un envío libre";
  if (!paid && g.status !== "waiting_friendship") return EN ? (many ? "Your gifts go out once we confirm your payment" : "Your gift goes out once we confirm your payment") : many ? "Tus regalos salen al confirmar tu pago" : "Tu regalo sale al confirmar tu pago";
  if (g.status === "unavailable" && !/una parte/i.test(g.message)) return EN ? (many ? "Your gifts are still in line" : "Your gift is still in line") : many ? "Tus regalos siguen en la cola" : "Tu regalo sigue en la cola";
  if (g.status === "waiting_friendship") return EN ? (many ? "Your gifts go out on their own" : "Your gift goes out on its own") : many ? "Tus regalos salen solos" : "Tu regalo sale solo";
  return EN ? (many ? "We're sending your gifts" : "We're sending your gift") : many ? "Estamos enviando tus regalos" : "Estamos enviando tu regalo";
}
