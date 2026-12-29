// Pedidos con comprobante de pago (dic 2026).
// Con el interruptor del panel encendido, los pedidos de esos productos solo se crean si el
// cliente sube la captura de su pago, y se siguen por el chat del pedido. Fortnite tiene un
// interruptor por grupo (pavos, paquetes, pases + Club y regalos de la tienda); el resto de juegos,
// uno por juego (`flow:comprobante:<juego>`).
// Desde el 2026-12-07 TODOS los pedidos se completan en la web: un interruptor que no existe en la
// base de datos cuenta como ENCENDIDO. Solo va por WhatsApp lo que se apague a propósito en el panel.
// El servidor lo vuelve a comprobar (back: lib/paymentProof.js, mismo criterio: añadir ahí también
// cada grupo o producto nuevo).

/** Juegos fuera de Fortnite: nombre para los textos. Cada uno tiene su interruptor. */
export const GAMES = {
  wildrift: "Wild Rift",
  marvelrivals: "Marvel Rivals",
  pokemongo: "Pokémon GO",
  genshin: "Genshin Impact",
  hsr: "Honkai: Star Rail",
  zzz: "Zenless Zone Zero",
  wuwa: "Wuthering Waves",
  hok: "Honor of Kings",
  freefire: "Free Fire",
  bloodstrike: "Blood Strike",
  mlbb: "Mobile Legends",
  stumbleguys: "Stumble Guys",
  tft: "Teamfight Tactics",
  lol: "League of Legends",
  brawl: "Brawl Stars",
  rocketleague: "Rocket League",
  roblox: "Roblox",
  discord: "Discord",
  tiktok: "TikTok",
} as const;
export type GameKey = keyof typeof GAMES;

export const PROOF_FLOW_KEY = "flow:comprobante"; // pavos
export const PROOF_FLOW_KEYS = {
  pavos: PROOF_FLOW_KEY,
  paquetes: "flow:comprobante:paquetes",
  pases: "flow:comprobante:pases",
  tienda: "flow:comprobante:tienda", // regalos de la tienda diaria de Fortnite
  ...(Object.fromEntries(Object.keys(GAMES).map((g) => [g, `flow:comprobante:${g}`])) as Record<GameKey, string>),
};

/** Paquetes de Wild Rift (sus slugs no siguen un patrón: añadir aquí y en el back los nuevos). */
export const WR_BUNDLES = ["regalo-estelacornio", "bendicion-celestial"];
/**
 * Pases de Fortnite y de Pokémon GO. En lista porque otros juegos también usan "pase-…"
 * (Honkai: pase-expreso, Wuthering Waves: pase-mensual). Añadir aquí y en el back cada pase nuevo.
 * pase-og y pase-musical ya no se venden: siguen aquí por los pedidos anteriores.
 */
export const FN_PASES = ["pase-batalla", "pase-og", "pase-musical", "pase-lego"];
export const PGO_PASES = ["pase-go-deluxe", "pase-go-deluxe-plus", "pase-iniciacion"];
export type ProofFlowGroup = keyof typeof PROOF_FLOW_KEYS;

/** Sin acceso a la cuenta: UID / ID de jugador, Robux (con su usuario, comprando su Gamepass o desde nuestro grupo),
 *  código, servidor de Discord, o la sesión que el cliente aprueba con un QR (TikTok: lib/tiktok.ts). */
export type DirectWay = "uid" | "user" | "pass" | "group" | "key" | "server" | "qr";
/** "mixed": el pedido lleva varias de esas entregas y ninguna habla por las demás. */
export type DirectMode = DirectWay | "mixed";
interface GroupDef { id: string; game?: GameKey; test?: RegExp; list?: string[]; mode?: DirectWay }
const GROUPS: GroupDef[] = [
  { id: "pavos", test: /^pavos-\d+$/ },
  { id: "paquetes", test: /^(pack-[a-z0-9-]+|[a-z0-9-]+-pack)$/ },
  { id: "club", test: /^club-(turquia|xbox)$/ },
  { id: "pases", list: FN_PASES },
  // Regalos de la tienda diaria: el carrito guarda el código de oferta de Epic ("v2:/<hex>").
  { id: "fntienda", test: /^v2:\/[0-9a-f]+$/i },
  { id: "wrcores", game: "wildrift", test: /^wild-cores-\d+$/ },
  { id: "wrpaquetes", game: "wildrift", list: WR_BUNDLES },
  { id: "mrlattices", game: "marvelrivals", test: /^lattices-\d+$/, mode: "uid" },
  { id: "pgocoins", game: "pokemongo", test: /^pokecoins-\d+$/ },
  { id: "pgopases", game: "pokemongo", list: PGO_PASES },
  { id: "pgoentradas", game: "pokemongo", test: /^entrada-[a-z0-9-]+$/ },
  { id: "gicristales", game: "genshin", test: /^cristales-\d+$/ },
  { id: "gicrononucleos", game: "genshin", test: /^crononucleos-\d+$/ },
  { id: "giwelkin", game: "genshin", list: ["bendicion-welkin"] },
  { id: "hsresquirlas", game: "hsr", test: /^esquirla-\d+$/ },
  { id: "hsrpase", game: "hsr", list: ["pase-expreso"] },
  { id: "zzzfotogramas", game: "zzz", test: /^fotogramas-\d+$/ },
  { id: "zzzpase", game: "zzz", list: ["inter-knot-membership"] },
  // Wuthering Waves: el carrito guarda el método en el slug (lunita-300-cuenta / lunita-300-uid).
  { id: "wwlunita", game: "wuwa", test: /^lunita-\d+-cuenta$/ },
  { id: "wwpase", game: "wuwa", list: ["pase-mensual-cuenta"] },
  { id: "wwlunitauid", game: "wuwa", test: /^lunita-\d+-uid$/, mode: "uid" },
  { id: "wwpaseuid", game: "wuwa", list: ["pase-mensual-uid"], mode: "uid" },
  { id: "hoktokens", game: "hok", test: /^tokens-\d+$/, mode: "uid" },
  { id: "ffdiamantes", game: "freefire", test: /^ff-\d+-diamantes$/, mode: "uid" },
  { id: "ffbooyah", game: "freefire", list: ["ff-pase-booyah"], mode: "uid" },
  { id: "fftarjetas", game: "freefire", test: /^ff-tarjeta-(semanal|mensual)$/, mode: "uid" },
  { id: "bsoro", game: "bloodstrike", test: /^bs-\d+-oro$/, mode: "uid" },
  { id: "mldiamantes", game: "mlbb", test: /^ml-\d+-diamantes$/, mode: "uid" },
  { id: "mlsemanal", game: "mlbb", list: ["ml-pase-semanal"], mode: "uid" },
  { id: "sggemas", game: "stumbleguys", test: /^sg-\d+-gemas$/, mode: "uid" },
  { id: "tftcoins", game: "tft", test: /^tft-coins-\d+$/ },
  { id: "lolrp", game: "lol", test: /^lol-\d+-rp$/ },
  { id: "brgemas", game: "brawl", test: /^brawl-\d+-gemas$/ },
  { id: "brpases", game: "brawl", list: ["brawl-pass", "brawl-pass-plus", "brawl-cup-pro-pass"] },
  { id: "rlcreditos", game: "rocketleague", test: /^creditos-\d+$/ },
  { id: "rbxusuario", game: "roblox", test: /^usuario-\d+-robux$/, mode: "user" },
  { id: "rbxpass", game: "roblox", test: /^gamepass-\d+$/, mode: "pass" },
  { id: "rbxrobux", game: "roblox", test: /^cuenta-\d+-robux$/ },
  { id: "rbxplus", game: "roblox", test: /^roblox-plus(-\d+)?$/ },
  { id: "rbxgrupo", game: "roblox", test: /^grupo-\d+-robux$/, mode: "group" },
  { id: "dcnitro", game: "discord", list: ["discord-nitro-boost-mensual", "discord-nitro-boost-1-ano"] },
  { id: "dcprueba", game: "discord", list: ["discord-nitro-boost-3-meses"], mode: "key" },
  { id: "dcmejoras", game: "discord", test: /^discord-mejoras-[a-z0-9-]+$/, mode: "server" },
  { id: "ttmonedas", game: "tiktok", test: /^tiktok-\d+-monedas$/, mode: "qr" },
];
const BY_ID: Record<string, GroupDef> = Object.fromEntries(GROUPS.map((g) => [g.id, g]));

export type ProductGroup = string;

/**
 * Región Ucrania (dic 2026): el carrito guarda "pavos-800-ua" (800 pavos para una cuenta con región
 * Ucrania, se compran en UAH). Es el mismo producto que el global: mismo grupo, juego y entrega.
 */
const UA_SUFFIX = "-ua";
export const uaSlug = (slug: string) => `${slug}${UA_SUFFIX}`;
export const isUkraineItem = (slug: string) => slug.endsWith(UA_SUFFIX);
export const baseSlug = (slug: string) => (isUkraineItem(slug) ? slug.slice(0, -UA_SUFFIX.length) : slug);

/** Grupo del producto ('pavos', 'wrcores', 'hoktokens'…) o null (sin este flujo). */
export function productGroup(slug: string): ProductGroup | null {
  const id = baseSlug(slug);
  const g = GROUPS.find((x) => (x.list ? x.list.includes(id) : x.test!.test(id)));
  return g ? g.id : null;
}
/** Región de un producto de Fortnite que se vende por región (pavos y paquetes): decide dónde lo compra el equipo.
 *  null = no aplica (pases, Club, regalos de la tienda y los demás juegos). Igual en el back. */
export function fnRegion(slug?: string | null): "global" | "ua" | null {
  const g = slug ? productGroup(slug) : null;
  return g === "pavos" || g === "paquetes" ? (isUkraineItem(slug!) ? "ua" : "global") : null;
}
/** Regiones de un pedido en texto: «Global», «Ucrania», «Global + Ucrania» o "" si no lleva pavos ni paquetes. */
export function regionsText(items: { slug?: string }[]): string {
  const all = items.map((i) => fnRegion(i.slug));
  return [all.includes("global") && "Global", all.includes("ua") && "Ucrania"].filter(Boolean).join(" + ");
}
const groupOf = (s: string) => { const g = productGroup(s); return g ? BY_ID[g] : undefined; };
/** Juego del producto fuera de Fortnite. */
export const gameOf = (s: string): GameKey | undefined => groupOf(s)?.game;
const modeOf = (s: string) => groupOf(s)?.mode;

/** Cómo se llama el ID en ese juego, para el equipo («Corregir el ID de jugador», «Confirma tu UID»). */
const ID_NAMES: Partial<Record<GameKey, string>> = {
  hok: "ID de jugador", freefire: "ID de jugador", bloodstrike: "ID de jugador", mlbb: "ID de usuario", stumbleguys: "ID de usuario",
};
export const idNameOf = (s?: string) => { const g = s ? gameOf(s) : undefined; return (g && ID_NAMES[g]) || "UID"; };
/** Mobile Legends pide además su Zone ID, que se guarda en el dato `server`: no se llama «Servidor». Igual en el back. */
export const usesZone = (s?: string) => !!s && gameOf(s) === "mlbb";
/** Zone ID (con o sin paréntesis) o null si no vale. Igual en el back: lib/autoProducts.js. */
export function cleanZone(raw: string): string | null {
  const v = raw.replace(/[\s()[\]\u200b-\u200f\u2060\ufeff]/g, "");
  return /^\d{2,6}$/.test(v) ? v : null;
}

/** Interruptor que manda en ese producto (null = ninguno). */
export function proofFlowKeyFor(slug: string): string | null {
  const g = groupOf(slug);
  if (!g) return null;
  if (g.game) return PROOF_FLOW_KEYS[g.game];
  if (g.id === "club") return PROOF_FLOW_KEYS.pases;
  if (g.id === "fntienda") return PROOF_FLOW_KEYS.tienda;
  return PROOF_FLOW_KEYS[g.id as ProofFlowGroup];
}

/** ¿Ese interruptor está encendido? Si no existe en la base de datos, SÍ (todo se completa en la web). TikTok no se puede
 *  apagar: el servidor exige siempre su captura y el QR se aprueba en la página del pedido. */
export const flowOn = (overrides: Record<string, boolean>, key: string) => key === PROOF_FLOW_KEYS.tiktok || overrides[key] !== false;

export const itemNeedsProof = (slug: string) => proofFlowKeyFor(slug) !== null;

/** ¿Este producto va por comprobante + chat ahora mismo? */
export function proofFlowOnFor(slug: string, overrides: Record<string, boolean>): boolean {
  const key = proofFlowKeyFor(slug);
  return !!key && flowOn(overrides, key);
}

export function cartNeedsProof(slugs: string[], overrides: Record<string, boolean>): boolean {
  return slugs.some((s) => proofFlowOnFor(s, overrides));
}

/** Grupos que se entregan como regalo dentro de Fortnite (amistad de 48 h con un bot, sin contraseña). */
const GIFT_GROUPS = ["pases", "fntienda"];

/**
 * Cómo se entrega: regalo (pases y tienda de Fortnite), cuenta de Xbox (Club vía Xbox), acceso a la cuenta de Epic
 * (resto de Fortnite), la cuenta de UN juego (su clave: "wildrift", "genshin"…), varios juegos con acceso
 * ("multi") o sin acceso ("uid": UID, ID de jugador, grupo de Roblox, código o servidor de Discord).
 * Lo que va sin acceso no cambia cómo se entrega lo demás.
 */
export type DeliveryKind = "access" | "xbox" | "gift" | "multi" | "uid" | GameKey;
export function deliveryKind(all: string[]): DeliveryKind {
  const slugs = all.filter((s) => !modeOf(s));
  if (all.length && !slugs.length) return "uid";
  if (slugs.length && slugs.every((s) => GIFT_GROUPS.includes(productGroup(s) ?? ""))) return "gift";
  const games = new Set(slugs.map((s) => gameOf(s) ?? "fortnite"));
  if (games.size > 1) return "multi";
  const [g] = games;
  if (g && g !== "fortnite") return g as GameKey;
  if (slugs.includes("club-xbox")) return "xbox";
  return "access";
}

const FN_GROUPS = ["pavos", "paquetes", "club", "pases", "fntienda"];

/**
 * Al terminar el pedido, a qué parte de la web automática (kidstoreperu.net) se le invita la próxima vez; null = a
 * ninguna (lib/netInvite.ts). "gift": regalo de la tienda diaria, ya es amigo de uno de nuestros bots. Con pavos,
 * paquetes o Club entramos a su cuenta y puede no tener ningún bot: por eso cada uno lleva su texto. Los pases solos
 * no (esa web no los vende), ni los pedidos con otros juegos o para cuentas de región Ucrania (sin confirmar allí).
 * Igual en el back: lib/paymentProof.js.
 */
export type NetInviteKind = "gift" | "pavos" | "packs" | "club";
export function netInviteKind(all: string[]): NetInviteKind | null {
  const groups = all.map((s) => productGroup(s) ?? "");
  if (all.some(isUkraineItem) || !groups.every((g) => FN_GROUPS.includes(g))) return null;
  if (groups.includes("pavos")) return "pavos";
  if (groups.includes("paquetes")) return "packs";
  if (groups.includes("club")) return "club";
  return groups.includes("fntienda") ? "gift" : null;
}

/** Todas las formas de entrega sin acceso que lleva el pedido, sin repetir. Igual en el back: lib/paymentProof.js. */
export const directModes = (all: string[]): DirectWay[] => [...new Set(all.map(modeOf).filter((m): m is DirectWay => !!m))];
/** En los pedidos sin acceso: cómo se entrega ("mixed" si lleva varias). */
export function directMode(all: string[]): DirectMode | null {
  const m = directModes(all);
  return m.length > 1 ? "mixed" : m[0] ?? null;
}

// Cuenta con la que se entra a esos juegos (no se llama como el juego).
const LOGIN_ACCOUNT: Partial<Record<GameKey, string>> = {
  rocketleague: "Epic Games", tft: "Riot Games", lol: "Riot Games", genshin: "HoYoverse", hsr: "HoYoverse", zzz: "HoYoverse",
};

/** Cuenta que pedimos (para "Acceso a tu cuenta de …"); null si es Fortnite/Epic o varios. */
export function accessGameName(kind: string | null | undefined): string | null {
  if (kind === "xbox") return "Xbox";
  if (!kind || !(kind in GAMES)) return null;
  return LOGIN_ACCOUNT[kind as GameKey] ?? GAMES[kind as GameKey];
}

/** ¿Hay que pedirle el acceso a su cuenta? (no en regalos ni en recargas por UID) */
export const needsAccess = (kind: DeliveryKind) => kind !== "gift" && kind !== "uid";

/** Cómo se entra a lo que pide una cuenta, sin contar lo demás del pedido: Brawl Stars con un regalo de Fortnite es «brawl»,
 *  no «multi», porque solo se pide la cuenta de Brawl Stars. Si nada pide cuenta, lo mismo que deliveryKind. */
export function askedKind(ids: string[]): DeliveryKind {
  const own = ids.filter((id) => needsAccess(deliveryKind([id])));
  return deliveryKind(own.length ? own : ids);
}

/** Juegos a los que se entra con el correo y un código que llega en ese momento (Supercell ID): no existe contraseña y nunca
 *  se pide. Vale con la clave de un juego o con la forma de entrega del pedido. Igual en el back: lib/paymentProof.js. */
export const codeLogin = (kind: string | null | undefined) => kind === "brawl";

/** Club de Fortnite Global: se puede activar con un código (ver lib/club.ts). */
export const CLUB_CODE_PRODUCT = "club-turquia";

/**
 * ¿El cliente puede elegir cómo activar el Club (con un código o con su cuenta)? Solo si el Club Global es lo
 * único del pedido que necesita entrar a su cuenta. Mismo criterio en el back (lib/paymentProof.js).
 */
export function clubCodeOption(all: string[]): boolean {
  const slugs = all.filter((s) => !modeOf(s));
  return slugs.length > 0 && slugs.every((s) => s === CLUB_CODE_PRODUCT);
}

/** Enlace de seguimiento del pedido (el código lo da el servidor al guardarlo). */
export const trackPath = (token: string) => `/mi-pedido?c=${encodeURIComponent(token)}`;

const MAX_SIDE = 1600;           // px: se lee bien un comprobante y pesa poco
const MIN_WIDTH = 720;           // …y en una captura muy larga manda el lado corto: a lo largo quedaría una tira ilegible
const MAX_PIXELS = 6_000_000;
const MAX_INPUT = 15 * 1024 * 1024;
const MAX_OUTPUT = 2.5 * 1024 * 1024; // el servidor admite 3 MB
const MAX_AS_IS = 3 * 1024 * 1024; // …y la original puede llegar justo hasta ahí
/** Medidas mínimas de la captura del pago (lado largo y corto). Igual en el back: lib/paymentProof.js. */
const MIN_SIDES = [200, 100];

/** Por qué no sirve el archivo que eligió. */
export type ProofProblem = "pdf" | "heic" | "not-image" | "too-big" | "too-small" | "blank" | "unreadable";
export const proofProblem = (e: unknown): ProofProblem => (e instanceof Error ? e.message : "") as ProofProblem || "unreadable";

/** Medidas con las que se envía una imagen de `w` × `h`. */
export function proofSize(w: number, h: number): { width: number; height: number } {
  const long = Math.max(w, h), short = Math.min(w, h);
  const scale = Math.min(1, Math.max(MAX_SIDE / long, Math.min(MIN_WIDTH / short, Math.sqrt(MAX_PIXELS / (w * h)))));
  return { width: Math.max(1, Math.round(w * scale)), height: Math.max(1, Math.round(h * scale)) };
}

/** Filas de puntos (RGBA) de arriba abajo, una cada 8 como mucho: así no se salta ninguna línea de texto. */
function sampleRows(data: Uint8ClampedArray, w: number, h: number): Uint8ClampedArray[] {
  const step = Math.max(1, Math.min(8, Math.floor(h / 200)));
  return Array.from({ length: Math.ceil(h / step) }, (_, i) => data.subarray(i * step * w * 4, (i * step + 1) * w * 4));
}

/** ¿Todo de un solo color? Lo transparente cuenta como blanco, que es como se verá. */
export function isBlankImage(rows: ArrayLike<number>[]): boolean {
  const over = (d: ArrayLike<number>, i: number, channel: number) => 255 - ((255 - d[i + channel]) * d[i + 3]) / 255;
  const seen = new Uint32Array(1 << 15); // cuántos puntos hay de cada color (5 bits por canal)
  let most = 0, r = 0, g = 0, b = 0;
  for (const d of rows) for (let i = 0; i < d.length; i += 4) {
    const x = over(d, i, 0), y = over(d, i, 1), z = over(d, i, 2), n = ++seen[((x >> 3) << 10) | ((y >> 3) << 5) | (z >> 3)];
    if (n > most) { most = n; r = x; g = y; b = z; }
  }
  let written = 0; // filas con algo escrito
  for (const d of rows) {
    let other = 0;
    for (let i = 0; i < d.length && other < 3; i += 4) if (Math.max(Math.abs(over(d, i, 0) - r), Math.abs(over(d, i, 1) - g), Math.abs(over(d, i, 2) - b)) > 40) other++;
    if (other >= 3 && ++written >= 3) return false;
  }
  return true;
}

/** Qué parte de abajo quedó sin dibujar, de 0 a 1: una captura a medio guardar se abre solo hasta donde llega el archivo. */
export function undrawnShare(rows: ArrayLike<number>[]): number {
  let n = 0;
  for (let k = rows.length - 1; k >= 0; k--, n++) {
    const d = rows[k];
    let i = 3;
    while (i < d.length && !d[i]) i += 4;
    if (i < d.length) break;
  }
  return n / rows.length;
}
const PLAIN_BYTES = 0.03; // bytes por punto: una imagen de un solo color pesa menos; una captura con texto, casi siempre más
const MAX_UNDRAWN = 0.15; // un poco menos abajo no quita nada: ahí van los botones del celular

/** Tipo de la imagen si el servidor lo acepta, y si el archivo está entero (llega hasta su marca de final). */
export function imageFile(b: Uint8Array): { type: string; whole: boolean } | null {
  const has = (at: number, text: string) => at >= 0 && [...text].every((ch, i) => b[at + i] === ch.charCodeAt(0));
  if (b[0] === 0xff && b[1] === 0xd8) {
    // Se saltan sus datos (ahí puede ir una miniatura, con su propio final) hasta donde empieza la imagen.
    let i = 2;
    while (i + 3 < b.length && b[i] === 0xff && b[i + 1] !== 0xda) i += 2 + ((b[i + 2] << 8) | b[i + 3]);
    while (i + 1 < b.length && !(b[i] === 0xff && b[i + 1] === 0xd9)) i++;
    return { type: "image/jpeg", whole: i + 1 < b.length };
  }
  if (b[0] === 0x89 && has(1, "PNG")) {
    let i = b.length - 4;
    while (i > 8 && !has(i, "IEND")) i--;
    return { type: "image/png", whole: i > 8 };
  }
  if (has(0, "RIFF") && has(8, "WEBP")) return { type: "image/webp", whole: (b[4] | (b[5] << 8) | (b[6] << 16)) + b[7] * 0x1000000 + 8 <= b.length };
  return null;
}

/** La imagen tal como la eligió, sin reducirla: para cuando el celular no puede dibujarla. */
async function asIs(file: File): Promise<PreparedProof> {
  if (file.size > MAX_AS_IS) throw new Error("too-big");
  const b = new Uint8Array(await file.arrayBuffer()), kind = imageFile(b);
  if (!kind) throw new Error(notOpened(file));
  if (!kind.whole) throw new Error("blank");
  const preview = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error("unreadable"));
    reader.readAsDataURL(new Blob([b], { type: kind.type }));
  });
  return { data: preview.slice(preview.indexOf(",") + 1), preview, bytes: b.length };
}

/** Lienzo que se dibuja sin la parte gráfica del celular, que es la que falla en algunos Android. */
const SOFT: CanvasRenderingContext2DSettings = { willReadFrequently: true };

/** Algunos navegadores con protección contra el rastreo devuelven el lienzo en blanco o revuelto, se dibuje lo que se dibuje. */
function canvasWorks(options?: CanvasRenderingContext2DSettings): boolean {
  try {
    const ctx = document.createElement("canvas").getContext("2d", options);
    if (!ctx) return false;
    ctx.fillStyle = "#c81e1e"; ctx.fillRect(0, 0, 1, 1);
    ctx.fillStyle = "#1e1ec8"; ctx.fillRect(1, 0, 1, 1);
    const d = ctx.getImageData(0, 0, 2, 1).data;
    return [200, 30, 30, 255, 30, 30, 200, 255].every((v, i) => Math.abs(d[i] - v) <= 24);
  } catch { return false; }
}

/** ¿Es el mismo JPEG que sale de un lienzo sin nada (blanco, o negro si ni el fondo se pintó)? */
function isEmptyJpeg(preview: string, w: number, h: number, quality: number): boolean {
  const canvas = document.createElement("canvas"), ctx = canvas.getContext("2d", SOFT);
  if (!ctx) return false;
  canvas.width = w;
  canvas.height = h;
  if (canvas.toDataURL("image/jpeg", quality) === preview) return true;
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, w, h);
  return canvas.toDataURL("image/jpeg", quality) === preview;
}

const notOpened = (file: File): ProofProblem => (/hei[cf]/i.test(`${file.type} ${file.name}`) ? "heic" : "unreadable");
const pause = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

export interface PreparedProof {
  /** Imagen en base64 (sin "data:…") lista para enviar: JPEG, o la original si no se pudo reducir. */
  data: string;
  /** Vista previa (data URL). */
  preview: string;
  bytes: number;
}

/**
 * Reduce la foto del comprobante (máx. 1600 px) y la convierte a JPEG en el navegador:
 * capturas de 3–8 MB quedan en ~150–400 KB y el pedido se envía rápido con datos móviles.
 * `payment`: es la captura del pago; una muy pequeña o de un solo color no se acepta. Si no sirve, lanza un Error cuyo
 * mensaje es un ProofProblem.
 *
 * Con una captura a medio guardar, sin memoria, o en algunos Android (pasó con Chrome: todas las imágenes de un cliente
 * salían blancas), el navegador no falla: dibuja una imagen vacía o cortada. Por eso se mira lo dibujado. Si no está entera se
 * intenta de otras formas; si el archivo está bien y el que no puede es el celular, va la imagen original; y si el archivo
 * está incompleto, no se acepta («blank»).
 */
export async function prepareProof(file: File, { payment = false } = {}): Promise<PreparedProof> {
  const fail = (why: ProofProblem) => new Error(why);
  if (file.type === "application/pdf" || /\.pdf$/i.test(file.name)) throw fail("pdf");
  // Sin tipo se intenta: algunos celulares y navegadores dentro de otras apps no lo dicen.
  if (file.type && !file.type.startsWith("image/")) throw fail("not-image");
  if (file.size > MAX_INPUT) throw fail("too-big");
  const url = URL.createObjectURL(file);
  try {
    const open = (src: string) => new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(fail(notOpened(file)));
      el.src = src;
    });
    const img = await open(url);
    let { width: w, height: h } = proofSize(img.naturalWidth, img.naturalHeight);
    if (payment && (Math.max(w, h) < MIN_SIDES[0] || Math.min(w, h) < MIN_SIDES[1])) throw fail("too-small");
    let canvas = document.createElement("canvas"), ctx = canvas.getContext("2d");
    let soft = false;
    /**
     * Cambia al lienzo SOFT; false si ya se estaba usando o tampoco sirve. No se usa desde el principio porque el JPEG sale con
     * otros bytes y se perdería el aviso de «captura repetida», que compara el archivo exacto.
     */
    const softCanvas = () => {
      if (soft) return false;
      soft = true;
      const other = document.createElement("canvas"), c = other.getContext("2d", SOFT);
      if (!c || !canvasWorks(SOFT)) return false;
      canvas = other;
      ctx = c;
      return true;
    };
    if (!(ctx && canvasWorks()) && !softCanvas()) return await asIs(file);

    let source: CanvasImageSource = img;
    /** Dibuja la imagen. Con `look`, dice además si se ve, si llegó hasta abajo y si es idéntica en todos sus puntos (`flat`). */
    const draw = (look = false) => {
      if (!ctx) throw fail("unreadable");
      canvas.width = w;
      canvas.height = h;
      ctx.drawImage(source, 0, 0, w, h);
      let blank = false, undrawn = 0, flat = false;
      if (look) {
        try {
          const rows = sampleRows(ctx.getImageData(0, 0, w, h).data, w, h);
          blank = isBlankImage(rows);
          undrawn = undrawnShare(rows);
          flat = blank && rows.every((d) => d.every((v, i) => v === rows[0][i & 3]));
        } catch { blank = flat = true; undrawn = 1; } // sin memoria para el lienzo
      }
      ctx.globalCompositeOperation = "destination-over"; // el blanco va detrás: capturas PNG con transparencia
      ctx.fillStyle = "#fff";
      ctx.fillRect(0, 0, w, h);
      return { blank, undrawn, flat, bad: blank || undrawn > MAX_UNDRAWN };
    };
    /** ¿Este celular sí dibuja imágenes? Se prueba con una de dos colores, del mismo tamaño. */
    const drawsImages = async () => {
      const kept = source;
      try {
        const test = document.createElement("canvas"), c = test.getContext("2d", SOFT);
        if (!c) return false;
        test.width = w;
        test.height = h;
        c.fillStyle = "#c81e1e"; c.fillRect(0, 0, w, h);
        c.fillStyle = "#1e1ec8"; c.fillRect(0, 0, w, Math.ceil(h / 2));
        source = await open(test.toDataURL("image/jpeg", 0.85));
        return !draw(true).bad;
      } catch { return false; } finally { source = kept; }
    };
    let seen = draw(true);
    if (seen.bad) {
      await Promise.race([img.decode().catch(() => {}), pause(1500)]); // quizá aún no terminaba de abrirse
      await pause(200);
      seen = draw(true);
    }
    if (seen.bad && softCanvas()) seen = draw(true);
    if (seen.bad) {
      // createImageBitmap sí falla con un archivo incompleto. Safari antiguo no lo tiene.
      const bitmap = typeof createImageBitmap === "function" ? await createImageBitmap(file).catch(() => null) : null;
      if (!bitmap) return await asIs(file);
      source = bitmap;
      seen = draw(true);
      if (seen.blank) {
        // No se dibujó nada, o salió un solo color exacto (una foto oscura no lo es: siempre tiene ruido) y el archivo pesa
        // demasiado para eso o tampoco se dibuja la imagen de prueba: el que falla es el celular.
        const heavy = file.size > img.naturalWidth * img.naturalHeight * PLAIN_BYTES;
        if (seen.undrawn === 1 || (seen.flat && (heavy || !(await drawsImages())))) return await asIs(file);
        if (payment) throw fail("blank"); // la imagen es así. En el chat sí vale: «me sale la pantalla negra»
        if (seen.flat) {
          // Por si acaso va la original, que se ve igual. Si no se puede enviar, va lo dibujado.
          try { return await asIs(file); } catch (e) { if ((e as Error).message === "blank") throw e; }
          draw();
        }
      }
    }
    for (let quality = 0.85; ;) {
      const preview = canvas.toDataURL("image/jpeg", quality);
      const data = preview.slice(preview.indexOf(",") + 1), bytes = Math.round(data.length * 0.75);
      // Sin memoria para el lienzo, algunos celulares devuelven una imagen vacía («data:,») en vez de un error; en otros se
      // dibuja bien pero se guarda una hoja vacía: si pesa como una (más ~2 KB de cabecera), se compara con ella.
      if (!preview.startsWith("data:image/jpeg;base64,") || (!seen.flat && bytes < 2000 + w * h * PLAIN_BYTES && isEmptyJpeg(preview, w, h, quality))) {
        if (!softCanvas()) return await asIs(file);
        draw();
        continue;
      }
      if (bytes <= MAX_OUTPUT) return { data, preview, bytes };
      if (quality < 0.5) throw fail("too-big");
      w = Math.round(w * 0.85); // una foto con mucho detalle: un poco más pequeña y con menos calidad
      h = Math.round(h * 0.85);
      quality -= 0.15;
      draw();
    }
  } finally {
    URL.revokeObjectURL(url);
  }
}
