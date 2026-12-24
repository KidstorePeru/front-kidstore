// Correo de la compra. Tiene que valer aquí lo mismo que en el servidor (back: orders.controller.js, cleanEmail y EMAIL_RE):
// si no, el cliente se entera de que está mal cuando ya pagó.
const VALID = /^[^\s@<>()[\],;:"\\]+@[^\s@<>()[\],;:"\\]+\.[^\s@<>()[\],;:"\\]+$/;

/** Como se envía: sin espacios ni letras invisibles, ni un punto o una coma pegados al final. */
export const cleanEmail = (raw: string) => raw.normalize("NFKC").replace(/[\u00AD\u200B-\u200F\u2028-\u202E\u2060-\u2064\uFEFF]/g, "").trim().replace(/[.,;:]+$/, "");
export const validEmail = (raw: string) => { const v = cleanEmail(raw); return v.length <= 255 && VALID.test(v); };

// Correo mal escrito (gmial.com → gmail.com): el enlace del pedido se perdería. Solo se sugiere, nunca se bloquea.
const COMMON = ["gmail.com", "hotmail.com", "outlook.com", "yahoo.com", "icloud.com", "hotmail.es", "outlook.es", "yahoo.es"];
// Se parecen a los de arriba, pero existen.
const REAL = new Set([...COMMON, "mail.com", "gmx.com", "ymail.com", "live.com", "aol.com", "msn.com", "me.com", "email.com",
  "hotmail.co.uk", "hotmail.fr", "hotmail.it", "yahoo.fr", "yahoo.it", "yahoo.com.mx", "yahoo.com.ar", "yahoo.com.br", "outlook.fr", "outlook.it", "outlook.cl", "outlook.com.br"]);

/** Cuántas letras cambian entre dos palabras (dos letras cruzadas cuentan como un solo error). */
function distance(a: string, b: string): number {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array<number>(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) {
    d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
  }
  return d[a.length][b.length];
}

/** El correo corregido, o null si no parece haber error. */
export function emailHint(raw: string): string | null {
  const m = raw.trim().match(/^([^\s@]+)@([^\s@]+)$/);
  if (!m) return null;
  const domain = m[2].toLowerCase().replace(/[.,]+$/, "");
  if (REAL.has(domain)) return domain === m[2].toLowerCase() ? null : `${m[1]}@${domain}`;
  // «gmail» a secas, «gmail.con», «gmail.co»: el nombre está bien y falla el final.
  const [name, ...rest] = domain.split(".");
  const family = COMMON.find((c) => c.split(".")[0] === name);
  if (family) return /^(|c|co|con|cm|cmo|om|ocm|comm|coom|vom|xom|cim|como|net|pe)$/.test(rest.join(".")) ? `${m[1]}@${family}` : null;
  let best: string | null = null, min = 3;
  for (const c of COMMON) { const k = distance(domain, c); if (k < min) { min = k; best = c; } }
  // Con dos letras distintas solo si empieza igual y es largo: si no, podría ser otro correo de verdad.
  return best && (min === 1 || (domain[0] === best[0] && domain.length >= 9)) ? `${m[1]}@${best}` : null;
}
