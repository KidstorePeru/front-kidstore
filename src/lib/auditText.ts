// Registro del panel (GET /admin/audit) en palabras sencillas, para la pestaña Seguridad. El servidor guarda
// { action, detail }; si aparece una acción que no está aquí, se muestra con su nombre técnico: nunca se esconde nada.

export type AuditKind = "access" | "alert" | "order" | "chat" | "auto" | "review" | "complaint" | "backup" | "device" | "account" | "settings";
export interface AuditEntry { id: number; action: string; detail?: Record<string, unknown> | null; at: string }

const STATUS: Record<string, string> = {
  payment_review: "Pago por verificar", pending: "Esperando pago", processing: "Pagado", delivered: "Entregado",
  rejected: "Pago rechazado", cancelled: "Cancelado", refunded: "Reembolsado",
};
const REVIEW: Record<string, string> = { approved: "Se publicó", hidden: "Se ocultó", pending: "Se dejó pendiente", private: "Se dejó privada" };
/** Lo que añade api/admin-login al equipo que se bloqueó en el segundo paso (el servidor solo guarda ese texto). */
export const KNOWS_PASSWORD = ", con tu contraseña correcta";
const MODE: Record<string, string> = { auto: "Automática", on: "Encendida", off: "Apagada" };
const GAMES: Record<string, string> = {
  marvelrivals: "Marvel Rivals", hok: "Honor of Kings", freefire: "Free Fire", bloodstrike: "Blood Strike", mlbb: "Mobile Legends",
  stumbleguys: "Stumble Guys", roblox: "Roblox (solo con el usuario)", robloxpass: "Roblox (por Gamepass)",
};

export function auditText({ action, detail }: Pick<AuditEntry, "action" | "detail">): { kind: AuditKind; text: string; note?: string } {
  const d = detail ?? {};
  const s = (k: string) => (d[k] === undefined || d[k] === null ? "" : String(d[k]).slice(0, 120));
  const order = s("orderId") || s("order_id") || s("order");
  const of = order ? ` del pedido #${order}` : " de un pedido";
  // Los cierres de chat y las recargas se anotaban con el número interno: el servidor les añade `order_id`, el que se busca.
  const inOrder = (did: string) => (s("order_id") ? { text: `Pedido #${s("order_id")}: ${did[0].toLowerCase()}${did.slice(1)}` } : { text: did, note: order ? `Número interno ${order}` : undefined });
  const where = [s("device"), s("ip") && `IP ${s("ip")}`].filter(Boolean).join(" · ") || undefined;

  switch (action) {
    case "order_status": {
      const from = STATUS[s("from")] ?? s("from"), to = STATUS[s("to")] ?? s("to");
      return { kind: "order", text: `Pedido #${order || "?"}: ${from ? `de «${from}» a ` : "pasó a "}«${to}»`,
        note: [d.auto === true && "Lo hizo la entrega automática", d.silent === true && "Sin avisar al cliente", d.again === true && "También se rechazó la captura nueva", s("amount") && `Monto devuelto: ${s("amount")}`].filter(Boolean).join(" · ") || undefined };
    }
    case "items_done": case "items_undone": {
      const what = Array.isArray(d.items) ? d.items.map(String).join(", ").slice(0, 160) : "una parte", n = Number(d.images) || 0;
      return { kind: "order", text: `Pedido #${order || "?"}: ${action === "items_done" ? "se marcó como ya entregado" : "se deshizo la entrega de"} ${what}`, note: n ? `Con ${n} ${n === 1 ? "captura" : "capturas"}` : undefined };
    }
    case "order_via_account": return { kind: "order", text: `El pedido #${order || "?"} pasó a entregarse entrando a la cuenta del cliente` };
    // Un cliente cambió su correo: si no fue él, aquí queda cuál tenía.
    case "user_email":        return { kind: "account", text: `Un cliente cambió el correo de su cuenta${s("username") ? ` (${s("username")})` : ""}`,
      note: [s("from") && s("to") && `De ${s("from")} a ${s("to")}`, Number(d.orders) > 0 && `${d.orders} ${Number(d.orders) === 1 ? "pedido pasó" : "pedidos pasaron"} al correo nuevo`].filter(Boolean).join(" · ") || undefined };
    case "chat_access_view":  return { kind: "access", text: `Se vieron los datos de acceso${of}` };
    // Monedas de TikTok: solo se anota el paso, nunca el QR.
    case "tiktok.qr": case "tiktok_qr":       return { kind: "order", text: `Se mandó un QR de TikTok al cliente${of}` };
    case "tiktok.code":                       return { kind: "access", text: `Se le pidió al cliente el código que le mandó TikTok${of}` };
    case "tiktok.code_view":                  return { kind: "access", text: `Se vio el código de TikTok que escribió el cliente${of}` };
    case "tiktok.open": case "tiktok_open":   return { kind: "access", text: `Se entró a la cuenta de TikTok del cliente${of}` };
    case "tiktok.user":                       return { kind: "order", text: `Se corrigió el usuario de TikTok del cliente${of}` };
    case "tiktok.other": case "tiktok_other": return { kind: "access", text: `Se abrió otra cuenta de TikTok, no la del cliente${of}` };
    case "tiktok.again": case "tiktok_again": return d.other === true ? auditText({ action: "tiktok.other", detail }) : { kind: "order", text: `Se le pidió repetir el QR de TikTok al cliente${of}` };
    case "chat_state":        return { kind: "chat", ...inOrder(s("state") === "open" ? "Se reabrió el chat" : "Se cerró el chat") };
    case "review_status":     return { kind: "review", text: `${REVIEW[s("status")] ?? "Se cambió"} la reseña n.º ${s("reviewId") || "?"}` };
    case "review_featured":   return { kind: "review", text: `${d.featured === true ? "Se destacó" : "Se dejó de destacar"} la reseña n.º ${s("reviewId") || "?"}` };
    case "complaint_reply":   return { kind: "complaint", text: `Se respondió el reclamo ${s("code")}`.trim() };
    case "complaint_resend":  return { kind: "complaint", text: `${d.otherWay === true ? "Se anotó el envío por otro medio de" : "Se reenvió"} la respuesta del reclamo ${s("code")}`.trim() };
    case "complaint_letter":  return { kind: "complaint", text: `Se marcó como enviada la carta del reclamo ${s("code")}`.trim() };
    case "complaint_supplier": return { kind: "settings", text: "Se cambiaron los datos del negocio en el Libro de Reclamaciones" };
    case "season.mode":       return { kind: "settings", text: `Temporada: ${s("previous") ? `de «${MODE[s("previous")] ?? s("previous")}» a ` : ""}«${MODE[s("mode")] ?? s("mode")}»` };
    case "auto.settings":     return { kind: "settings", text: "Se cambiaron los ajustes de las entregas automáticas" };
    case "auto.test":         return { kind: "auto", text: "Se probó el permiso de compra del proveedor" };
    case "auto.game":         return { kind: "settings", text: `Entregas automáticas de ${GAMES[s("game")] ?? (s("game") || "un juego")}: ${d.on === true ? "encendidas" : d.on === false ? "apagadas" : "cambiadas"}` };
    case "auto.target":       return { kind: "auto", ...inOrder("Se corrigió el ID de una recarga") };
    case "auto.retry":        return { kind: "auto", ...inOrder("Se reintentó una recarga automática") };
    case "auto.manual":       return { kind: "auto", ...inOrder("Se marcó una recarga como hecha a mano") };
    case "gifts.settings":    return { kind: "settings", text: `Regalos automáticos de Fortnite: ${d.on === true ? "encendidos" : "apagados"}` };
    case "gifts.test":        return { kind: "auto", text: "Se hizo la prueba de los regalos automáticos" };
    case "gifts.stop": {
      const st = Array.isArray(d.status) ? d.status : [], done = !st.length || st.some((x) => ["held", "cancelled", "failed"].includes(String(x)));
      return { kind: "auto", ...inOrder(done ? "Se detuvo un regalo automático" : st.includes("completed") ? "Se intentó detener un regalo automático, pero ya se había enviado" : "Se pidió detener un regalo automático, sin confirmar todavía") };
    }
    case "gifts.retry":       return { kind: "auto", ...inOrder(d.fix ? (Number(d.gifts) > 1 ? `Se corrigió el usuario de ${Number(d.gifts)} regalos y se enviaron otra vez` : "Se corrigió el usuario de un regalo y se envió otra vez") : "Se volvió a enviar un regalo automático") };
    case "backup.run":        return { kind: "backup", text: "Se pidió un respaldo a mano" }; // se anota al empezar: cómo salió se ve en Respaldos
    case "backup.download":   return { kind: "access", text: `Se descargó el respaldo${/^\d{4}-\d\d-\d\d$/.test(s("day")) ? ` del ${s("day").split("-").reverse().join("/")}` : ""}`, note: "El archivo va cifrado: sin el código de recuperación no se abre" };
    case "backup.key":        return { kind: "access", text: "Se vio el código de recuperación de los respaldos" };
    case "backup.alert":      return { kind: "alert", text: `Se te avisó: la tienda llevaba ${Number(d.days) > 0 ? `${Number(d.days)} días` : "más de 48 horas"} sin respaldo` };
  }
  // Acciones de acceso y avisos: el nombre exacto lo pone el servidor.
  if (s("device").endsWith(KNOWS_PASSWORD)) return { kind: "alert", text: "Alguien puso bien tu contraseña y falló el código de 6 cifras", note: `Si no fuiste tú, cámbiala ya. ${(where ?? "").replace(KNOWS_PASSWORD, "")}` };
  if (d.inside === true) return { kind: "alert", text: "Alguien dentro del panel falló la contraseña al pedir el código de recuperación", note: `Si no fuiste tú, cámbiala ya en Railway. ${where ?? ""}`.trim() };
  if (/block/.test(action) || (/login/.test(action) && s("kind") === "blocked")) return { kind: "alert", text: "Se bloqueó el acceso por varios intentos fallidos", note: where };
  if (/login|session/.test(action)) return { kind: "access", text: "Entró un equipo nuevo al panel", note: where };
  if (/push|device/.test(action)) {
    return { kind: "device", text: /remove|delete|unsub/.test(action) ? "Se quitó un equipo de los avisos" : "Un equipo empezó a recibir los avisos del panel", note: s("label") || undefined };
  }
  if (/config|visib/.test(action)) {
    const keys = Object.entries(d).filter(([, v]) => typeof v === "boolean"), name = (k: string) => k.replace(/:(tab|product):|:/g, " · ").replace(/^game · /, "").slice(0, 80);
    if (keys.length !== 1) return { kind: "settings", text: "Se cambió lo que se muestra en la tienda", note: keys.length ? `${keys.length} cambios a la vez` : undefined };
    const [key, on] = keys[0], flow = key.match(/^flow:comprobante:?(.*)$/);
    return flow ? { kind: "settings", text: `Se ${on ? "encendió" : "apagó"} completar los pedidos en la web`, note: flow[1] ? name(flow[1]) : "En toda la tienda" }
      : { kind: "settings", text: `Se ${on ? "volvió a mostrar" : "ocultó"} algo en la tienda`, note: name(key) };
  }
  return { kind: "settings", text: `Otro cambio (${action.slice(0, 60)})`, note: order ? `Pedido ${order}` : undefined };
}

/** «Windows · Chrome» (así se guardaba) → «Chrome en Windows». */
export const deviceTitle = (label: string | null | undefined) => {
  const m = (label ?? "").trim().match(/^(.+?) · (.+)$/);
  return m ? `${m[2]} en ${m[1]}` : (label ?? "").trim() || "Equipo sin nombre";
};
