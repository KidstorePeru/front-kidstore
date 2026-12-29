// El QR de inicio de sesión de TikTok: se lee de la captura aquí mismo, en el navegador, y al servidor solo viaja su enlace.
// La imagen no se sube ni se guarda, y el enlace no se muestra ni se escribe en ningún registro.
import { scanQr } from "@/lib/qrRead";
import { type TiktokState, tiktokQrUrl } from "@/lib/tiktok";
import { call } from "./net";
import { tiktokError } from "./tiktok";

const SIDE = 4096; // una foto más grande que esto se reduce antes de leerla

async function pixels(file: Blob): Promise<ImageData | null> {
  const image = await createImageBitmap(file).catch(() => null);
  if (!image) return null;
  try {
    const k = Math.min(1, SIDE / Math.max(image.width, image.height)), canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(image.width * k)); canvas.height = Math.max(1, Math.round(image.height * k));
    const g = canvas.getContext("2d", { willReadFrequently: true });
    g?.drawImage(image, 0, 0, canvas.width, canvas.height);
    return g?.getImageData(0, 0, canvas.width, canvas.height) ?? null;
  } finally { image.close(); }
}

/** Lo que se manda de un QR: su enlace y cómo está dibujado, para que al cliente le salga igual que el que se copió. */
export interface TiktokQr { url: string; look?: string }
type Found = (TiktokQr & { other: false }) | { url: null; other: boolean };

/** El QR de TikTok que haya en la imagen. `other`: hay un QR, pero de otra cosa. */
export async function readTiktokQr(file: Blob): Promise<Found> {
  try {
    const image = await pixels(file), qr = image && scanQr(image, (t) => !!tiktokQrUrl(t)), url = tiktokQrUrl(qr?.text);
    return qr && url ? { url, look: qr.look, other: false } : { url: null, other: !!qr };
  } catch { return { url: null, other: false }; }
}
/** El primer QR de TikTok entre varias imágenes. */
export async function findTiktokQr(files: Blob[]): Promise<Found> {
  let other = false;
  for (const f of files) {
    const r = await readTiktokQr(f);
    if (r.url) return r;
    other ||= r.other;
  }
  return { url: null, other };
}

/** Al pedir otro QR · `other`: se abrió una cuenta que no es la del pedido · `closed`: ya se quitó la tarjeta y se cerró la sesión. */
export interface TiktokAgain { other?: true; closed?: true }
export type TiktokAsk = ({ action: "qr"; id: number } & TiktokQr) | { action: "code"; via: "phone" | "email"; id: number } | ({ action: "open" | "again"; id: number } & TiktokAgain) | { action: "user"; user: string; id: number };
/** `tiktok`: cómo quedó (también cuando no se hizo porque el paso ya era otro) · `unsure`: no se sabe si se guardó. */
export async function postTiktok(dbId: string, body: TiktokAsk): Promise<{ tiktok?: TiktokState; error?: string; code?: string; retry?: boolean; unsure?: boolean }> {
  const { ok, status, json, late } = await call(`/api/admin-orders/${dbId}/tiktok`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const tiktok = json.tiktok && typeof json.tiktok === "object" ? json.tiktok as TiktokState : undefined;
  if (ok && json.success) return { tiktok };
  const { text, retry } = tiktokError({ status, late, code: json.code, error: json.error }, body.action);
  return { tiktok, error: text, code: typeof json.code === "string" ? json.code : undefined, retry, unsure: !status || status >= 500 };
}

/** El código que escribió el cliente: se pide aparte y solo se ve en la barra; no va con los mensajes ni se guarda aquí.
 *  `gone`: ya se borró. */
export async function readTiktokOtp(dbId: string): Promise<{ id: number; otp: string } | { gone: boolean }> {
  const { ok, status, json } = await call(`/api/admin-orders/${dbId}/tiktok`, { cache: "no-store" });
  return ok && typeof json.otp === "string" ? { id: Number(json.id), otp: json.otp } : { gone: status === 410 };
}
