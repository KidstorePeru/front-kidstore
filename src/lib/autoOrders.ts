// Entregas automáticas en el panel: cómo va cada recarga de un pedido (back: lib/autoDelivery.js) y cada regalo de la tienda
// de Fortnite (back: lib/gifts.js). Un regalo puede pasar 48 h esperando la amistad: eso no es una tarea ni una demora.
import type { Tone } from "./tones";

export type AutoStatus = "queued" | "sending" | "processing" | "completed" | "failed" | "held" | "cancelled" | "manual";
export interface AutoRow {
  id: number; product: string; unit: number; status: AutoStatus; reason: string | null; player: string | null;
  pack: string | null; charged: number | null; simulated: boolean; at: string; game: string; uid: string | null; server: string | null;
  since: string; // cuándo se pidió
  item: number;  // línea del pedido (order_items.id)
  reference?: string; // regalo: su número en el panel de regalos (los que van juntos comparten el mismo)
  gift?: GiftInfo | null;
}

/** Lo último que dijo el panel de regalos de uno. */
export interface GiftInfo {
  /** Amistad con el cliente: not_added · pending_acceptance · waiting_friendship · unavailable (sin cupo hoy) · ready */
  friend?: string | null; accounts?: string[]; message?: string | null;
  /** Cuándo se podrá enviar · cuándo lo intenta · cuándo sale de la tienda · cuándo se envió, y desde qué cuenta. */
  readyAt?: string | null; next?: string | null; leaves?: string | null; sentAt?: string | null; from?: string | null;
  /** Qué espera, según el panel de regalos: no_slots, no_vbucks… */
  code?: string | null;
  /** Va con otros y este sale ya: la fecha de amistad es la de los demás. */
  goes?: boolean;
  /** Sus bots no tienen envíos hasta después de que el objeto salga de la tienda. */
  slotLate?: boolean | null;
  /** A esa hora ya habrá cumplido las 48 h, pero recién ahí hay un envío libre: sus bots ya usaron los suyos (`code` «no_slots»), o van otros antes. */
  behind?: boolean;
  /** Desde cuándo lo sabe el equipo. */
  slotTold?: string | null;
  /** Con la amistad que corre no llega, pero sí si el dueño hace esto («volver a vincular X»). */
  rescue?: string | null;
  /** Cuántos de nuestros bots agregó el cliente. */
  added?: number;
  /** Puede que sí haya llegado · se está cancelando · lo detuvo el equipo · lo pagado no cubre el precio de hoy. */
  check?: boolean; cancelling?: boolean; stop?: boolean | null; low?: boolean;
  /** Fortnite no encontró ese usuario (o hay varios con ese nombre). */
  who?: boolean;
  /** Desde cuándo se está pidiendo otra vez (iba junto con otro que se cambió). */
  since?: string | null;
  /** Lo que le toca hacer al dueño para que salga («recargar 800 pavos en Tienda1»), y desde cuándo se sabe. */
  owner?: string | null; ownerAt?: string | null;
  /** Lo envió el equipo a mano desde el panel de regalos. */
  byHand?: boolean;
  /** Desde cuándo el panel de regalos no contesta. */
  lostAt?: string | null;
  /** Contesta, pero tiene detenidos los envíos y este ya tendría que haber salido. */
  slowAt?: string | null;
}
export const GIFT_GAME = "fngift";
export const isGiftRow = (r: { game: string }) => r.game === GIFT_GAME;
/** Cómo se llama la plataforma del usuario al corregirlo (el id es el que guarda el back). */
export const GIFT_PLATFORMS = [{ id: "epic", label: "Epic Games" }, { id: "psn", label: "PlayStation" }, { id: "xbl", label: "Xbox" }] as const;
const giftPlatformName = (id: string | null) => GIFT_PLATFORMS.find((p) => p.id === id)?.label ?? "Epic Games";

/** Lo que se comprará solo al confirmar el pago, y a qué cuenta iría. uid null = lo que escribió el cliente (`raw`) no vale ·
 *  noServer = falta su servidor o su Zone ID (o no vale): no se compraría · many = demasiadas unidades del mismo producto:
 *  se queda para el equipo. */
export interface AutoTarget { item: number; game: string; uid: string | null; server: string | null; raw: string; many?: boolean; noServer?: boolean }

const RUNNING: AutoStatus[] = ["queued", "sending", "processing"];
const STUCK: AutoStatus[] = ["failed", "held"];
const SLOW_MS = 10 * 60_000;

export const isRunning = (r: AutoRow) => RUNNING.includes(r.status);
export const isStuck = (r: AutoRow) => STUCK.includes(r.status);
/** Necesita al equipo: no se compró o falló. */
export const autoStuck = (rows?: AutoRow[]) => !!rows?.some(isStuck);

interface WithAuto { status: string; auto?: AutoRow[]; autoOff?: boolean; giftOff?: boolean; items: { itemId?: number; done?: boolean }[] }
export type AutoStage = "stuck" | "slow" | "running" | "waiting";

/** El regalo está en la cola del panel: falta la amistad de 48 h, o cupo. Sale solo. */
export const giftWaits = (r: AutoRow) => isGiftRow(r) && r.status === "processing" && r.gift?.friend !== "ready" && !r.gift?.cancelling;
/** El objeto sale de la tienda antes de cumplir las 48 h: ya no llega, y le toca al equipo. Con la amistad hecha manda la
 *  fecha del panel; si todavía falta, contarían desde ahora. (back: lib/giftRules.js → tooLate) */
export function noTimeLeft(r: AutoRow, now: number): boolean {
  const g = r.gift ?? {}, from = g.friend === "waiting_friendship" ? Date.parse(g.readyAt ?? "") : g.friend === "not_added" || g.friend === "pending_acceptance" ? now + 48 * 3_600_000 : NaN;
  return giftWaits(r) && !g.goes && from >= Date.parse(g.leaves ?? "");
}
/** Ya son amigos, pero ninguno de sus bots tiene un envío libre antes de que el objeto salga de la tienda: le toca al equipo. */
export const noSlotInTime = (r: AutoRow) => giftWaits(r) && !!r.gift?.slotLate;
/** Ya tendría que salir, pero le falta algo que solo hace el dueño (pavos, volver a vincular la cuenta). Mientras corren las
 *  48 h no es una tarea urgente: solo se dice en el pedido. */
export const ownerTurn = (r: AutoRow) => giftWaits(r) && !!r.gift?.owner && !["waiting_friendship", "pending_acceptance", "not_added"].includes(r.gift.friend ?? "");
/** Para un regalo no cuenta cuándo se pidió (pudo esperar dos días), sino que no se pueda pedir o que nadie conteste. */
const late = (r: AutoRow, now: number) => (isGiftRow(r) && !!r.gift?.slowAt) || now - Date.parse((!isGiftRow(r) ? r.since : r.status === "queued" ? r.gift?.lostAt ?? r.gift?.since ?? r.since : r.gift?.lostAt) ?? "") > SLOW_MS;

/** En qué punto están las recargas y los regalos de un pedido pagado:
 *  "stuck" alguno no salió (o quedó enviado y, sin la clave, nadie lo consulta) · "slow" lleva más de 10 minutos ·
 *  "running" en marcha · "waiting" solo faltan regalos que esperan las 48 h · null nada pendiente. */
export function autoStage(o: WithAuto, now: number): AutoStage | null {
  if (o.status !== "procesando") return null;
  if (autoStuck(o.auto)) return "stuck";
  const running = (o.auto ?? []).filter(isRunning);
  if (!running.length) return null;
  if (running.some((r) => (isGiftRow(r) ? o.giftOff : o.autoOff) || noTimeLeft(r, now) || noSlotInTime(r) || ownerTurn(r))) return "stuck";
  if (running.some((r) => late(r, now))) return "slow";
  return running.every(giftWaits) ? "waiting" : "running";
}
/** Eso de lo que habla `autoStage`, ¿son solo regalos? (para decir «regalo» y no «recarga») */
export function autoIsGift(o: WithAuto, now = Date.now()): boolean {
  const all = o.auto ?? [], bad = all.filter((r) => isStuck(r) || noTimeLeft(r, now) || noSlotInTime(r) || ownerTurn(r)), rows = bad.length ? bad : all.filter(isRunning);
  return rows.length > 0 && rows.every(isGiftRow);
}

/** Lo que falta entregar: sin lo que el equipo ya marcó con «Ya lo entregué» (`done` solo viene con el pedido en curso). Si ya no
 *  falta nada, todo, como en un pedido entregado (igual en el back: lib/chat.js → stillOpen). */
export function undone<T extends { done?: boolean }>(items: T[]): T[] {
  const left = items.filter((i) => !i.done);
  return left.length ? left : items;
}
/** hand: va a mano · auto: sale solo · stuck: tenía que salir solo y no salió. */
export interface Part<T> { item: T; state: "hand" | "auto" | "stuck" }
/** Qué falta de un pedido pagado, producto por producto (back: lib/handDelivery.js). */
export function partsOf<T extends { itemId?: number; slug?: string; done?: boolean }>(o: { auto?: AutoRow[]; items: T[] }): Part<T>[] {
  return o.items.filter((i) => !i.done).flatMap((item): Part<T>[] => {
    const rows = (o.auto ?? []).filter((r) => r.item === item.itemId), mine = rows.filter((r) => !item.slug || r.product === item.slug); // lo que pasó a «Vía Cuenta» ya es otro producto
    if (rows.some(isRunning)) return [{ item, state: "auto" }];
    if (!mine.length) return [{ item, state: "hand" }];
    return mine.some((r) => isStuck(r) || r.status === "cancelled") ? [{ item, state: "stuck" }] : [];
  });
}
/** Lleva algo a mano y algo automático que aún no sale: cada parte se entrega por su lado. */
export function isMixed(parts: Part<unknown>[]): boolean {
  const has = (s: Part<unknown>["state"]) => parts.some((p) => p.state === s);
  return has("auto") ? has("hand") || has("stuck") : has("hand") && has("stuck");
}

/** ¿El equipo tiene algo que hacer en este pedido pagado? Solo se descansa si TODO se está entregando solo (o ya se entregó) y va a tiempo. */
export function needsHands(o: WithAuto, now: number): boolean {
  return o.status === "procesando"
    && !(["running", "waiting"].includes(autoStage(o, now) ?? "") && o.items.every((i) => i.done || o.auto?.some((r) => r.item === i.itemId && r.status !== "cancelled")));
}

interface AutoTag { text: string; /** Donde hay poco sitio. */ short?: string; title: string; tone: Tone }
const WAITING: AutoTag = { text: "Regalo en espera", title: "Sale solo cuando Fortnite lo permita (48 h de amistad): no lo envíes a mano", tone: "gray" };
const AUTO_TAG: Record<AutoStage, AutoTag> = {
  running: { text: "Recargando", title: "Se está comprando sola: no la hagas a mano", tone: "info" },
  slow: { text: "Está tardando", title: "No la hagas a mano todavía: podría llegar dos veces", tone: "warn" },
  stuck: { text: "Revisar recarga", short: "Ver recarga", title: "Una recarga no salió sola: abre el pedido para ver por qué", tone: "warn" },
  waiting: WAITING,
};
const GIFT_TAG: Record<AutoStage, AutoTag> = {
  running: { text: "Enviando regalo", title: "Se está enviando solo: no lo envíes a mano", tone: "info" },
  slow: { text: "Está tardando", title: "El regalo está tardando: abre el pedido para ver por qué y no lo envíes a mano todavía", tone: "warn" },
  stuck: { text: "Revisar regalo", short: "Ver regalo", title: "Un regalo no salió solo: abre el pedido para ver por qué", tone: "warn" },
  waiting: WAITING,
};
/** Etiqueta corta para las listas (chats y pedidos); null = nada que decir. El icono lo pone cada pantalla. */
export function autoTag(o: WithAuto, now: number): AutoTag | null {
  const stage = autoStage(o, now);
  // El regalo espera sus 48 h, pero el pedido lleva además algo a mano (un pase): eso es lo que tiene que verse.
  if (stage === "waiting" && needsHands(o, now)) return null;
  return stage && (autoIsGift(o, now) ? GIFT_TAG : AUTO_TAG)[stage];
}

export const AUTO_LABEL: Record<AutoStatus, { text: string; tone: Tone }> = {
  queued:     { text: "Preparando la compra…",    tone: "info" },
  sending:    { text: "Comprando…",               tone: "info" },
  processing: { text: "Recargando…",              tone: "info" },
  completed:  { text: "Entregada",                tone: "ok" },
  manual:     { text: "Hecha a mano",             tone: "ok" },
  failed:     { text: "Falló (no se cobró)",      tone: "danger" },
  held:       { text: "No se compró",             tone: "warn" },
  cancelled:  { text: "Anulada antes de comprar", tone: "gray" },
};
const FRIEND_LABEL: Record<string, string> = {
  not_added: "Falta que nos agregue", pending_acceptance: "Falta aceptar su solicitud", waiting_friendship: "Esperando las 48 h", unavailable: "Esperando cupo de regalos",
};
/** Cómo va un regalo, en pocas palabras. */
export function giftLabel(r: AutoRow): { text: string; tone: Tone } {
  const g = r.gift ?? {};
  switch (r.status) {
    case "queued": return g.lostAt ? { text: "Esperando a tu panel", tone: "warn" } : { text: "Pidiéndolo…", tone: "info" };
    case "sending": return { text: g.cancelling ? "Cancelándolo…" : "Enviando…", tone: "info" };
    case "processing": return ownerTurn(r) ? { text: "Te toca a ti", tone: "warn" } : noSlotInTime(r) ? { text: "Sin envíos a tiempo", tone: "warn" } : g.slowAt && !g.cancelling ? { text: "Envíos detenidos en tu panel", tone: "warn" } : { text: g.cancelling ? "Cancelándolo…" : g.behind ? (g.code === "no_slots" ? FRIEND_LABEL.unavailable : "En la cola: van otros antes") : FRIEND_LABEL[g.friend ?? ""] ?? "En la cola: sale solo", tone: "info" };
    case "completed": return { text: "Enviado", tone: "ok" };
    case "manual": return { text: "Enviado a mano", tone: "ok" };
    case "failed": return { text: "No salió", tone: "danger" };
    case "cancelled": return { text: "Cancelado antes de enviarlo", tone: "gray" };
    default: return g.check ? { text: "Puede que sí haya llegado", tone: "danger" } : { text: g.stop ? "Detenido" : "No se envió", tone: "warn" };
  }
}
/** Recarga o regalo, con sus palabras. */
export const autoLabel = (r: AutoRow) => (isGiftRow(r) ? giftLabel(r) : AUTO_LABEL[r.status]);

/** «la recarga se compra…», «el regalo se envía…» o «una parte de este pedido…», según cuánto se entrega solo. */
export const autoReadyText = (ready: number, items: number, gift = false) =>
  gift ? (ready < items ? "una parte de este pedido se envía sola como regalo; el resto es a mano" : ready > 1 ? "los regalos se envían solos" : "el regalo se envía solo")
    : ready < items ? "una parte de este pedido se compra y se entrega sola; el resto es a mano" : "la recarga se compra y se entrega sola";

/** Servidores que se pueden elegir al corregir una recarga (con el mismo nombre que en la tienda). Hoy ningún juego de
 *  los que se entregan solos lo pide: al sumar uno, van aquí. */
export const AUTO_SERVERS: Record<string, { id: string; label: string }[]> = {};

/** Juegos con Zone ID (Mobile Legends): se corrige junto con el ID y viaja en `server`. */
export const AUTO_ZONES: string[] = ["mlbb"];

/** Cómo se llama el dato del cliente en cada juego: «Corregir el ID», «ID correcto», «ID 123». */
const ID_NAMES: Record<string, { the: string; short: string }> = {
  roblox: { the: "el usuario", short: "Usuario" },
  robloxpass: { the: "el enlace", short: "Gamepass" },
  [GIFT_GAME]: { the: "el usuario", short: "Usuario" },
};
export const autoIdName = (game: string) => ID_NAMES[game] ?? { the: "el ID", short: "ID" };

/** «• 240 Tokens → ID 123456789» por cada producto que se comprará solo: para ver a quién irá ANTES de confirmar. */
export function autoTargetLines(targets: AutoTarget[] | undefined, items: { itemId?: number; name: string; quantity: number }[]): string {
  return (targets ?? []).map((t) => {
    const it = items.find((i) => i.itemId === t.item);
    const id = autoIdName(t.game).short;
    if (isGiftRow(t)) return `• ${it?.name ?? "Regalo"} → ${t.uid ? `${t.uid} (${giftPlatformName(t.server)})${t.many ? " · está repetido: va a mano" : ""}` : `«${t.raw || "vacío"}» no es un usuario válido: no se enviará`}`;
    return `• ${it?.name ?? "Recarga"}${(it?.quantity ?? 1) > 1 ? ` ×${it!.quantity}` : ""} → ${t.uid ? `${id} ${t.uid}${t.server ? ` (${t.server})` : ""}${t.noServer ? ` · falta su ${AUTO_ZONES.includes(t.game) ? "Zone ID" : "servidor"}: no se comprará` : ""}` : `«${t.raw || "vacío"}» no es válido: no se comprará`}${t.many ? " (son más de 5 unidades: va a mano)" : ""}`;
  }).join("\n");
}
/** De lo que se compra solo, cuántos productos saldrían de verdad (sin un dato válido, o con demasiadas unidades, quedan para el equipo). */
export const autoValid = (o: { autoReady?: number; autoTargets?: AutoTarget[] }) =>
  o.autoTargets?.length ? o.autoTargets.filter((t) => t.uid && !t.many && !t.noServer).length : o.autoReady ?? 0;
type ToConfirm = { autoReady?: number; autoTargets?: AutoTarget[]; deliveredAt?: string | null; refundedAt?: string | null; items: { itemId?: number; name: string; quantity: number }[] };
/** Aviso antes de confirmar un pago que compra o envía algo ("" = no sale nada solo). */
export function autoConfirmNote(o: ToConfirm): string {
  if (!o.autoReady || o.deliveredAt || o.refundedAt) return ""; // lo ya entregado o reembolsado no sale otra vez
  const targets = o.autoTargets ?? [], gifts = targets.filter(isGiftRow), buys = targets.filter((t) => !isGiftRow(t));
  if (!gifts.length) return buyNote(o, o.items.length);
  // Cada parte cuenta como «a mano» solo lo que de verdad no sale solo por ningún lado.
  const sent = autoValid({ autoTargets: gifts }), bought = buys.length ? autoValid({ autoTargets: buys }) : 0;
  return [buys.length > 0 && buyNote({ ...o, autoReady: buys.length, autoTargets: buys }, o.items.length - sent), giftNote(gifts, o.items, o.items.length - bought)].filter(Boolean).join("\n\n");
}
function giftNote(gifts: AutoTarget[], items: ToConfirm["items"], total: number): string {
  const lines = autoTargetLines(gifts, items), valid = autoValid({ autoTargets: gifts }), many = valid > 1;
  if (!valid) return gifts.some((t) => !t.uid)
    ? `No se enviará solo: el usuario de Fortnite no es válido.\n\n${lines}\n\nMejor cancela, pídeselo al cliente y corrígelo en el pedido antes de confirmar.`
    : `No se enviará solo: el mismo objeto está repetido y Fortnite solo deja tenerlo una vez.\n\n${lines}`;
  return `Al confirmar, ${autoReadyText(valid, total, true)}: en minutos si ya es amigo de una de tus cuentas; si no, al cumplirse las 48 horas de amistad.\n\n${many ? "Irán" : "Irá"} a:\n${lines}\n\nSi el cliente te dio otro usuario, cancela y corrígelo primero en el pedido.`;
}
function buyNote(o: ToConfirm, total: number): string {
  const lines = autoTargetLines(o.autoTargets, o.items), valid = autoValid(o);
  if (!valid) return o.autoTargets?.some((t) => !t.uid || t.noServer)
    ? `No se comprará sola: el dato del cliente no es válido.\n\n${lines}\n\nMejor cancela, pídeselo al cliente y corrígelo en el pedido antes de confirmar.`
    : `No se comprará sola: son demasiadas unidades y va a mano.\n\n${lines}`;
  return `Al confirmar, ${autoReadyText(valid, total)}. No se puede deshacer.${lines ? `\n\nIrá a:\n${lines}\n\nSi el cliente te dio otro dato, cancela y corrígelo primero en el pedido.` : ""}`;
}

/** Algo que hay que aceptar antes de seguir (el regalo pudo haber llegado, está saliendo…). Los textos son del servidor. */
export interface GiftAsk { ask: string; title: string; error: string; confirm: string }
/** Si la respuesta pide aceptar algo, qué; null si es un error normal. */
export function giftAskOf(json: unknown): GiftAsk | null {
  const j = (json ?? {}) as Record<string, unknown>, text = (v: unknown, or: string) => (typeof v === "string" && v ? v : or);
  return j.code === "GIFT_ASK" && typeof j.ask === "string" ? { ask: j.ask, title: text(j.title, "Revisa el regalo"), error: text(j.error, ""), confirm: text(j.confirm, "Seguir igual") } : null;
}

/** Respuesta de un botón: `error` = no se hizo, y por qué · `note` = se hizo, pero hay algo que saber · `ask` = no se hizo:
 *  falta aceptar eso. */
export interface AutoReply { error?: string; note?: string; fixed?: AutoFixed; ask?: GiftAsk }
/** Un ID recién corregido: el panel lo muestra al instante, sin esperar a recargar los pedidos. */
export interface AutoFixed { dbId: string; items: number[]; uid: string; server: string | null }
export const AUTO_FIXED_EVENT = "ks:auto-fixed";

async function post(dbId: string, action: "retry" | "target" | "manual" | "via-account", body: object): Promise<AutoReply> {
  try {
    const res = await fetch(`/api/admin-auto/orders/${encodeURIComponent(dbId)}/${action}`, {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
    });
    const json = await res.json().catch(() => null);
    if (res.ok && json?.success) {
      return { ...(typeof json.note === "string" ? { note: json.note } : {}),
        ...(Array.isArray(json.items) && typeof json.uid === "string" ? { fixed: { dbId, items: json.items, uid: json.uid, server: json.server ?? null } } : {}) };
    }
    const question = giftAskOf(json);
    return { error: typeof json?.error === "string" ? json.error : `No se pudo completar (error ${res.status}).`, ...(question ? { ask: question } : {}) };
  } catch {
    return { error: "No se pudo conectar con el servidor. Inténtalo de nuevo." };
  }
}

/** Vuelve a intentar lo que no se compró o falló. `row`: solo esa recarga; con `uid`, corrigiendo antes el ID. Sin nada:
 *  lo que el pedido tenga por comprar solo (`only`: solo las recargas o solo los regalos), y únicamente si aún no se pidió.
 *  En un regalo: `all` = los demás del pedido que se corrigen con él · `force` = enviarlo aunque lo pagado no cubra el precio · `accept` = lo que ya se aceptó (`ask`). */
export const retryAuto = (dbId: string, o: { row?: number; uid?: string; server?: string; only?: "gifts" | "buys"; force?: boolean; accept?: string[]; all?: number[] } = {}) => post(dbId, "retry", o);
/** Corrige el ID de un producto que aún no se compró (y de los demás del pedido que iban a esa misma cuenta). No compra nada. */
export async function correctTarget(dbId: string, item: number, uid: string, server?: string): Promise<AutoReply> {
  const r = await post(dbId, "target", { item, uid, ...(server ? { server } : {}) });
  if (r.fixed) window.dispatchEvent(new CustomEvent<AutoFixed>(AUTO_FIXED_EVENT, { detail: r.fixed }));
  return r.error ? r : { note: `Guardado.${r.note ? ` ${r.note}` : ""}` };
}
/** Esa recarga ya la hizo el equipo: no se vuelve a comprar. Si era lo último, el pedido pasa a Entregado. */
export const markAutoManual = (dbId: string, row: number) => post(dbId, "manual", { row });
/** Robux que no se pudieron enviar con solo el usuario: el pedido pasa a «Vía Cuenta» y al cliente le sale el botón seguro. */
export const moveToAccount = (dbId: string) => post(dbId, "via-account", {});
