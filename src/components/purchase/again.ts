// «Comprar de nuevo»: convierte lo que se entregó en un pedido en líneas del carrito de hoy, con los datos de recarga que ya
// dio (ID, servidor, usuario…) y el precio vigente. Solo reglas; los botones están en BuyAgain.tsx.
import type { CartItem, OrderData } from "@/context/CartContext";
import { PLATFORM_LABELS } from "@/components/checkout/itemDetails";
import type { VisibilityOverrides } from "@/config/visibility";
import { fortniteClock } from "@/data/fortnite";
import { lineKey } from "@/lib/cartLine";
import { currentOf } from "@/lib/cartRefresh";
import { hiddenInStore } from "@/lib/cartVisibility";
import { realNow } from "@/lib/clock";
import { baseSlug, gameOf, isUkraineItem, productGroup } from "@/lib/paymentProof";
import { productHref, storeProducts, type StoreProduct } from "@/lib/storeProducts";

/** Producto de un pedido ya hecho, como lo manda el servidor. */
export interface PastItem { id: string; name: string; price: number; quantity: number; image?: string | null; details?: Record<string, string> | null }

/** Datos de recarga que se ponen solos en la página del producto. `ua`: Fortnite con región Ucrania; `method`: Wuthering Waves. */
export type AgainData = OrderData & { ua?: boolean; method?: "cuenta" | "uid" };

export type AgainLine =
  /** Listo para pagar con los mismos datos. */
  | { kind: "cart"; item: PastItem; line: CartItem; href: string; data: AgainData }
  /** Se vende, pero hay algo que mirar o completar en su página. */
  | { kind: "page"; item: PastItem; product: StoreProduct; price: number; href: string; data: AgainData }
  /** Regalo de la tienda diaria de Fortnite: ese objeto ya rotó. */
  | { kind: "shop"; item: PastItem; href: string }
  | { kind: "gone"; item: PastItem };

// Lo que se recarga una y otra vez con los mismos datos: va directo a la compra si están todos los que pide su página (una
// prueba compara esta lista con lo que pide cada una). El resto se compra desde su página, porque allí está lo que hay que
// saber antes: requisitos que se marcan (Robux por usuario), un enlace nuevo (Gamepass, servidor de Discord), pases y paquetes
// que solo se pueden tener una vez, tarjetas que se pierden si la anterior sigue activa, y las entradas de Pokémon GO, que
// cambian de evento.
interface Ask { data: ("gameName" | "uid" | "user" | "server")[]; signIn?: string }
const EPIC = "epic xbox facebook google playstation steam apple lego";
const HOYO: Ask = { data: ["gameName", "server"], signIn: "hoyo google apple facebook twitter" }, KURO: Ask = { data: ["gameName"], signIn: "kuro email facebook google" };
const BY_ID: Ask = { data: ["uid"] }, ID_AND_SERVER: Ask = { data: ["uid", "server"] };
export const DIRECT: Record<string, Ask> = {
  pavos: { data: [], signIn: EPIC }, rlcreditos: { data: [], signIn: EPIC },
  wrcores: { data: [], signIn: "riot google facebook xbox" }, tftcoins: { data: [], signIn: "riot facebook xbox playstation" },
  lolrp: { data: ["server"], signIn: "riot google facebook xbox playstation" }, brgemas: { data: [] },
  pgocoins: { data: ["gameName"], signIn: "ptc facebook google" }, wwlunita: KURO, wwpase: KURO,
  gicristales: HOYO, gicrononucleos: HOYO, giwelkin: HOYO, hsresquirlas: HOYO, hsrpase: HOYO, zzzfotogramas: HOYO, zzzpase: HOYO,
  mrlattices: { data: ["user"] }, hoktokens: BY_ID, ffdiamantes: BY_ID, bsoro: BY_ID, sggemas: BY_ID,
  wwlunitauid: ID_AND_SERVER, wwpaseuid: ID_AND_SERVER, mldiamantes: ID_AND_SERVER, // Mobile Legends guarda su Zone ID en `server`
  rbxrobux: { data: ["gameName"], signIn: "roblox google apple" },
};
const complete = ({ data, signIn }: Ask, d: AgainData) => data.every((k) => d[k]) && (!signIn || !!oneOf(signIn.split(" "), d.platform));
/** La forma de iniciar sesión, si esa página todavía la ofrece. */
export const oneOf = (options: readonly string[], id: string | undefined): string | null => (id && options.includes(id) ? id : null);
/** Una sola vez por persona: no se ofrece otra vez. */
const ONCE = new Set(["dcprueba"]);

const PLATFORM_IDS = new Map(Object.entries(PLATFORM_LABELS).map(([id, label]) => [label, id]));
const text = (v: unknown) => (typeof v === "string" ? v.trim() : "");

/** Los datos guardados en el pedido, con la forma que usa el carrito (al revés que buildOrder, en checkout/saveOrder.ts). */
function dataOf({ id, name, details }: PastItem): AgainData {
  const d = details ?? {};
  const data: AgainData = {};
  if (text(d.gameName)) data.gameName = text(d.gameName);
  if (text(d.uid)) data[gameOf(id) === "marvelrivals" ? "user" : "uid"] = text(d.uid); // Marvel Rivals guarda su UID en `user`
  if (text(d.server)) data.server = text(d.server);
  const platform = PLATFORM_IDS.get(text(d.platform));
  if (platform) data.platform = platform;
  // El Club vía Xbox guarda los meses solo en el nombre («… · 3 Meses»).
  const months = id === "club-xbox" ? Number(/(\d+)\s*(?:mes|month)/i.exec(name)?.[1]) : 0;
  if (months) data.months = months;
  return data;
}

/** Producto de la tienda de hoy («-ua» y «-cuenta» / «-uid» son el mismo producto). */
export function findProduct(id: string, products: StoreProduct[]): StoreProduct | undefined {
  const slug = baseSlug(String(id ?? ""));
  return products.find((p) => p.slug === slug) ?? products.find((p) => p.slug === slug.replace(/-(cuenta|uid)$/, ""));
}

const sameText = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();
/**
 * Robux que pidió «Solo con tu usuario» y el equipo entregó entrando a su cuenta («Pasar a Vía Cuenta»): el código pasa a ser
 * el de Vía Cuenta, con el nombre y el precio que pagó. Vuelve la cantidad que pidió: la de Vía Cuenta es otra, y más cara.
 */
function askedByUser(item: PastItem, products: StoreProduct[]): StoreProduct | undefined {
  const robux = /^cuenta-(\d+)-robux$/.exec(item.id)?.[1];
  const user = robux && products.find((p) => p.slug === `usuario-${robux}-robux`);
  if (!user) return undefined;
  const account = products.find((p) => p.slug === item.id);
  const named = (p: StoreProduct) => sameText(item.name, p.name) || sameText(item.name, p.nameEN);
  if (!account) return user;
  if (!named(user)) return undefined;
  // 80 Robux se llama igual de las dos formas: lo dice el precio que pagó.
  return !named(account) || Math.abs(item.price - user.price) < Math.abs(item.price - account.price) ? user : undefined;
}

/** Qué se puede hacer hoy con cada producto de un pedido. */
export function planAgain(items: PastItem[], { EN, overrides, now = realNow() }: { EN: boolean; overrides: VisibilityOverrides; now?: number }): AgainLine[] {
  const products = storeProducts(fortniteClock(now));
  return together(items.map((item): AgainLine => {
    const data = dataOf(item), moved = askedByUser(item, products), slug = moved?.slug ?? item.id, group = productGroup(slug);
    if (group === "fntienda") {
      return hiddenInStore({ slug, tabLabel: "Tienda" }, overrides) ? { kind: "gone", item } : { kind: "shop", item, href: "/games/fortnite" };
    }
    const product = moved ?? findProduct(slug, products);
    if (!group || ONCE.has(group) || !product || hiddenInStore({ slug, tabLabel: product.kind }, overrides)) return { kind: "gone", item };
    const ua = isUkraineItem(slug), method = /-(cuenta|uid)$/.exec(slug)?.[1] as AgainData["method"];
    const line: CartItem = {
      slug, name: item.name, img: product.img, price: product.price, priceOld: product.priceOld,
      region: ua ? "Ucrania" : product.region, format: product.format,
      // Con esta etiqueta, el carrito y el pedido saben que el UID de Marvel Rivals va en `user`.
      tabLabel: group === "mrlattices" ? "Lattices" : EN ? product.kindEN : product.kind,
      quantity: Math.max(1, Math.floor(Number(item.quantity) || 1)),
      ...(Object.keys(data).length ? { orderData: data } : {}),
    };
    const today = currentOf(line, EN, now);
    if (!today) return { kind: "gone", item }; // p. ej. ya no se vende para esa región
    const href = productHref(product), saved: AgainData = { ...data, ...(ua ? { ua } : {}), ...(method ? { method } : {}) };
    // Sin todos los datos (pedidos de antes de dic 2026), o con una forma de iniciar sesión que ya no se ofrece, no se sabe
    // bien a qué cuenta va: se completa en su página.
    return DIRECT[group] && complete(DIRECT[group], data)
      ? { kind: "cart", item, line: { ...line, ...today }, href, data: saved }
      : { kind: "page", item, product, price: today.price, href, data: saved };
  }));
}

/** El mismo producto para la misma cuenta, en dos líneas del pedido: una sola, con la suma. */
function together(lines: AgainLine[]): AgainLine[] {
  const seen = new Map<string, Extract<AgainLine, { kind: "cart" }>>();
  return lines.flatMap((l): AgainLine[] => {
    if (l.kind !== "cart") return [l];
    const key = lineKey(l.line), twin = seen.get(key);
    if (twin) { twin.line.quantity += l.line.quantity; return []; }
    seen.set(key, l);
    return [l];
  });
}

/** Un pedido hecho sin iniciar sesión con este correo pudo ser de otra persona: se ofrece, pero sin los datos de esa cuenta. */
export const ownItems = (o: { items: PastItem[]; guest?: boolean }) => (o.guest ? o.items.map((i) => ({ ...i, details: null })) : o.items);

/** ¿Hay algo de ese pedido que se pueda volver a comprar? (un regalo solo no: la tienda de Fortnite cambia cada día). */
export const canBuyAgain = (lines: AgainLine[]) => lines.some((l) => l.kind === "cart" || l.kind === "page");

// ── Datos que viajan a la página del producto ────────────────────────────────
// Solo en memoria y una vez: si recarga la página o vuelve otro día, no quedan datos de nadie guardados.
let waiting: { path: string; data: AgainData; at: number } | null = null;
const lastPart = (path: string) => path.split("/").pop() ?? "";

export function keepAgain(href: string, data: AgainData) {
  waiting = { path: lastPart(href), data, at: Date.now() };
}
/** Los datos para esa página (la última parte de su dirección), si se acaba de llegar desde «Comprar de nuevo». */
export function takeAgain(path: string | undefined): AgainData | null {
  const w = waiting;
  if (!w || w.path !== path) return null;
  waiting = null;
  return Date.now() - w.at < 60_000 ? w.data : null;
}
