// Monedas de TikTok (dic 2026). Nunca con su contraseña: el equipo abre el inicio de sesión de TikTok en su computadora, manda
// ese QR a la página del pedido y el cliente lo aprueba desde su app. A algunas cuentas TikTok les manda además un código: el
// equipo se lo pide en una casilla de esa misma página (nunca por el chat). Pasos, todos con el pedido en «processing» (cada
// uno es un aviso del chat, status 'tt_…'):
//   tt_ready  el cliente tocó «Estoy listo»: solo entonces se le puede mandar un QR (dura unos 2 minutos)
//   tt_qr     se le mandó el QR (el enlace va cifrado y con vencimiento; nunca en el texto, los avisos ni los respaldos)
//   tt_ok     dice que ya lo aprobó            tt_open   el equipo ya entró: carga las monedas
//   tt_again  hace falta otro QR        tt_other  lo mismo, porque se abrió OTRA cuenta (no la del pedido)
//   tt_code   TikTok le mandó un código y aquí se le pide        tt_code_sent  lo escribió: cifrado, y se borra al usarlo o a los minutos
// Mismas reglas en el back: src/lib/tiktok.js.

/** Tope por pedido: el paquete más grande a la venta (decisión del dueño, 29 dic 2026; antes 2.000). Es lo más que puede costar
 *  una captura falsa o una cuenta bloqueada: por eso el dinero se mira en el banco antes de confirmar. */
export const TIKTOK_MAX_COINS = 30_000;
/** Versión del aviso que el cliente acepta antes de comprar (18 años, su cuenta, que se abre una sesión). Viaja en el dato
 *  `terms` del producto y el servidor lo exige. Al cambiar lo que dice el aviso, cambiarla en los dos lados. */
export const TIKTOK_TERMS = "2026-12-29";
/** Cuánto vale el QR en la página del cliente. El de TikTok dura unos 2 minutos y el equipo tarda unos segundos en pegarlo. */
export const TIKTOK_QR_SECONDS = 100;
/** Cuánto vale su «Estoy listo». */
export const TIKTOK_READY_SECONDS = 15 * 60;
/** Cuánto espera la casilla a que escriba el código que le mandó TikTok, y cuánto se guarda ese código. */
export const TIKTOK_CODE_SECONDS = 10 * 60;
export const TIKTOK_CODE_KEEP_SECONDS = 5 * 60;

/** A dónde manda TikTok ese código: mensaje de texto o correo. */
export const tiktokVia = (raw: unknown): "phone" | "email" | null => (raw === "phone" || raw === "email" ? raw : null);
/** El código que escribió, limpio («123 456» → «123456»), o null si no puede ser uno: de 4 a 8 cifras, o 6 letras y números. Si pegó el
 *  mensaje entero de TikTok, el único número de ese largo que tenga. */
export function tiktokOtp(raw: unknown): string | null {
  if (typeof raw !== "string" || raw.length > 400) return null;
  const t = raw.replace(/[\s\u200b.–—-]/g, "").toUpperCase();
  if (/^\d{4,8}$/.test(t) || /^(?=\D*\d)[A-Z0-9]{6}$/.test(t)) return t;
  const found = /\s/.test(raw.trim()) ? raw.split(/[^\p{L}\p{N}_@]+/u).filter((n) => /^\d{4,8}$/.test(n)) : null; // no el final de «Hola1234»
  return found?.length === 1 ? found[0] : null;
}

/** Monedas de un producto («tiktok-1000-monedas» → 1000) o 0 si no es de TikTok. */
export const tiktokCoins = (id: string): number => Number(/^tiktok-(\d+)-monedas$/.exec(id)?.[1] ?? 0);

/** Usuario de TikTok sin @ y en minúsculas, o null si no puede serlo. Acepta también el enlace de su perfil. */
export function tiktokUser(raw: unknown): string | null {
  const t = String(raw ?? "").trim(), link = /^(?:https?:\/\/)?(?:www\.|m\.)?tiktok\.com\/@([^/?#\s]+)/i.exec(t);
  const user = (link ? link[1] : t.replace(/^@/, "")).toLowerCase();
  // Regla de TikTok: letras, números, «_» y «.», sin terminar en punto; de 2 a 24.
  return /^[a-z0-9_.]{1,23}[a-z0-9_]$/.test(user) ? user : null;
}

/**
 * Enlace del QR con el que TikTok inicia sesión, o null si es cualquier otra cosa. Solo las dos formas que usa TikTok (leídas
 * de sus QR el 29 dic 2026): www.tiktok.com/t/<código>/ y www.tiktok.com/passport/web/scan_index/?…&token=…
 * TikTok tiene además enlaces que saltan a otra web (/link/v2?target=…): por eso no basta con mirar el dominio.
 */
export function tiktokQrUrl(raw: unknown): string | null {
  const t = typeof raw === "string" ? raw.trim() : "";
  if (!t || t.length > 600) return null;
  let u: URL;
  try { u = new URL(t); } catch { return null; }
  if (u.protocol !== "https:" || u.host !== "www.tiktok.com" || u.username || u.password || u.hash) return null;
  const short = /^\/t\/([A-Za-z0-9_-]{6,60})\/?$/.exec(u.pathname);
  if (short) return u.search ? null : `https://www.tiktok.com/t/${short[1]}/`;
  if (!/^\/passport\/web\/scan_index\/?$/.test(u.pathname)) return null;
  const token = u.searchParams.getAll("token");
  if (token.length !== 1 || !/^[\w.=+/-]{20,200}$/.test(token[0])) return null;
  for (const [k, v] of u.searchParams) {
    if (k === "token") continue;
    if (k === "next_url" ? v !== "https://www.tiktok.com/passport/web/scan_qrcode/" : !/^[\w.-]{0,80}$/.test(v)) return null;
  }
  // Más largo no cabe en el dibujo del QR (lib/qr.ts): mejor decirlo al pegarlo que dejar al cliente sin su imagen.
  return u.href.length > 412 ? null : u.href;
}

/** Cómo está dibujado el QR («3L6»: versión, nivel de corrección y máscara; lib/qrRead.ts), si viene bien escrito. */
export const qrLook = (raw: unknown): { look?: string } => (typeof raw === "string" && /^(?:[1-9]|1[0-5])[LMQH][0-7]$/.test(raw) ? { look: raw } : {});

/** Paso del QR (lo manda el chat; null si el pedido no lleva monedas de TikTok o no está en «processing»). */
export interface TiktokState {
  /** start: aún no toca «Estoy listo» (con `id`: lo tocó y venció sin que le llegara un QR) · again: hay que repetirlo · waiting: listo, espera el QR · qr: lo tiene en pantalla ·
   *  expired: se venció · approved: dice que ya lo aprobó · code: tiene que escribir el código que le mandó TikTok · code_sent: ya lo escribió · open: ya entramos */
  step: "start" | "again" | "waiting" | "qr" | "expired" | "approved" | "code" | "code_sent" | "open";
  /** Mensaje de ese paso (0 = ninguno). Se devuelve en cada acción: si ya cambió, el servidor no la aplica a otro QR. */
  id: number;
  /** Segundos que le quedan al QR («qr»), a su «Estoy listo» («waiting»), a la casilla («code») o al código guardado («code_sent»), contados por el servidor. En «code_sent», 0 = ya se borró. */
  left?: number;
  /** Usuario al que van las monedas, sin @. */
  user: string | null;
  /** Con «again»: se abrió otra cuenta (el cliente tenía otra puesta en su app) o no llegó a escribir el código; no es que el QR fallara.
   *  Con «open»: lo segundo. */
  why?: "account" | "code";
  /** Con «code» y «code_sent»: a dónde le mandó TikTok el código, y si el anterior no sirvió. */
  via?: "phone" | "email";
  bad?: true;
  /** Ya habíamos entrado a su cuenta y nadie ha dicho que cerró la sesión (TikTok puede pedir un código también al comprar). */
  inside?: true;
}
/** Con la casilla vencida mientras se mira, el servidor aún no ha dicho por qué cambió el paso. */
export const whyNow = (t: Pick<TiktokState, "why"> & { step: string }, step: string) => (step !== "code" && t.step === "code" ? "code" as const : t.why);
/** Pasos del código: el cliente lo está buscando o ya lo escribió. */
export const codeStep = (step?: string | null) => step === "code" || step === "code_sent";
