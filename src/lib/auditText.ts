// Registro del panel (GET /admin/audit) en palabras sencillas, para la pestaña Seguridad. El servidor guarda
// { action, detail }; si aparece una acción que no está aquí, se muestra con su nombre técnico: nunca se esconde nada.

export type AuditKind = "access" | "alert" | "order" | "chat" | "auto" | "review" | "complaint" | "device" | "settings";
export interface AuditEntry { id: number; action: string; detail?: Record<string, unknown> | null; at: string }

const STATUS: Record<string, string> = {
  payment_review: "Pago por verificar", pending: "Esperando pago", processing: "Pagado", delivered: "Entregado",
  rejected: "Pago rechazado", cancelled: "Cancelado", refunded: "Reembolsado",
};
const REVIEW: Record<string, string> = { approved: "Se publicó", hidden: "Se ocultó", pending: "Se dejó pendiente", private: "Se dejó privada" };
const MODE: Record<string, string> = { auto: "Automática", on: "Encendida", off: "Apagada" };

export function auditText({ action, detail }: Pick<AuditEntry, "action" | "detail">): { kind: AuditKind; text: string; note?: string } {
  const d = detail ?? {};
  const s = (k: string) => (d[k] === undefined || d[k] === null ? "" : String(d[k]).slice(0, 120));
  const order = s("orderId") || s("order_id") || s("order");
  const of = order ? ` del pedido #${order}` : " de un pedido";
  const where = [s("device"), s("ip") && `IP ${s("ip")}`].filter(Boolean).join(" · ") || undefined;

  switch (action) {
    case "order_status": {
      const from = STATUS[s("from")] ?? s("from"), to = STATUS[s("to")] ?? s("to");
      return { kind: "order", text: `Pedido #${order || "?"}: ${from ? `de «${from}» a ` : "pasó a "}«${to}»`,
        note: [d.auto === true && "Lo hizo la entrega automática", s("amount") && `Monto devuelto: ${s("amount")}`].filter(Boolean).join(" · ") || undefined };
    }
    case "order_via_account": return { kind: "order", text: `El pedido #${order || "?"} pasó a entregarse entrando a la cuenta del cliente` };
    case "chat_access_view":  return { kind: "access", text: `Se vieron los datos de acceso${of}` };
    case "chat_state":        return { kind: "chat", text: s("state") === "open" ? "Se reabrió el chat de un pedido" : "Se cerró el chat de un pedido", note: order ? `Número interno ${order}` : undefined };
    case "review_status":     return { kind: "review", text: `${REVIEW[s("status")] ?? "Se cambió"} la reseña n.º ${s("reviewId") || "?"}` };
    case "review_featured":   return { kind: "review", text: `${d.featured === true ? "Se destacó" : "Se dejó de destacar"} la reseña n.º ${s("reviewId") || "?"}` };
    case "complaint_reply":   return { kind: "complaint", text: `Se respondió el reclamo ${s("code")}`.trim() };
    case "complaint_resend":  return { kind: "complaint", text: `${d.otherWay === true ? "Se anotó el envío por otro medio de" : "Se reenvió"} la respuesta del reclamo ${s("code")}`.trim() };
    case "complaint_letter":  return { kind: "complaint", text: `Se marcó como enviada la carta del reclamo ${s("code")}`.trim() };
    case "complaint_supplier": return { kind: "settings", text: "Se cambiaron los datos del negocio en el Libro de Reclamaciones" };
    case "season.mode":       return { kind: "settings", text: `Temporada: ${s("previous") ? `de «${MODE[s("previous")] ?? s("previous")}» a ` : ""}«${MODE[s("mode")] ?? s("mode")}»` };
    case "auto.settings":     return { kind: "settings", text: "Se cambiaron los ajustes de las entregas automáticas" };
    case "auto.test":         return { kind: "auto", text: "Se probó el permiso de compra del proveedor" };
    case "auto.game":         return { kind: "settings", text: `Entregas automáticas de ${s("game") || "un juego"}: ${d.on === true ? "encendidas" : d.on === false ? "apagadas" : "cambiadas"}` };
    case "auto.target":       return { kind: "auto", text: "Se corrigió el ID de una recarga", note: order ? `Número interno ${order}` : undefined };
    case "auto.retry":        return { kind: "auto", text: "Se reintentó una recarga automática", note: order ? `Número interno ${order}` : undefined };
    case "auto.manual":       return { kind: "auto", text: "Se marcó una recarga como hecha a mano", note: order ? `Número interno ${order}` : undefined };
  }
  // Acciones de acceso y avisos: el nombre exacto lo pone el servidor.
  if (/block/.test(action) || (/login/.test(action) && s("kind") === "blocked")) return { kind: "alert", text: "Se bloqueó el acceso por varios intentos fallidos", note: where };
  if (/login|session/.test(action)) return { kind: "access", text: "Entró un equipo nuevo al panel", note: where };
  if (/push|device/.test(action)) {
    return { kind: "device", text: /remove|delete|unsub/.test(action) ? "Se quitó un equipo de los avisos" : "Un equipo empezó a recibir los avisos del panel", note: s("label") || undefined };
  }
  if (/config|visib/.test(action)) return { kind: "settings", text: "Se cambió lo que se muestra en la tienda" };
  return { kind: "settings", text: `Otro cambio (${action.slice(0, 60)})`, note: order ? `Pedido ${order}` : undefined };
}

/** «Windows · Chrome» (así se guardaba) → «Chrome en Windows». */
export const deviceTitle = (label: string | null | undefined) => {
  const m = (label ?? "").trim().match(/^(.+?) · (.+)$/);
  return m ? `${m[2]} en ${m[1]}` : (label ?? "").trim() || "Equipo sin nombre";
};
