// Datos de un pedido en el panel (dic 2026): cómo se llama cada dato según el juego, el método de
// pago y el resumen en texto. Lo usan el chat del pedido (AdminChat) y la pestaña Pedidos.
import { GAMES, fnRegion, gameOf, idNameOf, productGroup, usesZone } from "@/lib/paymentProof";
import { cleanText, hasReversedText, realItem } from "./chat/catalog";
import { amountText } from "@/lib/money";
import { tiktokCoins } from "@/lib/tiktok";

export { cleanText, hasReversedText };

export interface InfoItem {
  slug?: string;
  name: string;
  price?: number;
  quantity: number;
  img?: string;   // miniatura del producto (de la web o de fortnite-api.com)
  details?: Record<string, string> | null;
}
export interface InfoOrder {
  id: string;
  customerName: string;
  email?: string;
  phone?: string;
  total: number;
  currency: string;
  paymentMethod: string;
  createdAt: string;
  items: (InfoItem & { done?: boolean })[];
  formData: Record<string, string>;
}

const PAYMENT_LABELS: Record<string, string> = {
  yape: "Yape", plin: "Plin", transferencia: "Transferencia", paypal: "PayPal", binance: "Binance",
  bcp: "BCP", interbank: "Interbank", bbva: "BBVA", bizum: "Bizum", // solo en pedidos antiguos
};
export const isKnownMethod = (m: string) => Object.hasOwn(PAYMENT_LABELS, (m || "").toLowerCase());
/** Un método que no es nuestro lo escribió el comprador («Yape ✅ VERIFICADO»): corto, solo letras y dicho como lo que es. */
export const paymentLabel = (m: string) => {
  const known = isKnownMethod(m) ? PAYMENT_LABELS[m.toLowerCase()] : null, other = cleanText(m).replace(/[^\p{L}\p{N} .-]+/gu, "").replace(/\s+/g, " ").trim();
  return known ?? (other ? `Método no reconocido («${other.slice(0, 24)}»)` : "—");
};

/** Los precios de los productos siempre se guardan en soles; el total va en la moneda del pedido. */
export const money = (n: number, currency = "PEN") => `${currency === "USD" ? "$" : "S/"} ${amountText(Number(n) || 0)}`;

/** Fecha y hora del pedido en hora de Perú (el panel se puede abrir desde cualquier país). */
export function limaDateTime(iso: string): string {
  const d = new Date(iso);
  if (isNaN(d.getTime())) return "";
  try {
    return d.toLocaleString("es-PE", { timeZone: "America/Lima", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
  } catch {
    return d.toISOString().slice(0, 16).replace("T", " ");
  }
}

/** Teléfono → formato wa.me (solo dígitos, prefijo Perú si hace falta). */
export function waPhone(raw?: string): string | null {
  if (!raw) return null;
  let d = raw.replace(/\D/g, "");
  if (!d) return null;
  if (d.length === 9) d = "51" + d;                       // móvil Perú sin código
  else if (d.length === 10 && d.startsWith("0")) d = "51" + d.slice(1);
  return d.length >= 8 ? d : null;
}

const isGamePass = (slug?: string) => !!slug && /^gamepass-\d+$/.test(slug);

/** Solo miniaturas de la propia web ("/…") o de fortnite-api.com (la tienda diaria). Lo demás no se muestra. */
export function safeItemImg(src?: string | null): string | null {
  if (!src || /[\s\\\u0000-\u001f]/.test(src)) return null; // sin espacios, "\" ni caracteres de control
  if (src.startsWith("/")) {
    // Con «/api/…» (también escondido en «/x/../api/…») el panel pediría una ruta interna con la sesión del administrador.
    if (src.startsWith("//")) return null;
    try { return /^\/(?:api|_next|admin)(?:\/|$)/i.test(decodeURI(new URL(src, "https://x").pathname)) ? null : src; } catch { return null; }
  }
  try {
    const u = new URL(src);
    const host = u.hostname.toLowerCase();
    if (u.protocol === "https:" && !u.username && !u.password && !u.port
      && (host === "fortnite-api.com" || host.endsWith(".fortnite-api.com"))) return u.href;
  } catch { /* no es una URL */ }
  return null;
}

// Qué tipo de producto es (para distinguir productos con el mismo nombre).
const GROUP_LABEL: Record<string, string> = {
  pavos: "Pavos (V-Bucks)", paquetes: "Paquete", club: "Club de Fortnite", pases: "Pase · se envía como regalo",
  fntienda: "Tienda diaria · se envía como regalo",
  wrcores: "Wild Cores", wrpaquetes: "Paquete", mrlattices: "Lattices · por UID",
  pgocoins: "Pokémonedas", pgopases: "Pase", pgoentradas: "Entrada",
  gicristales: "Cristales de Génesis", gicrononucleos: "Crononúcleos", giwelkin: "Bendición de la Luna Welkin",
  hsresquirlas: "Esquirlas Oníricas", hsrpase: "Pase de Suministros del Expreso",
  zzzfotogramas: "Fotogramas", zzzpase: "Inter-Knot Membership",
  wwlunita: "Lunita · con su cuenta", wwpase: "Suscripción Mensual · con su cuenta",
  wwlunitauid: "Lunita · por UID", wwpaseuid: "Suscripción Mensual · por UID",
  hoktokens: "Tokens · por ID de jugador", ffdiamantes: "Diamantes · por ID de jugador",
  ffbooyah: "Pase Booyah · por ID de jugador", fftarjetas: "Tarjeta de Diamantes · por ID de jugador", bsoro: "Oro · por ID de jugador",
  mldiamantes: "Diamantes · por ID y Zone ID", mlsemanal: "Pase Semanal · por ID y Zone ID", sggemas: "Gemas · por ID de usuario", tftcoins: "TFT Coins", lolrp: "RP · con su cuenta", brgemas: "Gemas · con su cuenta", brpases: "Pase · con su cuenta", rlcreditos: "Créditos",
  rbxusuario: "Robux · solo con su usuario", rbxpass: "Robux · comprando su Gamepass",
  rbxrobux: "Robux · con su cuenta", rbxplus: "Roblox Plus", rbxgrupo: "Robux · desde el grupo",
  dcnitro: "Nitro · con su cuenta", dcprueba: "Nitro de prueba 3 meses · se envía un link", dcmejoras: "Mejoras del servidor",
  ttmonedas: "Monedas · aprueba un QR",
};

/** «Fortnite · Pavos (V-Bucks) · Región Global»: juego, tipo y región del producto (`region: false` = sin la región,
 *  donde ya se ve en su etiqueta). */
export function productKind(slug?: string, { region = true } = {}): string {
  if (!slug) return "";
  const group = productGroup(slug);
  if (!group) return "";
  const game = gameOf(slug);
  const parts = [game ? GAMES[game] : "Fortnite", GROUP_LABEL[group] ?? ""];
  const r = region ? fnRegion(slug) : null;
  if (r) parts.push(r === "ua" ? "Región Ucrania" : "Región Global");
  if (slug === "club-turquia") parts.push("Global · con código o su cuenta");
  if (slug === "club-xbox") parts.push("vía Xbox");
  return parts.filter(Boolean).join(" · ");
}

/** Cómo se llama el dato "usuario" de ese producto. */
function nameLabel(slug?: string): string {
  if (!slug) return "Nombre en el juego";
  const game = gameOf(slug);
  if (game === "pokemongo") return "Nombre de entrenador";
  if (game === "roblox") return "Usuario de Roblox";
  if (game === "tiktok") return "Usuario de TikTok";
  if (!game && productGroup(slug)) return "Epic ID"; // Fortnite
  return "Nombre en el juego";
}

/** En un regalo de la tienda de Fortnite, «Epic Games» es lo normal: solo se dice si el usuario es de PlayStation o Xbox. */
const epicGift = (key: string, value: string, slug?: string) => key === "platform" && value === "Epic Games" && !!slug && productGroup(slug) === "fntienda";

/** Su aceptación del aviso de TikTok se guarda con el pedido (lib/tiktok.ts), pero no es un dato para entregar. */
export const isSilent = (key: string) => key === "terms";
/** El usuario de TikTok se guarda sin @ y se muestra con ella: así se ve en la app y se compara de un vistazo. */
const shown = (key: string, value: string, slug?: string) => (key === "gameName" && tiktokCoins(slug ?? "") ? `@${value.replace(/^@+/, "")}` : value);

/** Nombre de un dato de cuenta de un producto (order_items.details). */
export function detailLabel(key: string, slug?: string): string {
  const game = slug ? gameOf(slug) : undefined;
  switch (key) {
    case "gameName": return nameLabel(slug);
    case "uid":      return idNameOf(slug);
    case "server":   return usesZone(slug) ? "Zone ID" : "Servidor";
    case "link":     return game === "discord" ? "Invitación de Discord" : isGamePass(slug) ? "Enlace del Gamepass" : "Enlace";
    case "platform": return slug && productGroup(slug) === "fntienda" ? "Usuario de" : "Inicia sesión con";
    case "user":     return isGamePass(slug) ? "Enlace del Game Pass" : "Cuenta del juego";
    default:         return key.replace(/([A-Z])/g, " $1").replace(/^./, (c) => c.toUpperCase());
  }
}

// Datos del formulario del pedido (form_data) → el dato equivalente de cada producto.
export const FORM_TO_DETAIL: Record<string, string> = {
  gameName: "gameName", epicUser: "gameName", gameAccount: "user", uid: "uid", server: "server", link: "link", platform: "platform",
};
// Orden en que se muestran (lo más útil para entregar primero).
const FORM_ORDER = ["platform", "epicUser", "gameName", "gameAccount", "uid", "server", "link"];
const CONTACT = ["name", "email", "phone", "notes"];

/** Nombre de un dato del formulario del pedido, según el producto del que salió. */
export function formFieldLabel(key: string, value: string, items: InfoItem[]): string {
  if (key === "epicUser") return "Epic ID (regalo)";
  const dk = FORM_TO_DETAIL[key];
  if (!dk) return detailLabel(key);
  const from = items.find((i) => i.details?.[dk] === value)
    ?? (dk === "user" ? items.find((i) => isGamePass(i.slug)) : undefined)
    ?? items[0];
  return detailLabel(dk, from?.slug);
}

const key = (v: string) => cleanText(v).normalize("NFD").replace(/[\u0300-\u036f\s@]/g, "").toLowerCase();
/** Lo que dicen los productos para ese dato, sin repetir. */
function itemValues(items: InfoItem[], dk: string): string[] {
  const out = new Map<string, string>();
  for (const i of items) { const v = cleanText(i.details?.[dk]); if (v && !out.has(key(v))) out.set(key(v), v); }
  return [...out.values()];
}

/** Un dato que viaja dos veces (en los datos generales y en el producto) y no coincide: se entregaría a otra cuenta. */
export function accountClashes(o: { formData?: Record<string, string>; items: InfoItem[] }): { key: string; label: string; general: string; items: string[] }[] {
  return Object.entries(o.formData ?? {}).flatMap(([k, raw]) => {
    const dk = FORM_TO_DETAIL[k], general = cleanText(raw);
    if (!dk || dk === "platform" || !general) return [];
    const mine = itemValues(o.items, dk);
    return !mine.length || mine.some((v) => key(v) === key(general)) ? [] : [{ key: k, label: formFieldLabel(k, mine[0], o.items), general, items: mine }];
  });
}

/** Datos para la entrega (todo menos el contacto y las notas), en orden y con su nombre. Manda el dato del producto: es
 *  el que usa la compra automática. */
export function deliveryFields(o: Pick<InfoOrder, "formData" | "items">): { key: string; label: string; value: string }[] {
  const wrong = new Map(accountClashes(o).map((c) => [c.key, c.items[0]]));
  const list = Object.entries(o.formData || {})
    .filter(([k, v]) => !CONTACT.includes(k) && !isSilent(k) && typeof v === "string" && cleanText(v))
    .map(([k, v]) => { const value = wrong.get(k) ?? cleanText(v); return { key: k, label: formFieldLabel(k, value, o.items), value: shown(FORM_TO_DETAIL[k] ?? k, value, o.items[0]?.slug) }; });
  // Lo que solo viene en el producto también hace falta para entregar (si son cuentas distintas, va en cada producto).
  if (!differentAccounts(o.items)) {
    const known = new Set(Object.keys(o.formData || {}).map((k) => FORM_TO_DETAIL[k] ?? k));
    for (const i of o.items) for (const [dk, v] of Object.entries(i.details ?? {})) {
      if (known.has(dk) || isSilent(dk) || typeof v !== "string" || !cleanText(v) || epicGift(dk, v, i.slug)) continue;
      known.add(dk);
      list.push({ key: dk, label: detailLabel(dk, i.slug), value: shown(dk, cleanText(v), i.slug) });
    }
  }
  const at = (k: string) => { const n = FORM_ORDER.indexOf(k); return n < 0 ? 99 : n; };
  return list.sort((x, y) => at(x.key) - at(y.key));
}

/** Datos de cuenta de un producto en una línea ("Epic ID: Juan · Inicia sesión con: Xbox"). */
export function itemDetailsLine(item: InfoItem): string {
  return Object.entries(item.details ?? {})
    .filter(([k, v]) => !isSilent(k) && typeof v === "string" && cleanText(v) && !epicGift(k, v, item.slug))
    .map(([k, v]) => `${detailLabel(k, item.slug)}: ${shown(k, cleanText(v), item.slug)}`)
    .join(" · ");
}

/** ¿El mismo dato (el usuario, el UID…) vale distinto en dos productos? */
export const twoAccounts = (items: InfoItem[]) => [...new Set(items.flatMap((i) => Object.keys(i.details ?? {})))].some((k) => new Set(itemValues(items, k).map(key)).size > 1);

/** ¿Cada producto lleva datos distintos? (form_data solo guarda los del primero). */
export function differentAccounts(items: InfoItem[]): boolean {
  return new Set(items.map((i) => JSON.stringify(i.details ?? {}))).size > 1
    && items.filter((i) => i.details && Object.keys(i.details).length).length > 1;
}

/** Todo el pedido en texto (para copiar y pegar). */
export function orderInfoText(o: InfoOrder, statusLabel?: string): string {
  const perItem = differentAccounts(o.items);
  const notes = cleanText(o.formData?.notes);
  const at = Date.parse(o.createdAt) || undefined;
  return [
    `Pedido #${o.id}${statusLabel ? ` — ${statusLabel}` : ""}`,
    `Fecha: ${limaDateTime(o.createdAt)} (hora de Perú)`,
    "",
    `Cliente: ${cleanText(o.customerName)}`,
    o.email ? `Correo: ${o.email}` : null,
    o.phone ? `Teléfono: ${o.phone}` : null,
    "",
    "Productos:",
    ...o.items.map((i) => ({ i, real: realItem(i, { at, paid: true }) })).flatMap(({ i, real }) => [
      `• ${real.name} ×${i.quantity}${i.price != null ? ` — ${money(i.price * i.quantity)}` : ""}${productKind(i.slug) ? ` (${productKind(i.slug)})` : ""}`,
      real.received ? `   Ojo: el cliente mandó otro nombre: «${real.received}»` : null,
      real.kind === "unknown" ? "   Ojo: ese código no existe en la web. Revisa qué es antes de entregarlo" : null,
      perItem && itemDetailsLine(i) ? `   ${itemDetailsLine(i)}` : null,
    ]),
    `Total: ${money(o.total, o.currency)} (${paymentLabel(o.paymentMethod)})`,
    ...(deliveryFields(o).length ? ["", "Datos para la entrega:", ...deliveryFields(o).map((f) => `${f.label}: ${f.value}`)] : []),
    ...(notes ? ["", `Notas del cliente: ${notes}`] : []),
  ].filter((l) => l !== null).join("\n");
}
