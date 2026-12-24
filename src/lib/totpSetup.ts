// Crear la clave del segundo paso desde el navegador (pestaña Seguridad). La clave no se envía ni se guarda en ningún
// sitio: el dueño la copia a mano en Railway. Lo que comprueba el servidor está en lib/totp.ts.

const ABC = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";

/** Clave nueva al azar: 32 letras (160 bits, lo que recomienda el estándar). */
export function newTotpSecret(): string {
  return Array.from(crypto.getRandomValues(new Uint8Array(32)), (b) => ABC[b & 31]).join("");
}

/** En grupos de 4, para copiarla a mano sin perderse. */
export const inGroups = (secret: string) => secret.match(/.{1,4}/g) ?? [];

/** Enlace que entienden las apps de códigos (es también lo que lleva el QR). 6 cifras cada 30 s es lo normal: no se dice,
 *  y así el QR sale más simple y se lee mejor. */
export const otpauthUrl = (secret: string) => `otpauth://totp/KidStore:Panel?secret=${secret}&issuer=KidStore`;

const bytes = (secret: string) => {
  const out: number[] = [];
  let bits = 0, acc = 0;
  for (const ch of secret) {
    acc = ((acc << 5) | ABC.indexOf(ch)) & 0xfff;
    bits += 5;
    if (bits >= 8) { bits -= 8; out.push((acc >> bits) & 255); }
  }
  return new Uint8Array(out);
};

/** ¿Se puede probar aquí? El navegador solo deja calcularlo en una página segura (https). */
export const canTestCode = () => typeof crypto !== "undefined" && !!crypto.subtle;

async function codeAt(key: CryptoKey, step: number): Promise<string> {
  const counter = new DataView(new ArrayBuffer(8));
  counter.setUint32(0, Math.floor(step / 2 ** 32));
  counter.setUint32(4, step >>> 0);
  const h = new Uint8Array(await crypto.subtle.sign("HMAC", key, counter.buffer));
  const at = h[19] & 15;
  const n = ((h[at] & 127) << 24) | (h[at + 1] << 16) | (h[at + 2] << 8) | h[at + 3];
  return String(n % 1_000_000).padStart(6, "0");
}

/** ¿Ese código es el de ahora? "clock": es de esa clave, pero el reloj del celular va muy adelantado o atrasado. */
export async function testCode(secret: string, code: string, now = Date.now()): Promise<"ok" | "wrong" | "clock"> {
  const key = await crypto.subtle.importKey("raw", bytes(secret), { name: "HMAC", hash: "SHA-1" }, false, ["sign"]);
  const step = Math.floor(now / 30_000);
  for (const d of [0, -1, 1]) if ((await codeAt(key, step + d)) === code) return "ok";
  for (let d = 2; d <= 20; d++) for (const s of [step - d, step + d]) if ((await codeAt(key, s)) === code) return "clock";
  return "wrong";
}
