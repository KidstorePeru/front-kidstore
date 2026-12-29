// Lo que no se dibuja del paso de TikTok (TiktokStep.tsx): qué toca según los segundos que quedan y el QR hecho imagen.
import { qrMatrix } from "@/lib/qr";
import type { TiktokState } from "@/lib/tiktok";

/** El paso y cuándo se leyó. El tiempo sale de los segundos que dio el servidor: la hora del celular puede estar cambiada. */
export type TiktokRead = TiktokState & { at: number };
let lastTick = 0, lastDate = 0, slept = 0;
/** Segundos desde que se abrió la página, con lo que el celular estuvo dormido (ese reloj se le puede parar y el QR ya venció). */
export const uptime = () => {
  const tick = performance.now(), date = Date.now(), gap = date - lastDate - (tick - lastTick);
  if (lastDate && gap > 1500) slept += gap;
  lastTick = tick; lastDate = date;
  return (tick + slept) / 1000;
};
export const readNow = (t: TiktokState | null | undefined): TiktokRead | null => (t ? { ...t, at: uptime() } : null);
export const secondsLeft = (t: TiktokRead, now = uptime()) => Math.max(0, Math.ceil((t.left ?? 0) - (now - t.at)));
/** El paso que se ve: al acabarse el tiempo no espera al servidor («waiting» vuelve al botón, «qr» pasa a vencido y la casilla del
 *  código se cierra). Con la cuenta ya abierta no tiene que empezar de nuevo. */
export const stepNow = (t: TiktokRead, now = uptime()): TiktokState["step"] =>
  !["waiting", "qr", "code"].includes(t.step) || secondsLeft(t, now) ? t.step : t.step === "qr" ? "expired" : t.step === "waiting" ? "start" : t.inside ? "open" : "again";

/** Las tres paradas de la tarjeta: avisa (0), aprueba (1) y cargamos (2). Nunca vuelve atrás: repetir es seguir en la misma. */
export const stageOf = (step: TiktokState["step"], t: Pick<TiktokState, "inside">): 0 | 1 | 2 => (step === "open" || t.inside ? 2 : step === "start" ? 0 : 1);

/** Tocó «Aprobar en TikTok»: al volver se le pregunta cómo le fue, aunque el celular haya recargado la página. Solo se guarda el
 *  número del paso, nunca el enlace. */
const WENT = "ks-tt-went";
export const markWent = (id: number) => { try { sessionStorage.setItem(WENT, String(id)); } catch { /* sin almacenamiento */ } };
export const wentFor = (id: number) => { try { return id > 0 && sessionStorage.getItem(WENT) === String(id); } catch { return false; } };

/** ¿Ese enlace abre la app de TikTok al tocarlo? TikTok lo declara para /t/… (apple-app-site-association, leído el 29 dic 2026); la
 *  forma larga (/passport/web/scan_index) no está en su lista de iPhone y se quedaría en el navegador. */
export const opensApp = (url: string) => url.startsWith("https://www.tiktok.com/t/");

/** 83 → «1:23». */
export const clockText = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

/** «start» con número: tocó «Estoy listo» y se acabó el tiempo sin que le llegara un QR. */
export const missedIt = (step: TiktokState["step"], t: Pick<TiktokState, "id">) => step === "start" && t.id > 0;

/** Lo que le toca hacer, dicho con el chat a pantalla completa; null = esperar. */
export function tiktokCall(step: TiktokState["step"], EN: boolean, t: Pick<TiktokState, "id" | "why" | "user">): { title: string; label: string } | null {
  const say = (es: string, en: string, les: string, len: string) => ({ title: EN ? en : es, label: EN ? len : les }), see = ["Ver el paso", "See the step"] as const;
  if (missedIt(step, t)) return say("Pasaron 15 minutos y no alcanzamos a atenderte. Toca «Estoy listo» otra vez cuando puedas", "15 minutes went by and we couldn't get to you. Tap “I'm ready” again whenever you can", ...see);
  if (step === "again" && t.why === "account") return say(`Se abrió otra cuenta. En TikTok cámbiate a ${t.user ? `@${t.user}` : "la tuya"} y toca «Estoy listo»`, `A different account was opened. On TikTok, switch to ${t.user ? `@${t.user}` : "yours"} and tap “I'm ready”`, ...see);
  if (step === "again" && t.why === "code") return say("Se pasó el tiempo del código. Toca «Estoy listo» otra vez", "Time's up for the code. Tap “I'm ready” again", ...see);
  switch (step) {
    case "start":   return say("Falta un paso: aprobar en TikTok", "One step left: approve on TikTok", ...see);
    case "again":   return say("Hay que aprobar otra vez en TikTok", "You need to approve again on TikTok", ...see);
    case "qr":      return say("Ya puedes aprobar en TikTok. Dura poco", "You can approve on TikTok now. It doesn't last long", "Ir a aprobar", "Go approve");
    case "expired": return say("Se acabó el tiempo para aprobar", "Time to approve is up", ...see);
    case "code":    return say("TikTok te mandó un código. Va en la casilla, no en el chat", "TikTok sent you a code. It goes in the box, not in the chat", "Ir a la casilla", "Go to the box");
    default:        return null;
  }
}

const CRC = Uint32Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n; });
const u32 = (n: number) => [n >>> 24, (n >>> 16) & 255, (n >>> 8) & 255, n & 255];
function chunk(type: string, data: number[]): number[] {
  const body = [...new TextEncoder().encode(type), ...data];
  return [...u32(data.length), ...body, ...u32(~body.reduce((c, b) => CRC[(c ^ b) & 255] ^ (c >>> 8), -1))];
}

/**
 * El QR como imagen PNG con su margen blanco. Se escribe byte a byte y no con un lienzo (<canvas>) porque hay celulares y
 * navegadores que lo devuelven en blanco o revuelto (lib/paymentProof.ts → canvasWorks): se guardaría un QR que no se lee.
 * Con `look` sale con el mismo dibujo que el de TikTok: distinto, parecía que se había mandado otro.
 */
export function qrPng(text: string, look?: string): Uint8Array<ArrayBuffer> {
  const m = qrMatrix(text, look), n = m.length + 8, scale = Math.ceil(900 / n), side = n * scale;
  // Un bit por punto (1 = blanco); cada fila empieza con el byte de su filtro (0: ninguno).
  const row = 1 + Math.ceil(side / 8), raw = new Uint8Array(row * side);
  for (let y = 0; y < side; y++) for (let x = 0; x < side; x++) {
    if (!m[Math.floor(y / scale) - 4]?.[Math.floor(x / scale) - 4]) raw[y * row + 1 + (x >> 3)] |= 128 >> (x & 7);
  }
  // Sin comprimir: son unos 100 KB que no viajan por la red.
  const z = [0x78, 1];
  for (let i = 0; i < raw.length; i += 65535) {
    const part = raw.subarray(i, i + 65535), len = part.length;
    z.push(i + len === raw.length ? 1 : 0, len & 255, len >> 8, ~len & 255, (~len >> 8) & 255);
    for (const b of part) z.push(b);
  }
  let a = 1, b = 0;
  for (const v of raw) { a = (a + v) % 65521; b = (b + a) % 65521; }
  z.push(...u32(((b << 16) | a) >>> 0));
  return Uint8Array.from([137, 80, 78, 71, 13, 10, 26, 10, ...chunk("IHDR", [...u32(side), ...u32(side), 1, 0, 0, 0, 0]), ...chunk("IDAT", z), ...chunk("IEND", [])]);
}
