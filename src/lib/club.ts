// Club de Fortnite Global (dic 2026). Al comprarlo el cliente ya no da sus datos: tras verificar el pago
// elige en el chat de su pedido cómo activarlo:
//   - "code"   él mismo, con un código (KS-XXXX-XXXX-XXXX) que canjea en kidstoreperu.net/club;
//   - "access" nosotros, con el acceso a su cuenta (botón seguro).
// El código lo pega el equipo en el panel y el servidor arma el mensaje (back: lib/club.js, mismo formato).

import { CLUB_CODE_PRODUCT, clubCodeOption } from "./paymentProof";

export const CLUB_REDEEM_URL = "https://www.kidstoreperu.net/club";

/** Estado del Club en un pedido (lo manda el chat; null si el pedido no lleva el Club Global). */
export interface ClubState {
  /** Puede elegir (el Club es lo único del pedido que necesita su cuenta). */
  option: boolean;
  /** Lo último que eligió. */
  choice: "code" | "access" | null;
  /** Ya le enviamos al menos un código. */
  codeSent: boolean;
  /** Se lo activa él con un código (enviado o por enviar) y no se sabe si ya lo canjeó. */
  codePending?: boolean;
  /** Se lo activa él con un código que ya le enviamos. */
  byCode?: boolean;
}

/** ¿El Club de ese pedido va con un código (lo eligió, o todavía puede elegirlo)? Junto a algo que pide su cuenta o a un regalo no
 *  se puede elegir: se activa entrando a su cuenta. */
export const clubGoesByCode = (slugs: string[], choice?: "code" | "access" | null) => choice === "code" || (choice !== "access" && clubCodeOption(slugs));

// KS- y de 2 a 6 grupos de letras y números (hoy: KS-5P7P-KTCB-V0PQ).
const CODE_RE = /\bKS(?:-[A-Z0-9]{2,12}){2,6}\b/;

/** Código del Club dentro de un texto (el código solo, el enlace o el mensaje completo), o null. */
export function parseClubCode(text: string | null | undefined): string | null {
  const m = String(text ?? "").toUpperCase().match(CODE_RE);
  return m && m[0].length <= 40 ? m[0] : null;
}

/** ¿Es el mensaje del código (el que da nuestra otra web) y no un texto cualquiera que lo menciona? */
export function clubMessageCode(text: string): string | null {
  const code = parseClubCode(text);
  if (!code) return null;
  const rest = text.replace(/https?:\/\/(www\.)?kidstoreperu\.net\/club\S*/gi, "").toUpperCase().replaceAll(code, "").trim();
  // Solo el código (o el enlace), o el mensaje completo de siempre.
  return !rest || /C[OÓ]DIGO DEL CLUB|FORTNITE CREW CODE/.test(rest) ? code : null;
}

export const clubRedeemUrl = (code: string) => `${CLUB_REDEEM_URL}#codigo=${encodeURIComponent(code)}`;

/** Los Clubs de un pedido y los códigos que faltan (el servidor cuenta igual: back lib/club.js → clubCodesLeft).
 *  `only`: no lleva nada más, así que con el último código el pedido queda entregado. */
export function clubPlan(items: { slug?: string; quantity: number }[], codes: string[]) {
  const units = items.reduce((n, i) => n + (i.slug === CLUB_CODE_PRODUCT ? i.quantity : 0), 0);
  return { units, only: items.length > 0 && items.every((i) => i.slug === CLUB_CODE_PRODUCT), left: Math.max(0, units - new Set(codes).size) };
}

/** Los últimos `units` códigos distintos, en el orden en que llegaron (si uno se cambió por otro, cuenta el nuevo). */
export function lastCodes(all: (string | undefined)[], units: number): string[] {
  const codes = all.filter((c): c is string => !!c);
  return codes.filter((c, i) => codes.lastIndexOf(c) === i).slice(-Math.max(1, units));
}
