// Pedidos con comprobante de pago (dic 2026).
// Con el interruptor del panel encendido, los pedidos de esos productos de Fortnite solo se
// crean si el cliente sube la captura de su pago, y se siguen por el chat del pedido. Hay un
// interruptor por grupo: pavos, paquetes y pases (pases incluye el Club de Fortnite).
// El servidor lo vuelve a comprobar (back: lib/paymentProof.js, mismo criterio).

export const PROOF_FLOW_KEY = "flow:comprobante"; // pavos
export const PROOF_FLOW_KEYS = {
  pavos: PROOF_FLOW_KEY,
  paquetes: "flow:comprobante:paquetes",
  pases: "flow:comprobante:pases",
  wildrift: "flow:comprobante:wildrift", // Wild Rift: Wild Cores y paquetes
  marvelrivals: "flow:comprobante:marvelrivals", // Marvel Rivals: Lattices (por UID)
} as const;

/** Paquetes de Wild Rift (sus slugs no siguen un patrón: añadir aquí y en el back los nuevos). */
export const WR_BUNDLES = ["regalo-estelacornio", "bendicion-celestial"];
export type ProofFlowGroup = keyof typeof PROOF_FLOW_KEYS;

export type ProductGroup = "pavos" | "paquetes" | "club" | "pases" | "wrcores" | "wrpaquetes" | "mrlattices";

export function productGroup(slug: string): ProductGroup | null {
  if (/^pavos-\d+$/.test(slug)) return "pavos";
  if (/^(pack-[a-z0-9-]+|[a-z0-9-]+-pack)$/.test(slug)) return "paquetes";
  if (/^club-(turquia|xbox)$/.test(slug)) return "club";
  if (/^pase-[a-z0-9-]+$/.test(slug)) return "pases";
  if (/^wild-cores-\d+$/.test(slug)) return "wrcores";
  if (WR_BUNDLES.includes(slug)) return "wrpaquetes";
  if (/^lattices-\d+$/.test(slug)) return "mrlattices";
  return null;
}

/** Interruptor que manda en ese producto (null = ninguno). */
export function proofFlowKeyFor(slug: string): string | null {
  const g = productGroup(slug);
  if (!g) return null;
  if (g === "club") return PROOF_FLOW_KEYS.pases;
  if (g === "wrcores" || g === "wrpaquetes") return PROOF_FLOW_KEYS.wildrift;
  if (g === "mrlattices") return PROOF_FLOW_KEYS.marvelrivals;
  return PROOF_FLOW_KEYS[g];
}

export const itemNeedsProof = (slug: string) => proofFlowKeyFor(slug) !== null;

/** ¿Este producto va por comprobante + chat ahora mismo? */
export function proofFlowOnFor(slug: string, overrides: Record<string, boolean>): boolean {
  const key = proofFlowKeyFor(slug);
  return !!key && overrides[key] === true;
}

export function cartNeedsProof(slugs: string[], overrides: Record<string, boolean>): boolean {
  return slugs.some((s) => proofFlowOnFor(s, overrides));
}

/**
 * Cómo se entrega: regalo (pases), cuenta de Xbox (Club vía Xbox), cuenta de Wild Rift,
 * Wild Rift + Fortnite en el mismo pedido ("multi"), por UID (Marvel Rivals, sin acceso) o
 * acceso a la cuenta de Epic. Los Lattices no cambian cómo se entrega lo demás del pedido.
 */
export type DeliveryKind = "access" | "xbox" | "gift" | "wildrift" | "multi" | "uid";
const isWildRift = (s: string) => ["wrcores", "wrpaquetes"].includes(productGroup(s) ?? "");
export function deliveryKind(all: string[]): DeliveryKind {
  const slugs = all.filter((s) => productGroup(s) !== "mrlattices");
  if (all.length && !slugs.length) return "uid";
  if (slugs.length && slugs.every((s) => productGroup(s) === "pases")) return "gift";
  const wr = slugs.filter(isWildRift).length;
  if (wr && wr === slugs.length) return "wildrift";
  if (wr) return "multi";
  if (slugs.includes("club-xbox")) return "xbox";
  return "access";
}

/** ¿Hay que pedirle el acceso a su cuenta? (no en regalos ni en recargas por UID) */
export const needsAccess = (kind: DeliveryKind) => kind !== "gift" && kind !== "uid";

/** Enlace de seguimiento del pedido (el código lo da el servidor al guardarlo). */
export const trackPath = (token: string) => `/mi-pedido?c=${encodeURIComponent(token)}`;

const MAX_SIDE = 1600;           // px: se lee bien un comprobante y pesa poco
const MAX_INPUT = 15 * 1024 * 1024;

export interface PreparedProof {
  /** JPEG en base64 (sin "data:…") listo para enviar. */
  data: string;
  /** Vista previa (data URL). */
  preview: string;
  bytes: number;
}

/**
 * Reduce la foto del comprobante (máx. 1600 px) y la convierte a JPEG en el navegador:
 * capturas de 3–8 MB quedan en ~150–400 KB y el pedido se envía rápido con datos móviles.
 */
export async function prepareProof(file: File): Promise<PreparedProof> {
  if (!file.type.startsWith("image/")) throw new Error("not-image");
  if (file.size > MAX_INPUT) throw new Error("too-big");
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("unreadable"));
      el.src = url;
    });
    const scale = Math.min(1, MAX_SIDE / Math.max(img.naturalWidth, img.naturalHeight));
    const w = Math.max(1, Math.round(img.naturalWidth * scale));
    const h = Math.max(1, Math.round(img.naturalHeight * scale));
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("unreadable");
    ctx.fillStyle = "#fff"; // capturas PNG con transparencia: fondo blanco
    ctx.fillRect(0, 0, w, h);
    ctx.drawImage(img, 0, 0, w, h);
    const preview = canvas.toDataURL("image/jpeg", 0.85);
    const data = preview.slice(preview.indexOf(",") + 1);
    return { data, preview, bytes: Math.round(data.length * 0.75) };
  } finally {
    URL.revokeObjectURL(url);
  }
}
