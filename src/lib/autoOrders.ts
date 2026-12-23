// Entregas automáticas en el panel: cómo va cada recarga de un pedido (back: lib/autoDelivery.js).
export type AutoStatus = "queued" | "sending" | "processing" | "completed" | "failed" | "held" | "cancelled" | "manual";
export interface AutoRow {
  id: number; product: string; unit: number; status: AutoStatus; reason: string | null; player: string | null;
  pack: string | null; charged: number | null; simulated: boolean; at: string; game: string; uid: string | null; server: string | null;
  since: string; // cuándo se pidió
  item: number;  // línea del pedido (order_items.id)
}

/** Lo que se comprará solo al confirmar el pago, y a qué cuenta iría. uid null = lo que escribió el cliente (`raw`) no vale ·
 *  noServer = falta su servidor o su Zone ID (o no vale): no se compraría · many = demasiadas unidades del mismo producto:
 *  se queda para el equipo. */
export interface AutoTarget { item: number; game: string; uid: string | null; server: string | null; raw: string; many?: boolean; noServer?: boolean }

const RUNNING: AutoStatus[] = ["queued", "sending", "processing"];
const STUCK: AutoStatus[] = ["failed", "held"];
const SLOW_MS = 10 * 60_000;

export const isRunning = (r: AutoRow) => RUNNING.includes(r.status);
export const isStuck = (r: AutoRow) => STUCK.includes(r.status);
export const autoRunning = (rows?: AutoRow[]) => !!rows?.some(isRunning);
/** Necesita al equipo: no se compró o falló. */
export const autoStuck = (rows?: AutoRow[]) => !!rows?.some(isStuck);

interface WithAuto { status: string; auto?: AutoRow[]; autoOff?: boolean; items: { itemId?: number }[] }

/** En qué punto están las recargas de un pedido pagado:
 *  "stuck" alguna no salió (o quedó enviada y, sin la clave, nadie la consulta) · "slow" lleva más de 10 minutos ·
 *  "running" en marcha · null nada pendiente. */
export function autoStage(o: WithAuto, now: number): "stuck" | "slow" | "running" | null {
  if (o.status !== "procesando") return null;
  if (autoStuck(o.auto)) return "stuck";
  const running = (o.auto ?? []).filter(isRunning);
  if (!running.length) return null;
  if (o.autoOff) return "stuck";
  return running.some((r) => now - Date.parse(r.since) > SLOW_MS) ? "slow" : "running";
}

/** ¿El equipo tiene algo que hacer en este pedido pagado? Solo se descansa si TODO se está comprando solo y va a tiempo. */
export function needsHands(o: WithAuto, now: number): boolean {
  return o.status === "procesando"
    && !(autoStage(o, now) === "running" && o.items.every((i) => o.auto?.some((r) => r.item === i.itemId && r.status !== "cancelled")));
}

/** Etiqueta corta para las listas (chats y pedidos). */
export const AUTO_TAG = {
  running: { text: "⚡ Recargando", title: "Se está comprando sola: no la hagas a mano", color: "#93C5FD", bg: "rgba(96,165,250,0.14)" },
  slow: { text: "⚡ Está tardando", title: "No la hagas a mano todavía: podría llegar dos veces", color: "#FDBA74", bg: "rgba(251,146,60,0.14)" },
  stuck: { text: "⚡ Revisar recarga", title: "Una recarga no salió sola: abre el pedido para ver por qué", color: "#FDE68A", bg: "rgba(251,191,36,0.14)" },
} as const;

export const AUTO_LABEL: Record<AutoStatus, { text: string; color: string }> = {
  queued:     { text: "Preparando la compra…",        color: "#93C5FD" },
  sending:    { text: "Comprando…",                   color: "#93C5FD" },
  processing: { text: "Recargando…",                  color: "#93C5FD" },
  completed:  { text: "Entregada",                    color: "#6EE7B7" },
  manual:     { text: "Hecha a mano",                 color: "#6EE7B7" },
  failed:     { text: "Falló (no se cobró)",          color: "#FCA5A5" },
  held:       { text: "No se compró",                 color: "#FDE68A" },
  cancelled:  { text: "Anulada antes de comprar",     color: "rgba(255,255,255,0.6)" },
};

/** «la recarga se compra…» o «una parte de este pedido se compra…», según cuánto se entrega solo. */
export const autoReadyText = (ready: number, items: number) =>
  ready < items ? "una parte de este pedido se compra y se entrega sola; el resto es a mano" : "la recarga se compra y se entrega sola";

/** Servidores que se pueden elegir al corregir una recarga (con el mismo nombre que en la tienda). Hoy ningún juego de
 *  los que se entregan solos lo pide: al sumar uno, van aquí. */
export const AUTO_SERVERS: Record<string, { id: string; label: string }[]> = {};

/** Juegos con Zone ID (Mobile Legends): se corrige junto con el ID y viaja en `server`. */
export const AUTO_ZONES: string[] = ["mlbb"];

/** Cómo se llama el dato del cliente en cada juego: «Corregir el ID», «ID correcto», «ID 123». */
const ID_NAMES: Record<string, { the: string; short: string }> = {
  roblox: { the: "el usuario", short: "Usuario" },
  robloxpass: { the: "el enlace", short: "Gamepass" },
};
export const autoIdName = (game: string) => ID_NAMES[game] ?? { the: "el ID", short: "ID" };

/** «• 240 Tokens → ID 123456789» por cada producto que se comprará solo: para ver a quién irá ANTES de confirmar. */
export function autoTargetLines(targets: AutoTarget[] | undefined, items: { itemId?: number; name: string; quantity: number }[]): string {
  return (targets ?? []).map((t) => {
    const it = items.find((i) => i.itemId === t.item);
    const id = autoIdName(t.game).short;
    return `• ${it?.name ?? "Recarga"}${(it?.quantity ?? 1) > 1 ? ` ×${it!.quantity}` : ""} → ${t.uid ? `${id} ${t.uid}${t.server ? ` (${t.server})` : ""}${t.noServer ? ` ⚠ falta su ${AUTO_ZONES.includes(t.game) ? "Zone ID" : "servidor"}: no se comprará` : ""}` : `⚠ «${t.raw || "vacío"}» no es válido: no se comprará`}${t.many ? " (son más de 5 unidades: va a mano)" : ""}`;
  }).join("\n");
}
/** De lo que se compra solo, cuántos productos saldrían de verdad (sin un dato válido, o con demasiadas unidades, quedan para el equipo). */
export const autoValid = (o: { autoReady?: number; autoTargets?: AutoTarget[] }) =>
  o.autoTargets?.length ? o.autoTargets.filter((t) => t.uid && !t.many && !t.noServer).length : o.autoReady ?? 0;
/** Aviso antes de confirmar un pago que compra algo ("" = no se compra nada solo). */
export function autoConfirmNote(o: { autoReady?: number; autoTargets?: AutoTarget[]; deliveredAt?: string | null; refundedAt?: string | null; items: { itemId?: number; name: string; quantity: number }[] }): string {
  if (!o.autoReady || o.deliveredAt || o.refundedAt) return ""; // lo ya entregado o reembolsado no se compra otra vez
  const lines = autoTargetLines(o.autoTargets, o.items), valid = autoValid(o);
  if (!valid) return o.autoTargets?.some((t) => !t.uid || t.noServer)
    ? `⚠ No se comprará sola: el dato del cliente no es válido.\n\n${lines}\n\nMejor cancela, pídeselo al cliente y corrígelo en el pedido antes de confirmar.`
    : `🖐️ No se comprará sola: son demasiadas unidades y va a mano.\n\n${lines}`;
  return `⚡ Al confirmar, ${autoReadyText(valid, o.items.length)}. No se puede deshacer.${lines ? `\n\nIrá a:\n${lines}\n\nSi el cliente te dio otro dato, cancela y corrígelo primero en el pedido.` : ""}`;
}

/** Respuesta de un botón: `error` = no se hizo, y por qué · `note` = se hizo, pero hay algo que saber. */
export interface AutoReply { error?: string; note?: string; fixed?: AutoFixed }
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
    return { error: typeof json?.error === "string" ? json.error : `No se pudo completar (error ${res.status}).` };
  } catch {
    return { error: "No se pudo conectar con el servidor. Inténtalo de nuevo." };
  }
}

/** Vuelve a intentar lo que no se compró o falló. `row`: solo esa recarga; con `uid`, corrigiendo antes el ID. Sin nada:
 *  TODO lo que el pedido tenga por comprar solo (usarlo únicamente cuando aún no se pidió ninguna). */
export const retryAuto = (dbId: string, o: { row?: number; uid?: string; server?: string } = {}) => post(dbId, "retry", o);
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
