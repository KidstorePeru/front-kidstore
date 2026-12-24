// Fuerza de una contraseña, sin engañar: manda el largo. No suma por poner una mayúscula o un signo a una palabra que
// todos usan («Password1!») ni por repetir o seguir una serie («aaaa», «12345678», «qwerty»), ni por usar tu propio nombre.
export const MIN_PASSWORD = 8;

const COMMON = [
  "contrasena", "contraseña", "password", "passw0rd", "kidstore", "fortnite", "roblox", "freefire", "minecraft", "bienvenido", "welcome",
  "iloveyou", "teamo", "tequiero", "princesa", "alianza", "universitario", "futbol", "football", "dragon", "admin", "gamer", "hola", "peru", "lima",
];
const SERIES = ["abcdefghijklmnopqrstuvwxyz", "01234567890", "qwertyuiop", "asdfghjkl", "zxcvbnm"];
const inSeries = (a: string, b: string) => SERIES.some((s) => s.includes(a + b) || s.includes(b + a));

export type Strength = 0 | 1 | 2 | 3 | 4;

/** 0 = muy corta (no se acepta) · 1 débil · 2 regular · 3 buena · 4 fuerte. `personal`: usuario y correo. */
export function passwordStrength(password: string, personal: (string | undefined)[] = []): Strength {
  if (password.length < MIN_PASSWORD) return 0;
  let rest = password.toLowerCase();
  const own = personal.flatMap((p) => (p ?? "").toLowerCase().split(/[@._\s-]+/)).filter((p) => p.length >= 3);
  // Una palabra conocida vale como un solo carácter.
  for (const word of [...own, ...COMMON]) rest = rest.split(word).join("·");
  rest = rest.replace(/(19|20)\d\d/g, "·"); // un año
  let size = 0;
  for (let i = 0; i < rest.length; i++) {
    const c = rest[i], prev = rest[i - 1];
    size += prev === undefined ? 1 : c === prev || inSeries(prev, c) ? 0.25 : 1;
  }
  const pool = (/[a-zñ]/.test(password) ? 26 : 0) + (/[A-ZÑ]/.test(password) ? 26 : 0) + (/\d/.test(password) ? 10 : 0) + (/[^A-Za-zñÑ\d]/.test(password) ? 20 : 0);
  const bits = size * Math.log2(Math.max(pool, 10));
  return bits < 34 ? 1 : bits < 48 ? 2 : bits < 64 ? 3 : 4;
}
