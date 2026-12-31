// Cuentas que pide el pedido y cuáles ya mandó. Igual en el back: lib/chat.js (accountsOf y accountsLeft).
import type { ChatMessage } from "@/lib/orderChat";
import { platformId, SIGN_IN } from "@/lib/signIn";
import { accessGameName, CLUB_CODE_PRODUCT, deliveryKind, type GameKey, gameOf, GAMES, needsAccess } from "@/lib/paymentProof";

export interface Account {
  /** Una por juego; en League of Legends, una por servidor. */
  key: string;
  game: GameKey | "fortnite";
  server?: string;
  /** Sus productos, como los entiende el servidor al recibir el acceso («lol-1380-rp@LAN»). */
  refs: string[];
  /** Productos del pedido que se cargan en ella. */
  names: string[];
  /** Con qué inicia sesión, si ya lo dijo («google»). Si en dos productos dijo cosas distintas, se le vuelve a preguntar. Con
   *  el Club vía Xbox siempre es la de Xbox. */
  via?: string;
}
export interface AccessState {
  /** Todas las que pide el pedido: una por juego (o servidor), no por producto ni por unidad. */
  accounts: Account[];
  /** Las que faltan (si no se sabe cuáles, las posibles). */
  open: Account[];
  left: number;
}
export type AccessMessage = Pick<ChatMessage, "id" | "kind" | "auto" | "accessAvailable" | "clubCode" | "item">;

const label = (name: string) => name.replace(/\s+/g, " ").trim().slice(0, 80).trim();
type Item = { id: string; name: string; details?: Record<string, string> | null };
/** Una cuenta de League of Legends es de LAN o de LAS: con las dos en el pedido, son dos cuentas. */
const serverOf = (id: string, d: Item["details"]) => (gameOf(id) === "lol" && (d?.server === "LAN" || d?.server === "LAS") ? d.server : undefined);

/** El Club vía Xbox se activa entrando con la cuenta de Xbox: no hay nada que elegir, aunque lleve también pavos. */
const onlyXbox = (a: Account) => a.refs.includes("club-xbox");

/** `moved`: los Robux con solo el usuario pasaron a «Vía Cuenta» y esta página aún tiene los productos de antes. */
export function accountsOf(items: Item[], moved = false): Account[] {
  const out = new Map<string, Account>(), said = new Map<string, Set<string>>();
  for (const it of items) {
    const id = moved ? it.id.replace(/^usuario-(?=\d+-robux$)/, "cuenta-") : it.id;
    if (!needsAccess(deliveryKind([id]))) continue; // regalos y lo que va sin acceso
    const game = gameOf(id) ?? "fortnite", server = serverOf(id, it.details), key = game + (server ?? "");
    const name = label(it.name) && server ? `${label(it.name)} · ${server}` : label(it.name), ref = server ? `${id}@${server}` : id;
    const a = out.get(key) ?? { key, game, ...(server && { server }), refs: [], names: [] };
    if (!a.refs.includes(ref)) a.refs.push(ref);
    if (name && !a.names.includes(name)) a.names.push(name);
    out.set(key, a);
    const via = platformId(it.details?.platform);
    if (!via || !SIGN_IN[game]?.includes(via)) continue;
    const all = said.get(key) ?? said.set(key, new Set()).get(key)!;
    if (all.add(via).size === 1) a.via = via;
    else delete a.via;
  }
  for (const a of out.values()) if (onlyXbox(a)) a.via = "xbox";
  return [...out.values()];
}

/** Lo que falta del pedido: sin lo que el equipo ya entregó a mano mientras sale el resto (`done` se guarda de cuando estaba en
 *  curso: ya entregado, cuenta todo). Igual en el back: lib/chat.js → stillOpen. */
export function stillOpen<T extends { done?: boolean }>(items: T[], status?: string): T[] {
  const left = status === "processing" ? items.filter((i) => !i.done) : items;
  return left.length ? left : items;
}

/** `all`: el pedido entero, si `items` es solo lo que falta. Un acceso pudo quedar a nombre de algo ya entregado, y el de otra
 *  cuenta no vale por esta. Igual en el back: lib/chat.js → accountsLeft. */
export function accessState(items: Item[], messages: AccessMessage[], all: Item[] = items): AccessState {
  const via = messages.some((m) => m.auto?.startsWith("via_account")), accounts = accountsOf(items, via), every = accountsOf(all, via);
  // Pasó a «Vía Cuenta»: lo que mandó antes sin decir de qué era es de otra cuenta, así que falta la de Roblox.
  const moved = messages.findLast((m) => m.auto === "via_account")?.id ?? 0;
  const sent = messages.filter((m) => m.kind === "access" && m.accessAvailable);
  const is = (a: Account, m: AccessMessage) => !!m.item && every.some((b) => b.key === a.key && b.names.includes(m.item!));
  let open = accounts.filter((a) => !sent.some((m) => is(a, m)));
  // El Club ya fue con un código: no hace falta su cuenta.
  if (accounts.length > 1 && messages.some((m) => m.clubCode)) open = open.filter((a) => a.refs.some((id) => id !== CLUB_CODE_PRODUCT));
  const loose = sent.filter((m) => !every.some((a) => is(a, m)));
  if (loose.some((m) => m.id < moved)) open = open.filter((a) => a.game === "roblox");
  const left = Math.max(0, open.length - loose.filter((m) => m.id > moved).length);
  return { accounts, open: left ? open : [], left };
}

/** Con qué puede iniciar sesión; vacío si no hay nada que elegir. */
export const signInOptions = (a: Account): string[] => (onlyXbox(a) ? [] : SIGN_IN[a.game] ?? []);
/** ¿A esa cuenta también se entra así? (TFT no deja entrar con Google; el Club vía Xbox, solo con Xbox). */
export const takesSignIn = (a: Account, via: string | null) => (onlyXbox(a) ? via === "xbox" : !via || !SIGN_IN[a.game] || SIGN_IN[a.game]!.includes(via));
export const accountKind = (a: Account) => deliveryKind(a.refs.map((r) => r.split("@")[0]));
export const accountGame = (a: Account) => (a.game === "fortnite" ? "Fortnite" : GAMES[a.game]);
/** Con qué se entra: «Genshin Impact», «Riot Games», «Fortnite»… */
export const accountLogin = (a: Account) => accessGameName(accountKind(a)) ?? "Fortnite";
/** «300 Cristales», «300 Cristales y Bendición Lunar» o «300 Cristales y 2 más». */
export function accountProducts(a: Account, EN: boolean): string {
  const and = EN ? " and " : " y ";
  if (!a.names.length) return accountGame(a);
  return a.names.length < 3 ? a.names.join(and) : `${a.names[0]}${and}${a.names.length - 1} ${EN ? "more" : "más"}`;
}

// Juegos de la misma empresa: es común entrar a todos con una sola cuenta.
const FAMILY: Partial<Record<Account["game"], string>> = {
  fortnite: "epic", rocketleague: "epic", wildrift: "riot", tft: "riot", lol: "riot", genshin: "hoyoverse", hsr: "hoyoverse", zzz: "hoyoverse",
};
// La de LAN y la de LAS nunca son la misma.
export const mayShare = (a: Account, b: Account) => a.key !== b.key && !!FAMILY[a.game] && FAMILY[a.game] === FAMILY[b.game] && !(a.server && b.server);
/** Otras que faltan y suelen usar esa misma cuenta. Si de un juego faltan dos (LAN y LAS), no se ofrece: no se sabe cuál es. */
export const sharersOf = (a: Account, choices: Account[]) =>
  choices.filter((b) => mayShare(b, a) && !choices.some((c) => c.key !== a.key && c.key !== b.key && c.game === b.game));
