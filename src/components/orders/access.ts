// Cuentas que pide el pedido y cuáles ya mandó. Igual en el back: lib/chat.js (accountsOf y accountsLeft).
import type { ChatMessage } from "@/lib/orderChat";
import { accessGameName, CLUB_CODE_PRODUCT, deliveryKind, type GameKey, gameOf, GAMES, needsAccess } from "@/lib/paymentProof";

export interface Account {
  game: GameKey | "fortnite";
  ids: string[];
  /** Productos del pedido que se cargan en ella. */
  names: string[];
}
export interface AccessState {
  /** Todas las que pide el pedido: una por juego, no por producto ni por unidad. */
  accounts: Account[];
  /** Las que faltan (si no se sabe cuáles, las posibles). */
  open: Account[];
  left: number;
}
export type AccessMessage = Pick<ChatMessage, "id" | "kind" | "auto" | "accessAvailable" | "clubCode" | "item">;

const label = (name: string) => name.replace(/\s+/g, " ").trim().slice(0, 80).trim();

/** `moved`: los Robux con solo el usuario pasaron a «Vía Cuenta» y esta página aún tiene los productos de antes. */
export function accountsOf(items: { id: string; name: string }[], moved = false): Account[] {
  const out = new Map<string, Account>();
  for (const it of items) {
    const id = moved ? it.id.replace(/^usuario-(?=\d+-robux$)/, "cuenta-") : it.id;
    if (!needsAccess(deliveryKind([id]))) continue; // regalos y lo que va sin acceso
    const game = gameOf(id) ?? "fortnite", name = label(it.name);
    const a = out.get(game) ?? { game, ids: [], names: [] };
    if (!a.ids.includes(id)) a.ids.push(id);
    if (name && !a.names.includes(name)) a.names.push(name);
    out.set(game, a);
  }
  return [...out.values()];
}

export function accessState(items: { id: string; name: string }[], messages: AccessMessage[]): AccessState {
  const accounts = accountsOf(items, messages.some((m) => m.auto?.startsWith("via_account")));
  // Pasó a «Vía Cuenta»: lo que mandó antes sin decir de qué era es de otra cuenta, así que falta la de Roblox.
  const moved = messages.findLast((m) => m.auto === "via_account")?.id ?? 0;
  const sent = messages.filter((m) => m.kind === "access" && m.accessAvailable);
  const is = (a: Account, m: AccessMessage) => !!m.item && a.names.includes(m.item);
  let open = accounts.filter((a) => !sent.some((m) => is(a, m)));
  // El Club ya fue con un código: no hace falta su cuenta.
  if (accounts.length > 1 && messages.some((m) => m.clubCode)) open = open.filter((a) => a.ids.some((id) => id !== CLUB_CODE_PRODUCT));
  const loose = sent.filter((m) => !accounts.some((a) => is(a, m)));
  if (loose.some((m) => m.id < moved)) open = open.filter((a) => a.game === "roblox");
  const left = Math.max(0, open.length - loose.filter((m) => m.id > moved).length);
  return { accounts, open: left ? open : [], left };
}

export const accountKind = (a: Account) => deliveryKind(a.ids);
export const accountGame = (a: Account) => (a.game === "fortnite" ? "Fortnite" : GAMES[a.game]);
/** Con qué se entra: «HoYoverse», «Riot Games», «Fortnite»… */
export const accountLogin = (a: Account) => accessGameName(accountKind(a)) ?? "Fortnite";
/** «300 Cristales», «300 Cristales y Bendición Lunar» o «300 Cristales y 2 más». */
export function accountProducts(a: Account, EN: boolean): string {
  const and = EN ? " and " : " y ";
  if (!a.names.length) return accountGame(a);
  return a.names.length < 3 ? a.names.join(and) : `${a.names[0]}${and}${a.names.length - 1} ${EN ? "more" : "más"}`;
}

// Juegos de la misma empresa: es común entrar a todos con una sola cuenta.
const FAMILY: Partial<Record<Account["game"], string>> = {
  fortnite: "epic", rocketleague: "epic", wildrift: "riot", tft: "riot", genshin: "hoyoverse", hsr: "hoyoverse", zzz: "hoyoverse",
};
export const mayShare = (a: Account, b: Account) => a !== b && !!FAMILY[a.game] && FAMILY[a.game] === FAMILY[b.game];
