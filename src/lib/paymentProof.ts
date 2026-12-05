// Pedidos con comprobante de pago (dic 2026).
// Con el interruptor del panel "flow:comprobante" encendido, los pedidos que llevan pavos de
// Fortnite solo se crean si el cliente sube la captura de su pago. El servidor lo vuelve a
// comprobar (esto es solo para mostrar el paso a tiempo).

export const PROOF_FLOW_KEY = "flow:comprobante";

/** Mismo criterio que el servidor (back: lib/paymentProof.js → itemNeedsProof). */
export const itemNeedsProof = (slug: string) => /^pavos-\d+$/.test(slug);

export function cartNeedsProof(slugs: string[], overrides: Record<string, boolean>): boolean {
  return overrides[PROOF_FLOW_KEY] === true && slugs.some(itemNeedsProof);
}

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
