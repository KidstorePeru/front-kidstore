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
 *  código, o servidor de Discord. */
export type DirectWay = "uid" | "user" | "pass" | "group" | "key" | "server";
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

/** ¿Ese interruptor está encendido? Si no existe en la base de datos, SÍ (todo se completa en la web). */
export const flowOn = (overrides: Record<string, boolean>, key: string) => overrides[key] !== false;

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
/** Medidas mínimas de la captura del pago (lado largo y corto). Igual en el back: lib/paymentProof.js. */
const MIN_SIDES = [200, 100];

/** Por qué no sirve el archivo que eligió. */
export type ProofProblem = "pdf" | "heic" | "not-image" | "too-big" | "too-small" | "unreadable";
export const proofProblem = (e: unknown): ProofProblem => (e instanceof Error ? e.message : "") as ProofProblem || "unreadable";

/** Medidas con las que se envía una imagen de `w` × `h`. */
export function proofSize(w: number, h: number): { width: number; height: number } {
  const long = Math.max(w, h), short = Math.min(w, h);
  const scale = Math.min(1, Math.max(MAX_SIDE / long, Math.min(MIN_WIDTH / short, Math.sqrt(MAX_PIXELS / (w * h)))));
  return { width: Math.max(1, Math.round(w * scale)), height: Math.max(1, Math.round(h * scale)) };
}

export interface PreparedProof {
  /** JPEG en base64 (sin "data:…") listo para enviar. */
  data: string;
  /** Vista previa (data URL). */
  preview: string;
  bytes: number;
}

/**
 * Reduce la foto del comprobante (máx. 1600 px) y la convierte a JPEG en el navegador:
 * capturas de 3–8 MB quedan en ~150–400 KB y el pedido se envía rápido con datos móviles.
 * `payment`: es la captura del pago; una muy pequeña no se acepta (el servidor tampoco). Si no sirve, lanza un Error cuyo
 * mensaje es un ProofProblem.
 */
export async function prepareProof(file: File, { payment = false } = {}): Promise<PreparedProof> {
  const fail = (why: ProofProblem) => new Error(why);
  if (file.type === "application/pdf" || /\.pdf$/i.test(file.name)) throw fail("pdf");
  // Sin tipo se intenta: algunos celulares y navegadores dentro de otras apps no lo dicen.
  if (file.type && !file.type.startsWith("image/")) throw fail("not-image");
  if (file.size > MAX_INPUT) throw fail("too-big");
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(fail(/hei[cf]/i.test(`${file.type} ${file.name}`) ? "heic" : "unreadable"));
      el.src = url;
    });
    let { width: w, height: h } = proofSize(img.naturalWidth, img.naturalHeight);
    if (payment && (Math.max(w, h) < MIN_SIDES[0] || Math.min(w, h) < MIN_SIDES[1])) throw fail("too-small");
    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d");
    if (!ctx) throw fail("unreadable");
    for (let quality = 0.85; ; quality -= 0.15) {
      canvas.width = w;
      canvas.height = h;
      ctx.fillStyle = "#fff"; // capturas PNG con transparencia: fondo blanco
      ctx.fillRect(0, 0, w, h);
      ctx.drawImage(img, 0, 0, w, h);
      const preview = canvas.toDataURL("image/jpeg", quality);
      // Sin memoria para el lienzo, algunos celulares devuelven una imagen vacía («data:,») en vez de un error.
      if (!preview.startsWith("data:image/jpeg;base64,")) throw fail("unreadable");
      const data = preview.slice(preview.indexOf(",") + 1), bytes = Math.round(data.length * 0.75);
      if (bytes <= MAX_OUTPUT) return { data, preview, bytes };
      if (quality < 0.5) throw fail("too-big");
      w = Math.round(w * 0.85); // una foto con mucho detalle: un poco más pequeña y con menos calidad
      h = Math.round(h * 0.85);
    }
  } finally {
    URL.revokeObjectURL(url);
  }
}
