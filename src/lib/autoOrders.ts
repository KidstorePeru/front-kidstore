// Entregas automáticas en el panel: cómo va cada recarga de un pedido (back: lib/autoDelivery.js).
export type AutoStatus = "queued" | "sending" | "processing" | "completed" | "failed" | "held" | "cancelled";
export interface AutoRow {
  id: number; product: string; unit: number; status: AutoStatus; reason: string | null; player: string | null;
  pack: string | null; charged: number | null; simulated: boolean; at: string; game: string; uid: string | null; server: string | null;
}

const RUNNING: AutoStatus[] = ["queued", "sending", "processing"];
const STUCK: AutoStatus[] = ["failed", "held"];

export const autoRunning = (rows?: AutoRow[]) => !!rows?.some((r) => RUNNING.includes(r.status));
/** Necesita al equipo: no se compró o falló. */
export const autoStuck = (rows?: AutoRow[]) => !!rows?.some((r) => STUCK.includes(r.status));

export const AUTO_LABEL: Record<AutoStatus, { text: string; color: string }> = {
  queued:     { text: "Preparando la compra…",        color: "#93C5FD" },
  sending:    { text: "Comprando…",                   color: "#93C5FD" },
  processing: { text: "Recargando…",                  color: "#93C5FD" },
  completed:  { text: "Entregada",                    color: "#6EE7B7" },
  failed:     { text: "Falló (no se cobró)",          color: "#FCA5A5" },
  held:       { text: "No se compró: hazla a mano",   color: "#FDE68A" },
  cancelled:  { text: "Anulada antes de comprar",     color: "rgba(255,255,255,0.6)" },
};

/** Servidores que se pueden elegir al corregir una recarga (con el mismo nombre que en la tienda). */
export const AUTO_SERVERS: Record<string, { id: string; label: string }[]> = {
  wuwa: [{ id: "america", label: "América" }, { id: "europe", label: "Europa" }, { id: "asia", label: "Asia" }, { id: "sea", label: "SEA" }],
};

/** Vuelve a intentar las recargas que no se compraron o fallaron (opcional: con el ID corregido de una de ellas).
 *  true = en marcha; si no, el error. */
export async function retryAuto(dbId: string, fix?: { row: number; uid: string; server?: string }): Promise<true | string> {
  try {
    const res = await fetch(`/api/admin-auto/orders/${encodeURIComponent(dbId)}/retry`, {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(fix ?? {}),
    });
    const json = await res.json().catch(() => null);
    if (res.ok && json?.success) return true;
    return typeof json?.error === "string" ? json.error : `No se pudo reintentar (error ${res.status}).`;
  } catch {
    return "No se pudo conectar con el servidor. Inténtalo de nuevo.";
  }
}
