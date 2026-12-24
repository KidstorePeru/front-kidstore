// Freno del acceso al panel (contraseña y código). Sin claves ni red: se prueba solo en tests/acceso-panel.test.mjs.
// Los contadores están en memoria (Railway corre una sola instancia) y cuelgan de globalThis porque Next empaqueta
// proxy.ts y cada ruta por separado: con una variable normal cada uno tendría su propia cuenta.

export const WINDOW_MS = 15 * 60_000;
export const MAX_PER_KEY = 5;
export const MAX_GLOBAL = 30;
const MAX_KEYS = 5_000;

interface Count { n: number; resetAt: number }
/** Turno de un intento: guarda QUÉ contadores subió, para devolver justo esos si acierta. */
export interface Turn { wait: number; own?: Count; all?: Count }

export interface LoginGuard {
  /** Cuenta el intento YA (antes de cualquier await). `wait` > 0: no se deja intentar; son los ms que faltan. */
  take(key: string, known: boolean, now?: number): Turn;
  /** El intento no era una equivocación: se devuelve. `clear`: además entró, y su cuenta vuelve a cero. */
  giveBack(turn: Turn, key?: string, clear?: boolean): void;
  wait(key: string, known: boolean, now?: number): number;
  /** Intentos que le quedan a esa conexión. */
  left(key: string, now?: number): number;
  /** Fallos de todo internet en los últimos 15 min (equipos desconocidos). */
  recent(now?: number): number;
  size(): number;
}

export function createLoginGuard(maxKeys = MAX_KEYS): LoginGuard {
  const keys = new Map<string, Count>();
  let all: Count = { n: 0, resetAt: 0 };

  const live = (key: string, now: number) => {
    const c = keys.get(key);
    return c && c.resetAt > now ? c : undefined;
  };
  // Un equipo conocido (cookie firmada) no depende de lo que haga el resto de internet: un ataque desde fuera ya no
  // deja fuera al dueño. Su propio límite de 5 sí le vale.
  const wait: LoginGuard["wait"] = (key, known, now = Date.now()) => {
    const own = live(key, now);
    if (own && own.n >= MAX_PER_KEY) return own.resetAt - now;
    if (!known && all.resetAt > now && all.n >= MAX_GLOBAL) return all.resetAt - now;
    return 0;
  };
  const room = (now: number) => {
    if (keys.size < maxKeys) return;
    for (const [k, c] of keys) if (c.resetAt <= now) keys.delete(k);
    for (const k of keys.keys()) { if (keys.size < maxKeys) break; keys.delete(k); } // las más antiguas primero
  };

  return {
    wait,
    take(key, known, now = Date.now()) {
      const ms = wait(key, known, now);
      if (ms > 0) return { wait: ms };
      let own = live(key, now);
      if (!own) { keys.delete(key); room(now); own = { n: 0, resetAt: now + WINDOW_MS }; keys.set(key, own); }
      own.n += 1;
      if (known) return { wait: 0, own };
      if (all.resetAt <= now) all = { n: 0, resetAt: now + WINDOW_MS };
      all.n += 1;
      return { wait: 0, own, all };
    },
    giveBack(turn, key, clear = false) {
      if (turn.own) turn.own.n = Math.max(0, turn.own.n - 1);
      if (turn.all) turn.all.n = Math.max(0, turn.all.n - 1);
      if (clear && key) keys.delete(key);
    },
    left: (key, now = Date.now()) => Math.max(0, MAX_PER_KEY - (live(key, now)?.n ?? 0)),
    recent: (now = Date.now()) => (all.resetAt > now ? all.n : 0),
    size: () => keys.size,
  };
}

const shared = globalThis as typeof globalThis & { __ksLoginGuard?: LoginGuard };
export const loginGuard = () => (shared.__ksLoginGuard ??= createLoginGuard());

/** Una conexión con IPv6 tiene millones de direcciones: se cuenta su bloque /64. IPv4, la dirección entera. */
export function ipKey(raw: string): string {
  const ip = raw.trim().toLowerCase().replace(/^\[/, "").replace(/\](:\d+)?$/, "").replace(/%.*$/, "");
  const v4 = ip.match(/^(?:::ffff:)?(\d{1,3}(?:\.\d{1,3}){3})(?::\d+)?$/);
  if (v4) return v4[1];
  if (!ip.includes(":")) return ip.slice(0, 64) || "local";
  const [head, tail] = ip.split("::");
  const a = head.split(":").filter(Boolean), b = (tail ?? "").split(":").filter(Boolean);
  const full = [...a, ...Array(Math.max(0, 8 - a.length - b.length)).fill("0"), ...b].map((h) => h.replace(/^0+(?=.)/, ""));
  return `${full.slice(0, 4).join(":")}::/64`;
}

/** IP de quien llama. Railway añade la real al FINAL de X-Forwarded-For; lo anterior lo puede escribir cualquiera. */
export function clientIp(h: Headers): string {
  const hops = (h.get("x-forwarded-for") ?? "").split(",").map((s) => s.trim()).filter(Boolean);
  return hops[hops.length - 1] || h.get("x-real-ip") || "local";
}

/** ¿La petición sale de una página de esta misma web? Otra web no puede gastar los intentos del dueño ni cerrarle la sesión. */
export function fromThisSite(h: Headers): boolean {
  const site = h.get("sec-fetch-site");
  return site ? site === "same-origin" : ownOrigin(h);
}

/** Navegadores antiguos (iPhone con iOS 16.3 o menos), que no mandan Sec-Fetch-Site: se mira Origin. Sin ninguno de los dos
 *  no es una página ajena usando la sesión de nadie. */
export function ownOrigin(h: Headers): boolean {
  const origin = h.get("origin");
  if (!origin) return true;
  const hosts = [h.get("host"), ...(h.get("x-forwarded-host") ?? "").split(",")].map((s) => (s ?? "").trim().toLowerCase());
  try { return hosts.includes(new URL(origin).host); } catch { return false; }
}

/** A dónde volver después de entrar: solo páginas del panel (nunca otra web, ni otra vez el acceso). */
export function safeNext(raw: string | null | undefined): string {
  const home = "/admin";
  if (!raw || raw.length > 500 || !/^\/admin(?=$|[/?#])/.test(raw)) return home;
  try {
    const u = new URL(raw, "https://panel.invalid"); // resuelve "..", "\" y saltos de línea como lo haría el navegador
    if (u.origin !== "https://panel.invalid" || !/^\/admin(?=$|\/)/.test(u.pathname) || /^\/admin\/login(?=$|\/)/.test(u.pathname)) return home;
    return u.pathname + u.search + u.hash;
  } catch { return home; }
}

/** «Chrome en Windows», a partir de lo que dice el navegador (para el aviso de equipo nuevo). */
export function deviceName(ua: string | null): string {
  const s = ua ?? "";
  const os = /iPhone/.test(s) ? "iPhone" : /iPad/.test(s) ? "iPad" : /Android/.test(s) ? "Android" : /Windows/.test(s) ? "Windows"
    : /Mac OS X|Macintosh/.test(s) ? "Mac" : /Linux/.test(s) ? "Linux" : "";
  const br = /Edg(e|A|iOS)?\//.test(s) ? "Edge" : /OPR\//.test(s) ? "Opera" : /SamsungBrowser/.test(s) ? "Samsung Internet"
    : /Firefox|FxiOS/.test(s) ? "Firefox" : /Chrome|CriOS/.test(s) ? "Chrome" : /Safari/.test(s) ? "Safari" : "";
  return br && os ? `${br} en ${os}` : br || os || "Equipo desconocido";
}
