// A dónde se vuelve después de entrar (?next=…). Solo rutas de esta web: una sola «/» al principio, nada de «//» ni «/\»,
// que un enlace malicioso usaría para sacar al cliente a otro sitio recién iniciada la sesión.
export const AUTH_PAGES = /^\/(login|register|forgot-password|reset-password)(?=[/?#]|$)/;
const internal = (p: string) => /^\/(?![/\\])/.test(p) && !/[\\\u0000-\u001f]/.test(p);

export function safeNext(raw: string | null | undefined, fallback = "/"): string {
  if (!raw || !internal(raw)) return fallback;
  try {
    const url = new URL(raw, "https://interno.invalid");
    const path = url.pathname + url.search + url.hash;
    // Se mira otra vez ya resuelta: «/a/../..//otro.com» termina siendo «//otro.com».
    return url.host === "interno.invalid" && internal(path) && !AUTH_PAGES.test(path) ? path : fallback;
  } catch { return fallback; }
}
