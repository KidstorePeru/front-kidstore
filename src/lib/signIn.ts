// Con qué inicia sesión el cliente (Epic Games, Xbox, Google…) y qué se escribe para entrar: su correo o un usuario.
// Las mismas reglas en el servidor: back lib/signIn.js.
import type { GameKey } from "@/lib/paymentProof";

export type SignInGame = GameKey | "fortnite";

/** Nombre de cada una. Es lo que se guarda en el pedido (lo lee el equipo), no su código. */
export const PLATFORM_LABELS: Record<string, string> = {
  epic: "Epic Games", xbox: "Xbox", facebook: "Facebook",
  google: "Google", playstation: "PlayStation", steam: "Steam",
  apple: "Apple", lego: "LEGO", riot: "Riot", ptc: "Central de Entrenadores Pokémon",
  kuro: "Kuro Games", email: "Correo", gmail: "Gmail",
  hoyo: "HoYoverse", twitter: "X (Twitter)", roblox: "Roblox",
};
// Se guarda en español; al cliente en inglés se le muestra traducido.
const PLATFORM_LABELS_EN: Record<string, string> = { ptc: "Pokémon Trainer Club", email: "Email" };
export const platformLabel = (id: string, EN: boolean) => (EN && PLATFORM_LABELS_EN[id]) || PLATFORM_LABELS[id] || id;
const IDS = new Map(Object.entries(PLATFORM_LABELS).map(([id, label]) => [label, id]));
/** Del nombre guardado en el pedido a su código. */
export const platformId = (label: unknown): string | undefined => (typeof label === "string" ? IDS.get(label.trim()) : undefined);

const EPIC = ["epic", "xbox", "facebook", "google", "playstation", "steam", "apple", "lego"];
// En PC se entra con cualquiera de estas; la de PlayStation o Xbox solo sirve en la consola (hace falta su correo vinculado).
const HOYO = ["hoyo", "google", "apple", "facebook", "twitter"];
/** Las que ofrece cada juego (las mismas que en su página de compra). Los que no están entran con una sola cuenta. */
export const SIGN_IN: Partial<Record<SignInGame, string[]>> = {
  fortnite: EPIC, rocketleague: EPIC,
  wildrift: ["riot", "google", "facebook", "xbox"],
  tft: ["riot", "facebook", "xbox", "playstation"],
  lol: ["riot", "google", "facebook", "xbox", "playstation"],
  pokemongo: ["ptc", "facebook", "google"],
  wuwa: ["kuro", "email", "facebook", "google"],
  genshin: HOYO, hsr: HOYO, zzz: HOYO,
  roblox: ["roblox", "google", "apple"],
};
/** Ayuda para elegir bien, donde es fácil confundirse. Se lee igual al comprar y al enviar el acceso. */
export function signInHint(game: SignInGame): readonly [string, string] | undefined {
  if (SIGN_IN[game] === HOYO) return [
    "Elige HoYoverse si escribes tu correo para entrar (aunque sea Gmail) o si juegas en consola: entramos con el correo que vinculaste. ¿No vinculaste ninguno? Escríbenos antes.",
    "Choose HoYoverse if you type your email to sign in (even a Gmail one) or if you play on console: we sign in with the email you linked. Haven't linked one? Message us first."];
  if (game === "roblox") return [
    "Elige Roblox si entras escribiendo tu usuario y tu contraseña de Roblox.",
    "Choose Roblox if you sign in by typing your Roblox username and password."];
  return undefined;
}

/**
 * Qué se escribe para entrar:
 *   'email'  solo su correo (Epic Games, Xbox, PlayStation, Google…): con el nombre de usuario no se puede entrar
 *   'phone'  su correo o su celular (Facebook: hay cuentas sin correo)
 *   'user'   un usuario (Riot y Steam). Con un correo se le avisa, pero puede enviarlo: hay cuentas antiguas de Steam así
 *   'any'    cualquiera de los dos
 */
// En HoYoverse, Roblox y X valen el usuario y el correo.
const ANY = new Set(["lego", "ptc", "hoyo", "roblox", "twitter"]);
export type LoginKind = "email" | "phone" | "user" | "any";
export function loginKind(game: SignInGame, platform?: string | null): LoginKind {
  if (game === "brawl" || game === "discord") return "email";
  const id = platform && SIGN_IN[game]?.includes(platform) ? platform : null;
  if (id === "steam" || id === "riot") return "user";
  if (id === "facebook") return "phone";
  if (id) return ANY.has(id) ? "any" : "email";
  return game === "fortnite" || game === "rocketleague" ? "email" : "any";
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
// Lo que se pega desde WhatsApp o Contactos puede traer marcas que no se ven (el servidor también las quita: cleanText.js).
const clean = (s: string) => s.replace(/[\u00AD\u061C\u180E\u200B\u200C\u200E\u200F\u202A-\u202E\u2060-\u2064\u2066-\u206F\uFEFF]/g, "").trim();
export const isEmail = (s: string) => EMAIL.test(clean(s));
const isPhone = (s: string) => /^\+?[\d\s().-]+$/.test(s) && /^\d{8,15}$/.test(s.replace(/\D/g, ""));
/** ¿Con lo que escribió se puede entrar? */
export const loginOk = (kind: LoginKind, login: string) => {
  const s = clean(login);
  return kind === "email" ? EMAIL.test(s) : kind === "phone" ? EMAIL.test(s) || isPhone(s) : !!s;
};
/** Cómo se llama lo que escribió, para leerlo en el panel. `platform`: con qué inicia sesión («Facebook»): solo números
 *  puede ser un celular o un usuario. */
export const loginName = (login: string, platform?: string) =>
  isEmail(login) ? "Correo" : !isPhone(clean(login)) ? "Usuario" : platform === PLATFORM_LABELS.facebook ? "Celular" : platform ? "Usuario" : "Usuario o celular";
