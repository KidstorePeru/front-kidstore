"use client";
// Cómo se compra cada juego con la página genérica (GameBuyClient): pestañas, qué se le pregunta al
// cliente (paso 2: opciones, requisitos y su dato), avisos, filas del resumen y textos de "Cómo funciona".
// Los textos van en pares [español, inglés]. Para un juego nuevo: añadir su entrada aquí, su ruta en
// app/games/<juego> y su grupo en lib/paymentProof (front y back) si va con comprobante + chat.
import type { ReactNode } from "react";
import Link from "next/link";
import {
  ArrowUpRight, AtSign, CalendarDays, Clapperboard, Coins, Crown, Gem, Globe2, Moon, Rocket, ShieldCheck, Sparkles, Ticket, TrainFront, UserRound,
  UsersRound, type LucideIcon,
} from "lucide-react";
import { HelpSteps as Help, InfoList, NoticeBox, type ImgFit } from "@/components/purchase/PurchaseKit";
import type { Fact } from "@/components/purchase/PurchasePage";
import { isPlayerId } from "@/components/purchase/typed";
import type { AgainData } from "@/components/purchase/again";
import type { CheckKind } from "@/components/purchase/PlayerCheck";
import { MAX_NOTE } from "@/components/checkout/tiktokCart";
import { ALL_PLATFORMS as EPIC_PLATFORMS } from "./FortnitePurchaseParts";
import { GAMES, type GameKey } from "@/lib/paymentProof";
import { platformLabel, SIGN_IN, signInHint } from "@/lib/signIn";
import { CRISTALES, CRONONUCLEOS, BENDICION } from "@/data/genshinimpact";
import { ESQUIRLAS, PASES as HSR_PASES } from "@/data/honkaistarrail";
import { FOTOGRAMAS, PASES as ZZZ_PASES } from "@/data/zenlesszonezero";
import { LUNITA, PASES as WW_PASES, type WWProduct } from "@/data/wutheringwaves";
import { TOKENS } from "@/data/honorofkings";
import { DIAMANTES_FF, PASES_FF } from "@/data/freefire";
import { ORO } from "@/data/bloodstrike";
import { DIAMANTES_ML, PASES_ML } from "@/data/mobilelegends";
import { GEMAS } from "@/data/stumbleguys";
import { TFT_COINS } from "@/data/tft";
import { RP } from "@/data/leagueoflegends";
import { GEMAS_BRAWL, PASES_BRAWL } from "@/data/brawlstars";
import { CREDITOS } from "@/data/rocketleague";
import { SOLO_USUARIO, VIA_CUENTA, ROBLOX_PLUS, VIA_GRUPO, VIA_GAMEPASS, GRUPOS, gamepassPrice, plusTierBenefits, robuxNumber } from "@/data/roblox";
import { NITRO, MEJORAS } from "@/data/discord";
import { MONEDAS } from "@/data/tiktok";
import { tiktokUser } from "@/lib/tiktok";

type L2 = readonly [string, string];
/** Ficha de la cabecera: icono, español, inglés. La de «sin contraseña» o «con acceso» la añade la página. */
type FactDef = readonly [Fact["icon"], string, string];
export type Sel = Record<string, string | undefined>;

/** Producto como lo usa la página (cada juego lo arma desde sus datos). */
export interface BuyItem {
  slug: string; name: string; nameEN?: string; img: string;
  price: number; priceOld: number; badge?: string;
  region: string; format: string; tabLabel: string; tabLabelEN?: string;
  /** "Recibes" en el resumen (cantidad con bono). */
  gets?: L2;
  /** Wuthering Waves: precio por UID. */
  alt?: { price: number; priceOld: number };
  /** En un grupo con `all`: tarjeta grande (las demás salen solo en la lista de todas las cantidades). */
  featured?: boolean;
  /** Nombre corto para esa lista («1.500»). */
  short?: L2;
  /** Tiempo de entrega propio. */
  delivery?: L2;
  /** Precio que debe tener el Gamepass, en Robux. */
  pass?: number;
  /** Qué incluye (Roblox Plus). */
  bullets?: { es: string[]; en: string[] };
  /** Discord: se entrega con un link de activación (prueba de Nitro de 3 meses). */
  key?: boolean;
  backupCodes?: boolean;
}
interface Chip {
  key: string; label: L2; error: L2; notice: L2; hint?: L2;
  options: { id: string; label: string | L2; wide?: boolean; icon?: boolean }[];
}
interface Field {
  key: "gameName" | "uid" | "link"; label: L2; placeholder: L2; hint?: L2; error: L2;
  help?: ReactNode; valid?: (v: string) => boolean;
  /** Se comprueba antes de pagar si ese producto se entrega solo (un `uid` siempre, salvo null: no se puede comprobar). */
  check?: CheckKind | null;
  /** Aviso si escribió algo que no vale (sin esto, el mismo que si lo dejó vacío). */
  wrong?: L2;
}
export interface Plan {
  chips: Chip[];
  /** Cuenta para el aviso de acceso (null: no se entra a su cuenta). */
  access?: string | null;
  notices?: ReactNode;
  field?: Field;
  /** Mobile Legends: segundo número junto al ID. Se guarda en el dato `server` del pedido. */
  zone?: { label: L2; placeholder: L2; error: L2 };
  rows: { label: string; value: string }[];
  /** Servidor fijo (se guarda en el pedido aunque no se pregunte). */
  server?: string;
  /** Casilla que el cliente debe marcar antes de comprar (requisitos). */
  confirm?: { label: L2; error: L2 };
  step2?: L2;
  /** Fichas de la cabecera (en vez de las del juego). */
  facts?: readonly FactDef[];
  how: { steps: { title: string; text: string }[]; faqs: { q: string; a: ReactNode }[] };
}
interface Group {
  id: string; tab: L2; icon: LucideIcon; items: BuyItem[]; section: L2; title: L2; step1: L2; choose: L2;
  /** Muchas cantidades: lista plegada con todas debajo de las tarjetas (las `featured`). */
  all?: { title: L2; hint: (min: L2, max: L2) => L2 };
}
interface Ctx {
  group: string; item: BuyItem | null; sel: Sel; EN: boolean; viaChat: boolean;
  /** Pestañas visibles (el panel puede ocultar alguna): no se manda a nadie a una oculta. */
  tabs: string[];
}
export interface GameDef {
  slug: string; name: string; flow: GameKey; facts: readonly FactDef[]; groups: Group[];
  /** Cómo va la imagen en su recuadro (sin esto, dibujo suelto: completo sobre fondo oscuro). */
  imgFit?: ImgFit;
  /** Cómo se llama el ID en ese juego (sin esto, «UID»). */
  idName?: L2;
  defaults?: Sel;
  plan: (c: Ctx) => Plan;
  price?: (item: BuyItem, sel: Sel) => { price: number; priceOld: number } | undefined;
  cart?: (item: BuyItem, sel: Sel, EN: boolean) => { slug: string; name: string };
}

/** Enlace de cada pestaña: la primera es la página del juego. */
export const groupHref = (def: GameDef, id: string) => (id === def.groups[0].id ? `/games/${def.slug}` : `/games/${def.slug}/${id}`);

/** «Comprar de nuevo»: los datos de un pedido anterior, puestos en los campos del paso 2. */
export function fromOrder(def: GameDef, group: string, d: AgainData): { sel: Sel; fields: Record<string, string> } {
  const sel: Sel = { ...def.defaults, ...(d.method ? { method: d.method } : {}) };
  for (const c of def.plan({ group, item: null, sel, EN: false, viaChat: true, tabs: [] }).chips) {
    // El servidor se guardó con su nombre en español; la plataforma, con su código.
    const o = c.options.find(({ id, label }) => (c.key === "platform" ? id === d.platform : c.key === "server" && (typeof label === "string" ? label : label[0]) === d.server));
    if (o) sel[c.key] = o.id;
  }
  return { sel, fields: { gameName: d.gameName ?? "", uid: d.uid ?? "", zone: d.server ?? "" } };
}

// ── Piezas comunes ────────────────────────────────────────────────────────────
const T = (EN: boolean, t: L2) => (EN ? t[1] : t[0]);
const PAY: L2 = ["paga con Yape, Plin, transferencia, PayPal o Binance Pay", "pay with Yape, Plin, bank transfer, PayPal or Binance Pay"];
const MINUTES: L2 = ["En minutos", "In minutes"];
const THEY_ARRIVE: L2 = ["Llegan a tu cuenta en pocos minutos.", "They arrive in your account within minutes."];
/** Monedas que en inglés van en singular («Get your Monochrome»). */
const IT_ARRIVES: L2 = [THEY_ARRIVE[0], "It arrives in your account within minutes."];
const row = (EN: boolean, label: L2, value: string | L2) => ({ label: T(EN, label), value: typeof value === "string" ? value : T(EN, value) });
const DELIVERY: L2 = ["Entrega", "Delivery"];
const REGION: L2 = ["Región", "Region"];
const SERVER: L2 = ["Servidor", "Server"];

const base = (p: { slug: string; name: string; nameEN?: string; img: string; price: number; priceOld: number; badge?: string;
  region: string; format: string; tabLabel: string; tabLabelEN?: string; amount?: string; amountEN?: string }): BuyItem => ({
  slug: p.slug, name: p.name, nameEN: p.nameEN, img: p.img, price: p.price, priceOld: p.priceOld, badge: p.badge,
  region: p.region, format: p.format, tabLabel: p.tabLabel, tabLabelEN: p.tabLabelEN,
  gets: p.amount ? [p.amount, p.amountEN || p.amount] : undefined,
});

/** «Recibes 2.180 + 218 de regalo», con los miles escritos como en el nombre del producto. */
const bonusText = (units: number, bonus: number): L2 => [`${robuxNumber(units, false)} + ${robuxNumber(bonus, false)} de regalo`, `${robuxNumber(units, true)} + ${robuxNumber(bonus, true)} bonus`];
const withBonus = (p: Parameters<typeof base>[0] & { units: number; bonus?: number }): BuyItem => ({ ...base(p), gets: p.bonus ? bonusText(p.units, p.bonus) : undefined });
const BONUS = (what: L2, [n, extra]: [number, number]): { q: L2; a: L2 } => ({
  q: [`¿El regalo de ${what[0]} ya está incluido?`, `Is the ${what[1]} bonus already included?`],
  a: [`Sí. La cantidad que ves es el total que recibes: por ejemplo, ${robuxNumber(n + extra, false)} son ${bonusText(n, extra)[0]}.`,
      `Yes. The amount shown is the total you get: for example, ${robuxNumber(n + extra, true)} is ${bonusText(n, extra)[1]}.`],
});
const WHERE_ID: L2 = ["¿Dónde encuentro mi ID?", "Where do I find my ID?"];
const DIGITS = (id: string): Pick<Field, "valid" | "wrong"> => ({
  valid: isPlayerId,
  wrong: [`Revisa tu ${id}: solo lleva números. No es tu nombre.`, `Check your ${id}: it only has numbers. It isn't your name.`],
});
/** ID numérico del jugador (se comprueba antes de pagar si el juego se entrega solo). */
const idField = (o: { label: L2; ph: string; help: ReactNode; hint?: L2 }): Field => ({
  key: "uid", label: o.label, placeholder: [`Ej: ${o.ph}`, `e.g. ${o.ph}`], help: o.help,
  hint: o.hint ?? ["Sin contraseña: solo necesitamos tu ID.", "No password: we only need your ID."],
  error: [`Escribe ${o.label[0].replace(/^Tu /, "tu ")}`, `Enter ${o.label[1].replace(/^Your /, "your ")}`],
  ...DIGITS("ID"),
});

const serverChip = (servers: L2[], label: L2 = ["¿En qué servidor está tu cuenta?", "Which server is your account on?"]): Chip => ({
  key: "server", label,
  error: ["Elige tu servidor", "Choose your server"],
  notice: ["Elige el servidor de tu cuenta (paso 2).", "Choose your account server (step 2)."],
  options: servers.map((s) => ({ id: s[1].toLowerCase().replace(/[^a-z]/g, ""), label: s })),
});
const loginChip = (game: string, options: Chip["options"]): Chip => ({
  key: "platform",
  label: [`¿Con qué inicias sesión en ${game}?`, `How do you sign in to ${game}?`],
  error: ["Elige una opción", "Choose one option"],
  notice: [`Dinos con qué inicias sesión en ${game} (paso 2).`, `Tell us how you sign in to ${game} (step 2).`],
  options,
});
/** Las mismas opciones (y la misma ayuda) que la ventana donde envía su acceso: lib/signIn.ts. */
const signInChip = (game: "genshin" | "hsr" | "zzz" | "roblox"): Chip => ({
  ...loginChip(GAMES[game], SIGN_IN[game]!.map((id) => ({ id, label: [platformLabel(id, false), platformLabel(id, true)], icon: true }))),
  hint: signInHint(game),
});
const nameField = (label: L2, placeholder: L2): Field => ({
  key: "gameName", label, placeholder,
  hint: ["Para comprobar que entramos a la cuenta correcta.", "So we can check it's the right account."],
  error: [`Escribe ${label[0].replace(/^Tu /, "tu ")}`, `Enter ${label[1].replace(/^Your /, "your ")}`],
});
const serverRow = (EN: boolean, chip: Chip, sel: Sel) => {
  const o = chip.options.find((x) => x.id === sel.server);
  return o ? [row(EN, SERVER, o.label as L2)] : [];
};

// ── Free Fire: pase y tarjetas ────────────────────────────────────────────────
const FF_GETS: Record<string, L2> = {
  "ff-pase-booyah": ["Recompensas premium de esta temporada", "This season's premium rewards"],
  "ff-tarjeta-semanal": ["60 Diamantes al momento + 40 por día (7 días)", "60 Diamonds now + 40 a day (7 days)"],
  "ff-tarjeta-mensual": ["300 Diamantes al momento + 50 por día (30 días)", "300 Diamonds now + 50 a day (30 days)"],
};
const FF_CARDS: Record<string, { title: L2; text: L2 }> = {
  "ff-tarjeta-semanal": { title: ["340 Diamantes en 7 días, no todos juntos", "340 Diamonds over 7 days, not all at once"],
    text: ["Recibes 60 al activarse y 40 más cada día.", "You get 60 on activation and 40 more each day."] },
  "ff-tarjeta-mensual": { title: ["1.800 Diamantes en 30 días, no todos juntos", "1,800 Diamonds over 30 days, not all at once"],
    text: ["Recibes 300 al activarse y 50 más cada día.", "You get 300 on activation and 50 more each day."] },
};
const FF_REGION: { q: L2; a: L2 } = {
  q: ["¿Sirve para mi cuenta?", "Does it work for my account?"],
  a: ["Es para cuentas de la región Latinoamérica. Si tu cuenta es de otra región (Brasil va aparte), escríbenos antes de comprar.",
      "It's for accounts on the Latin America region. If your account is on another region (Brazil is separate), message us before buying."],
};
/** Lo que haría perder dinero al cliente: repetir el pase (Garena solo da 10 tokens) o una tarjeta que sigue activa. */
function FreeFireNotice({ slug, EN }: { slug?: string; EN: boolean }) {
  const pass = !slug || slug === "ff-pase-booyah", card = slug !== "ff-pase-booyah";
  return (
    <>
      {pass && (
        <NoticeBox tone="warn" icon={<CalendarDays size={19} />} title={T(EN, ["El Pase Booyah es solo de esta temporada", "The Booyah Pass is for this season only"])}>
          {T(EN, ["La temporada cambia cada mes: mira en el juego cuántos días quedan. Si falta 1 día o menos, escríbenos antes de comprar: el pase vale para la temporada en la que lo cargamos. Si ya tienes el pase de esta temporada, no lo compres: Garena solo te daría 10 tokens FF.",
                  "The season changes every month: check in the game how many days are left. If there's 1 day or less, message us before buying: the pass is for the season in which we load it. If you already have this season's pass, don't buy it: Garena would only give you 10 FF tokens."])}
        </NoticeBox>
      )}
      {card && (
        <NoticeBox tone="warn" icon={<CalendarDays size={19} />} title={T(EN, (slug && FF_CARDS[slug]?.title) || ["Las tarjetas entregan Diamantes cada día", "Memberships give Diamonds every day"])}>
          {T(EN, (slug && FF_CARDS[slug]?.text) || ["Recibes una parte al activarse y el resto poco a poco.", "You get part of them on activation and the rest little by little."])}{" "}
          {T(EN, ["Los de cada día no llegan solos: entra al juego y recógelos. Si ya tienes una tarjeta activa, espera a que termine antes de comprar otra; si no, podrías recibir menos Diamantes.",
                  "The daily ones aren't automatic: log in and collect them. If you already have an active membership, wait until it ends before buying another one; otherwise you could get fewer Diamonds."])}
        </NoticeBox>
      )}
    </>
  );
}

/** "Cómo funciona" cuando entramos a su cuenta (el acceso se envía después de pagar). `code`: se entra con su correo y un
 *  código, sin contraseña (lib/paymentProof.ts → codeLogin). */
function accessHow(EN: boolean, viaChat: boolean, o: {
  what: L2; ask: L2; done: L2; account: L2; faqs?: { q: L2; a: L2 }[]; doneText?: L2; code?: { steps: L2; why: L2 };
}) {
  return {
    steps: [
      { title: T(EN, ["Eliges y pagas", "Choose and pay"]),
        text: EN ? `Pick ${o.what[1]}${o.ask[1]}, and ${PAY[1]}${viaChat ? ", then upload the screenshot" : ""}.`
                 : `Elige ${o.what[0]}${o.ask[0]}, y ${PAY[0]}${viaChat ? "; luego subes la captura" : ""}.` },
      o.code ? { title: T(EN, ["Accedemos a tu cuenta", "We access your account"]), text: T(EN, o.code.steps) }
      : viaChat
        ? { title: T(EN, ["Nos envías el acceso", "Send us the access"]),
            text: T(EN, ["Subes la captura del pago y, en el chat de tu pedido, nos envías el acceso a tu cuenta con el botón seguro.",
                         "Upload your payment screenshot and, in your order chat, send us your account access with the secure button."]) }
        : { title: T(EN, ["Te escribimos", "We message you"]),
            text: T(EN, ["Te contactamos por WhatsApp para entrar a tu cuenta de forma segura y, si hace falta, te pedimos el código de verificación.",
                         "We contact you on WhatsApp to access your account safely and ask for the verification code if needed."]) },
      { title: T(EN, o.done), text: T(EN, o.doneText ?? ["Llega a tu cuenta en pocos minutos.", "It arrives in your account within minutes."]) },
    ],
    faqs: [
      { q: T(EN, ["¿Qué necesitan de mi cuenta?", "What do you need from my account?"]), a: T(EN, o.account) },
      { q: T(EN, ["¿Por qué me pedirán un código?", "Why will you ask me for a code?"]),
        a: o.code ? T(EN, o.code.why)
          : EN ? `Many accounts have two-step verification: when we sign in, a code is sent to your email or phone. You send it to us ${viaChat ? "in your order chat" : "on WhatsApp"} and we finish the delivery.`
              : `Muchas cuentas tienen verificación en dos pasos: al entrar, te llega un código a tu correo o celular. Nos lo pasas ${viaChat ? "por el chat de tu pedido" : "por WhatsApp"} y terminamos la entrega.` },
      ...(o.faqs ?? []).map((f) => ({ q: T(EN, f.q), a: T(EN, f.a) })),
    ],
  };
}

/** "Cómo funciona" cuando NO entramos a su cuenta (UID, usuario, código o servidor). */
function directHow(EN: boolean, viaChat: boolean, o: { what: L2; ask: L2; work: L2; done: L2; doneText: L2; faqs?: { q: L2; a: L2 }[] }) {
  return {
    steps: [
      { title: T(EN, ["Eliges y pagas", "Choose and pay"]),
        text: EN ? `Pick ${o.what[1]}${o.ask[1]}, and ${PAY[1]}${viaChat ? ", then upload the screenshot" : ""}.`
                 : `Elige ${o.what[0]}${o.ask[0]}, y ${PAY[0]}${viaChat ? "; luego subes la captura" : ""}.` },
      viaChat
        ? { title: T(EN, ["Verificamos tu pago", "We check your payment"]), text: T(EN, o.work) }
        : { title: T(EN, ["Te escribimos", "We message you"]),
            text: T(EN, ["Te contactamos por WhatsApp para confirmar tu pedido. No necesitamos tu contraseña.",
                         "We contact you on WhatsApp to confirm your order. We don't need your password."]) },
      { title: T(EN, o.done), text: T(EN, o.doneText) },
    ],
    faqs: [
      { q: T(EN, ["¿Necesitan mi contraseña?", "Do you need my password?"]),
        a: T(EN, ["No. Para esta compra no entramos a tu cuenta.", "No. We don't sign in to your account for this purchase."]) },
      ...(o.faqs ?? []).map((f) => ({ q: T(EN, f.q), a: T(EN, f.a) })),
    ],
  };
}

/** `after`: qué pasa en las compras siguientes. Cambia por juego: solo lo confirmado. */
const FIRST_DOUBLE = (what: L2, after: L2): { q: L2; a: L2 } => ({
  q: ["¿Qué es el doble de la primera recarga?", "What is the first top-up bonus?"],
  a: [`La primera vez que compras cada cantidad recibes el doble de ${what[0]} (por ejemplo, 60 + 60). ${after[0]}`,
      `The first time you buy each amount you get double ${what[1]} (for example, 60 + 60). ${after[1]}`],
});
/** Genshin, Honkai: Star Rail y Wuthering Waves. Zenless no: el juego no publica cuánto extra da. */
const EXTRA_AFTER: L2 = ["Después recibes la cantidad más un extra (por ejemplo, 300 + 30), salvo en la de 60.",
  "After that, you get the amount plus an extra (for example, 300 + 30), except on the 60 pack."];
/** Genshin (Cristales) y Honkai: Star Rail, donde el juego ya reinició el doble alguna vez. */
const EXTRA_AND_RESET: L2 = [`${EXTRA_AFTER[0]} A veces el juego reinicia el doble: míralo en su tienda.`,
  `${EXTRA_AFTER[1]} The game sometimes resets this bonus: check its shop.`];

// ── HoYoverse (Genshin, Honkai: Star Rail, Zenless Zone Zero) ────────────────
function hoyoPlan(o: { game: "genshin" | "hsr" | "zzz"; servers: L2[] | null; fixedServer?: L2; name: L2; namePh: L2; currency: L2; after: L2; done: L2; doneText: L2; passDone: L2; note?: (EN: boolean, tabs: string[]) => ReactNode }) {
  return ({ group, sel, EN, viaChat, tabs }: Ctx, firstGroup: string): Plan => {
    const chip = o.servers ? serverChip(o.servers) : null, login = signInChip(o.game);
    const coins = group === firstGroup;
    return {
      chips: chip ? [chip, login] : [login],
      access: GAMES[o.game],
      notices: o.fixedServer ? (
        <NoticeBox tone="warn" icon={<Globe2 size={19} />} title={T(EN, [`Solo servidor ${o.fixedServer[0]}`, `${o.fixedServer[1]} server only`])}>
          {T(EN, [`Esta recarga es para cuentas del servidor ${o.fixedServer[0]}.`, `This top-up is for accounts on the ${o.fixedServer[1]} server.`])}
        </NoticeBox>
      ) : o.note?.(EN, tabs),
      field: nameField(o.name, o.namePh),
      server: o.fixedServer?.[0],
      rows: [
        ...(chip ? serverRow(EN, chip, sel) : o.fixedServer ? [row(EN, SERVER, o.fixedServer)] : []),
        row(EN, DELIVERY, MINUTES),
      ],
      how: accessHow(EN, viaChat, {
        what: coins ? ["la cantidad", "the amount"] : ["el pase", "the pass"],
        ask: [`, dinos ${o.servers ? "tu servidor, " : ""}con qué inicias sesión y ${o.name[0].replace(/^Tu /, "tu ")}`, `, tell us ${o.servers ? "your server, " : ""}how you sign in and ${o.name[1].replace(/^Your /, "your ")}`],
        done: coins ? o.done : o.passDone, doneText: coins ? o.doneText : undefined,
        account: [`${o.servers ? "El servidor de tu cuenta, con" : "Con"} qué inicias sesión (HoYoverse, Google, Apple, Facebook o X) y ${o.name[0].replace(/^Tu /, "tu ")}. El acceso nos lo envías después de pagar.`,
                  `${o.servers ? "Your account server, how" : "How"} you sign in (HoYoverse, Google, Apple, Facebook or X) and ${o.name[1].replace(/^Your /, "your ")}. You send us the access after paying.`],
        faqs: coins ? [FIRST_DOUBLE(o.currency, o.after)] : [],
      }),
    };
  };
}

const GENSHIN: { game: "genshin"; servers: L2[]; name: L2; namePh: L2 } = {
  game: "genshin",
  servers: [["América", "America"], ["Europa", "Europe"], ["Asia", "Asia"], ["HK/MO/TW", "HK/MO/TW"]],
  name: ["Tu nombre de viajero", "Your traveler name"], namePh: ["Tu nombre en Genshin Impact", "Your name in Genshin Impact"],
};
const genshinPlan = hoyoPlan({
  ...GENSHIN,
  currency: ["Cristales", "Crystals"], after: EXTRA_AND_RESET,
  done: ["Recibes tus Cristales", "Get your Crystals"], doneText: THEY_ARRIVE, passDone: ["Recibes tu Bendición", "Get your Blessing"],
});
// Crononúcleos: mismo proceso que los Cristales. Se avisa para qué son, porque es fácil confundirlos.
const nexusPlan = hoyoPlan({
  ...GENSHIN,
  currency: ["Crononúcleos", "Chronal Nexus"],
  after: [`La mitad extra es especial: no sirve para regalar. ${EXTRA_AFTER[0]}`, `The extra half is special: it can't be used for gifts. ${EXTRA_AFTER[1]}`],
  done: ["Recibes tus Crononúcleos", "Get your Chronal Nexus"], doneText: IT_ARRIVES, passDone: ["Recibes tus Crononúcleos", "Get your Chronal Nexus"],
  note: (EN, tabs) => (
    <InfoList title={T(EN, ["¿Para qué sirven los Crononúcleos?", "What is Chronal Nexus for?"])} items={EN
      ? ["Buying Miliastra Wonderland outfits in the in-game shop.", "Exchanging it for Arcane Keystones, for a chance at rare outfits in that mode.",
         ...(tabs.includes("cristales") ? [<>Want Primogems to wish for characters, or an outfit for one of them? Then choose <Link href="/games/genshin-impact" className="font-bold text-primary underline">Genesis Crystals</Link>.</>] : [])]
      : ["Comprar vestuarios de Miliastra Wonderland en la tienda del juego.", "Canjearlos por Esquirlas arcanas, para probar suerte con vestuarios raros de ese modo.",
         ...(tabs.includes("cristales") ? [<>¿Quieres Protogemas para conseguir personajes, o un vestuario para uno de ellos? Entonces elige <Link href="/games/genshin-impact" className="font-bold text-primary underline">Cristales de Génesis</Link>.</>] : [])]} />
  ),
});
const hsrPlan = hoyoPlan({
  game: "hsr",
  servers: [["América", "America"], ["Europa", "Europe"], ["Asia", "Asia"], ["HK/MO/TW", "HK/MO/TW"]],
  name: ["Tu nombre de Trailblazer", "Your Trailblazer name"], namePh: ["Tu nombre en Honkai: Star Rail", "Your name in Honkai: Star Rail"],
  currency: ["Esquirlas", "Shards"], after: EXTRA_AND_RESET,
  done: ["Recibes tus Esquirlas", "Get your Shards"], doneText: THEY_ARRIVE, passDone: ["Recibes tu pase", "Get your pass"],
});
const zzzPlan = hoyoPlan({
  game: "zzz", servers: null, fixedServer: ["América", "America"],
  name: ["Tu nombre en el juego", "Your in-game name"], namePh: ["Tu nombre en Zenless Zone Zero", "Your name in Zenless Zone Zero"],
  currency: ["Fotogramas", "Monochrome"],
  after: ["Si ya la compraste, no vuelves a recibir el doble, salvo que el juego lo reinicie: míralo en su tienda.",
    "If you already bought it, you don't get double again unless the game resets it: check its shop."],
  done: ["Recibes tus Fotogramas", "Get your Monochrome"], doneText: IT_ARRIVES, passDone: ["Recibes tu membresía", "Get your membership"],
});

// ── Wuthering Waves: por cuenta o solo por UID (precio distinto) ─────────────
const WW_METHOD: Chip = {
  key: "method",
  label: ["¿Cómo hacemos la recarga?", "How should we top up?"],
  error: ["Elige una opción", "Choose one option"],
  notice: ["Elige cómo hacemos la recarga (paso 2).", "Choose how we top up (step 2)."],
  options: [
    { id: "cuenta", label: ["Con acceso a tu cuenta", "With account access"], wide: true },
    { id: "uid", label: ["Solo con tu UID (sin contraseña)", "UID only (no password)"], wide: true },
  ],
};
const LOL_LOGIN = loginChip("League of Legends", [
  { id: "riot", label: "Riot", icon: true }, { id: "google", label: "Google", icon: true },
  { id: "facebook", label: "Facebook", icon: true }, { id: "xbox", label: "Xbox", icon: true },
  { id: "playstation", label: "PlayStation", icon: true },
]);
const LOL_SERVER = serverChip([["LAN", "LAN"], ["LAS", "LAS"]]);
/** Brawl Stars: se entra con Supercell ID (su correo y un código que le llega en ese momento). */
const supercellCode = (viaChat: boolean): { steps: L2; why: L2 } => ({
  steps: viaChat
    ? ["Subes la captura del pago y, en el chat de tu pedido, nos envías el correo de tu Supercell ID con el botón seguro. Te llega un código a ese correo y nos lo pasas por el chat.",
       "Upload your payment screenshot and, in your order chat, send us your Supercell ID email with the secure button. A code arrives at that email and you send it to us in the chat."]
    : ["Te contactamos por WhatsApp para pedirte el correo de tu Supercell ID y el código que te llegue.",
       "We contact you on WhatsApp to ask for your Supercell ID email and the code you receive."],
  why: [`Supercell ID no usa contraseña: cada vez que alguien inicia sesión, envía un código a tu correo. Nos lo pasas ${viaChat ? "por el chat de tu pedido" : "por WhatsApp"} apenas te llegue y terminamos la entrega.`,
        `Supercell ID has no password: every time someone signs in, it sends a code to your email. You send it to us ${viaChat ? "in your order chat" : "on WhatsApp"} as soon as you get it and we finish the delivery.`],
});
const WW_LOGIN = loginChip("Wuthering Waves", [
  { id: "kuro", label: "Kuro", icon: true }, { id: "email", label: ["Correo", "Email"], icon: true },
  { id: "facebook", label: "Facebook", icon: true }, { id: "google", label: "Google", icon: true },
]);
const WW_SERVER = serverChip([["América", "America"], ["Europa", "Europe"], ["Asia", "Asia"], ["SEA", "SEA"]]);
const wwItem = (p: WWProduct): BuyItem => ({
  ...base({ ...p, price: p.priceCuenta, priceOld: p.priceOldCuenta }),
  alt: { price: p.priceUID, priceOld: p.priceOldUID },
});

// ── Roblox ────────────────────────────────────────────────────────────────────
const ROBLOX_DELIVERY = (p: { deliveryTime?: string; deliveryTimeEN?: string }): L2 | undefined =>
  p.deliveryTime ? [p.deliveryTime, p.deliveryTimeEN || p.deliveryTime] : undefined;

const GROUP_TIME: L2 = ["Al confirmar tu pago (con 14 días en el grupo)", "Once we confirm payment (14 days in the group)"];
const ACCOUNT_TIME: L2 = ["10 min – 7 horas", "10 min – 7 hours"];
const PLUS_TIME: L2 = ["Hasta 15 minutos", "Up to 15 minutes"];

/** Robux con solo el usuario (dic 2026): los requisitos y tiempos son los del proveedor. */
function robloxUserPlan(EN: boolean, viaChat: boolean, item: BuyItem | null, tabs: string[]): Plan {
  const account = tabs.includes("cuenta"), group = tabs.includes("grupo");
  return {
    chips: [], access: null, step2: ["Tus datos", "Your details"],
    facts: [["fast", ...(item?.delivery ?? MINUTES)], ["user", "Cuentas de 18+ con verificación en dos pasos", "18+ accounts with 2-step verification"]],
    notices: (
      <div className="space-y-3">
        <InfoList tone="warn" title={T(EN, ["Tu cuenta de Roblox debe cumplir las dos cosas", "Your Roblox account must meet both"])} items={EN
          ? [<><b className="text-ink">Be 18 or older.</b> What counts is the date of birth set in your Roblox account.</>,
             <><b className="text-ink">Have 2-step verification turned on.</b> You turn it on in Settings → Security.</>]
          : [<><b className="text-ink">Tener 18 años o más.</b> Cuenta la fecha de nacimiento que figura en tu cuenta de Roblox.</>,
             <><b className="text-ink">Tener activada la verificación en dos pasos.</b> Se activa en Configuración → Seguridad.</>]} />
        <Help title={T(EN, ["¿Cómo reviso si mi cuenta cumple?", "How do I check my account?"])}
          steps={EN
            ? ["Open Roblox, in the app or at roblox.com, and go to Settings.", "Account Info shows your date of birth.", "Security shows 2-step verification. If it's off, turn it on with your email or an authenticator app."]
            : ["Abre Roblox, en la app o en roblox.com, y entra a Configuración.", "En Información de la cuenta está tu fecha de nacimiento.", "En Seguridad está la verificación en dos pasos. Si está apagada, actívala con tu correo o con una app de autenticación."]} />
        <InfoList title={T(EN, ["Ten en cuenta", "Keep in mind"])} items={EN
          ? ["Roblox limits how many Robux an account can receive: a new or restricted account may not accept large amounts.",
             "Robux sent to another account can't be recovered: check your username before paying."]
          : ["Roblox limita cuántos Robux puede recibir una cuenta: si es nueva o tiene restricciones, puede no aceptar cantidades grandes.",
             "Los Robux enviados a otra cuenta no se pueden recuperar: revisa tu usuario antes de pagar."]} />
        {account && <p className="text-sm text-muted">
          {T(EN, ["¿Tu cuenta no cumple?", "Doesn't your account meet this?"])}{" "}
          <Link href="/games/roblox/cuenta" className="font-bold text-primary underline">
            {T(EN, ["Compra por Vía Cuenta", "Buy via your account"])}
          </Link>{T(EN, [": entramos a tu cuenta para cargarlos.", ": we sign in to your account to load them."])}
        </p>}
      </div>
    ),
    confirm: {
      label: ["Mi cuenta de Roblox es de 18 años o más y tiene activada la verificación en dos pasos.", "My Roblox account is 18+ and has 2-step verification turned on."],
      error: ["Confirma que tu cuenta cumple los requisitos (paso 2).", "Confirm your account meets the requirements (step 2)."],
    },
    field: {
      key: "gameName", check: "roblox", label: ["Tu usuario de Roblox", "Your Roblox username"], placeholder: ["Ej: Juan_123", "e.g. John_123"],
      hint: ["Tu usuario (el que lleva @), no tu nombre para mostrar.", "Your username (the one with @), not your display name."],
      error: ["Escribe tu usuario de Roblox", "Enter your Roblox username"],
      valid: (v) => /^(?=@?.{3,20}$)@?[a-z0-9]+(_[a-z0-9]+)?$/i.test(v.trim()),
      wrong: ["Ese no es un usuario de Roblox: va sin espacios ni acentos. No uses tu nombre para mostrar.", "That isn't a Roblox username: it has no spaces or accents. Don't use your display name."],
      help: <Help title={T(EN, ["¿Cuál es mi usuario?", "Which one is my username?"])}
        steps={EN ? ["Open your profile on Roblox.", "Your display name is the big one at the top.", "Your username is right below it and starts with @. Type it here without the @."]
                  : ["Abre tu perfil en Roblox.", "Arriba, en grande, está tu nombre para mostrar.", "Justo debajo está tu usuario, que empieza con @. Escríbelo aquí sin la @."]} />,
    },
    rows: [
      row(EN, DELIVERY, item?.delivery ?? MINUTES),
      row(EN, ["Requisitos", "Requirements"], ["Cuenta de 18+ con verificación en dos pasos", "18+ account with 2-step verification"]),
    ],
    how: directHow(EN, viaChat, { what: ["la cantidad", "the amount"], ask: [", confirma los requisitos y escribe tu usuario de Roblox", ", confirm the requirements and enter your Roblox username"],
      work: ["Revisamos la captura y enviamos los Robux a tu usuario. No necesitas darnos tu contraseña.", "We check the screenshot and send the Robux to your username. You don't need to give us your password."],
      done: ["Recibes tus Robux", "Get your Robux"],
      doneText: ["Normalmente llegan en pocos minutos después de confirmar tu pago; a veces tardan hasta 30.", "They usually arrive a few minutes after we confirm your payment; sometimes it takes up to 30."],
      faqs: [
        { q: ["¿Y si escribo mal mi usuario?", "What if I mistype my username?"],
          a: ["Revísalo bien antes de pagar. Si podemos comprobarlo, te mostramos la cuenta para que confirmes que es la tuya. Los Robux enviados a otra cuenta no se pueden recuperar.",
              "Check it carefully before paying. If we can look it up, we show you the account so you can confirm it's yours. Robux sent to another account can't be recovered."] },
        { q: ["¿Qué pasa si Roblox no acepta los Robux en mi cuenta?", "What if Roblox doesn't accept the Robux on my account?"],
          a: account
            ? ["Te avisamos por tu pedido y lo resolvemos contigo: por ejemplo, podemos cargarlos entrando a tu cuenta, en las cantidades que hay en Vía Cuenta.",
               "We let you know in your order and sort it out with you: for example, we can load them by signing in to your account, in the amounts available in Via Account."]
            : ["Te avisamos por tu pedido y lo resolvemos contigo.", "We let you know in your order and sort it out with you."] },
        { q: ["Ya se enviaron y no los veo, ¿qué hago?", "They were sent but I can't see them. What do I do?"],
          a: ["Revisa tus notificaciones y transacciones en Roblox: si te pide aceptar el envío, acéptalo. Si siguen sin aparecer, escríbenos en tu pedido.",
              "Check your notifications and transactions on Roblox: if it asks you to accept the transfer, accept it. If they still don't show up, message us in your order."] },
        ...(account || group ? [{ q: ["¿Qué hago si mi cuenta es de menor de edad o no tiene verificación en dos pasos?", "What if my account is under 18 or doesn't have 2-step verification?"] as const,
          a: [`Usa la pestaña ${[account && "Vía Cuenta (entramos a tu cuenta para cargarlos)", group && "Vía Grupo (debes llevar 14 días en el grupo)"].filter(Boolean).join(" o ")}.`,
              `Use the ${[account && "Via Account tab (we sign in to your account to load them)", group && "Via Group tab (you must have been in the group for 14 days)"].filter(Boolean).join(" or the ")}.`] as const }] : []),
      ] }),
  };
}

/** Robux por Gamepass (dic 2026): crea el pase con el precio exacto, pega el enlace y se le compra. */
function robloxPassPlan(EN: boolean, viaChat: boolean, item: BuyItem | null): Plan {
  const n = item?.pass && robuxNumber(item.pass, EN);
  const price: L2 = n ? [`exactamente ${n} Robux`, `exactly ${n} Robux`] : ["el precio que verás al elegir la cantidad", "the price you'll see once you choose the amount"];
  return {
    chips: [], access: null, step2: ["Tu Gamepass", "Your Gamepass"],
    facts: [["fast", "Robux en unos 5 días", "Robux in about 5 days"], ["pay", "Pago seguro", "Secure payment"]],
    notices: (
      <div className="space-y-3">
        <InfoList tone="warn" title={n ? T(EN, [`Tu Gamepass debe costar ${n} Robux`, `Your Gamepass must cost ${n} Robux`]) : T(EN, ["Antes de comprar", "Before you buy"])} items={EN
          ? ["Roblox keeps 30% of every sale: that's why the Gamepass costs more than the Robux you get.",
             "It must be on sale and your experience must be public.",
             "Roblox holds the Robux as pending and credits them in about 5 days."]
          : ["Roblox se queda con el 30 % de cada venta: por eso el Gamepass cuesta más que los Robux que recibes.",
             "Debe estar a la venta y tu juego debe ser público.",
             "Roblox deja los Robux como pendientes y te los acredita en unos 5 días."]} />
        <Help title={T(EN, ["¿Cómo creo un Gamepass?", "How do I create a Gamepass?"])}
          steps={EN
            ? ["Go to roblox.com, tap Create and open the Creator Hub. You need a published experience.", "Under Creations, choose that experience.", "Go to Monetization → Passes and create a pass. Any image and name will do.",
               `Put it on sale for ${price[1]}.`, "Copy the pass link and paste it here."]
            : ["Entra a roblox.com, toca Crear y abre el Creator Hub. Necesitas tener un juego publicado.", "En Creations, elige ese juego.", "Ve a Monetization → Passes y crea un pase. La imagen y el nombre dan igual.",
               `Ponlo a la venta por ${price[0]}.`, "Copia el enlace del pase y pégalo aquí."]} />
      </div>
    ),
    field: {
      key: "link", check: "pass", label: ["Enlace de tu Gamepass", "Your Gamepass link"], placeholder: ["https://www.roblox.com/game-pass/…", "https://www.roblox.com/game-pass/…"],
      hint: ["Sin contraseña: solo el enlace del pase.", "No password: just the pass link."],
      error: ["Pega el enlace de tu Gamepass", "Paste your Gamepass link"], valid: (v) => /\d{5}/.test(v),
      wrong: ["Ese no es el enlace de un Gamepass: roblox.com/game-pass/…", "That isn't a Gamepass link: roblox.com/game-pass/…"],
    },
    rows: [
      ...(n ? [row(EN, ["Precio de tu Gamepass", "Your Gamepass price"], `${n} Robux`)] : []),
      row(EN, DELIVERY, item?.delivery ?? ["Robux en unos 5 días", "Robux in about 5 days"]),
    ],
    how: directHow(EN, viaChat, { what: ["cuántos Robux recibes", "how many Robux you get"], ask: [", pega el enlace de tu Gamepass", ", paste your Gamepass link"],
      work: ["Revisamos la captura y compramos tu Gamepass. No necesitas darnos tu contraseña.", "We check the screenshot and buy your Gamepass. You don't need to give us your password."],
      done: ["Roblox te acredita los Robux", "Roblox credits your Robux"],
      doneText: ["Tras la compra los ves como pendientes; Roblox te los acredita en unos 5 días.", "After the purchase they show as pending; Roblox credits them in about 5 days."] }),
  };
}

// ── Juegos ────────────────────────────────────────────────────────────────────
export const GAME_DEFS = {
  genshin: {
    slug: "genshin-impact", name: "Genshin Impact", flow: "genshin",
    facts: [["fast", "En minutos", "In minutes"], ["region", "Todos los servidores", "All servers"]],
    groups: [
      { id: "cristales", tab: ["Cristales de Génesis", "Genesis Crystals"], icon: Gem, items: CRISTALES.map(base),
        section: ["Cristales de Génesis", "Genesis Crystals"],
        title: ["Recarga de Cristales de Génesis de Genshin Impact", "Genshin Impact Genesis Crystals top-up"],
        step1: ["Elige la cantidad", "Choose the amount"], choose: ["Elige una cantidad", "Choose an amount"] },
      { id: "crononucleos", tab: ["Crononúcleos", "Chronal Nexus"], icon: Sparkles, items: CRONONUCLEOS.map(base),
        section: ["Crononúcleos", "Chronal Nexus"],
        title: ["Recarga de Crononúcleos de Genshin Impact", "Genshin Impact Chronal Nexus top-up"],
        step1: ["Elige la cantidad", "Choose the amount"], choose: ["Elige una cantidad", "Choose an amount"] },
      { id: "bendicion", tab: ["Bendición Welkin", "Welkin Blessing"], icon: Moon, items: BENDICION.map(base),
        section: ["Bendición Welkin", "Welkin Blessing"],
        title: ["Bendición de la Luna Welkin de Genshin Impact", "Genshin Impact Blessing of the Welkin Moon"],
        step1: ["Elige la bendición", "Choose the blessing"], choose: ["Elige la bendición", "Choose the blessing"] },
    ],
    plan: (c) => (c.group === "crononucleos" ? nexusPlan(c, "crononucleos") : genshinPlan(c, "cristales")),
  },
  hsr: {
    slug: "honkai-star-rail", name: "Honkai: Star Rail", flow: "hsr",
    facts: [["fast", "En minutos", "In minutes"], ["region", "Todos los servidores", "All servers"]],
    groups: [
      { id: "esquirla", tab: ["Esquirla Onírica", "Oneiric Shard"], icon: Gem, items: ESQUIRLAS.map(base),
        section: ["Esquirlas Oníricas", "Oneiric Shards"],
        title: ["Recarga de Esquirlas Oníricas de Honkai: Star Rail", "Honkai: Star Rail Oneiric Shards top-up"],
        step1: ["Elige la cantidad", "Choose the amount"], choose: ["Elige una cantidad", "Choose an amount"] },
      { id: "pases", tab: ["Pase del Expreso", "Express Supply Pass"], icon: TrainFront, items: HSR_PASES.map(base),
        section: ["Pase del Expreso", "Express Supply Pass"],
        title: ["Pase de Suministros del Expreso de Honkai: Star Rail", "Honkai: Star Rail Express Supply Pass"],
        step1: ["Elige el pase", "Choose the pass"], choose: ["Elige el pase", "Choose the pass"] },
    ],
    plan: (c) => hsrPlan(c, "esquirla"),
  },
  zzz: {
    slug: "zenless-zone-zero", name: "Zenless Zone Zero", flow: "zzz",
    facts: [["fast", "En minutos", "In minutes"], ["region", "Servidor América", "America server"]],
    groups: [
      { id: "fotogramas", tab: ["Fotogramas", "Monochrome"], icon: Clapperboard, items: FOTOGRAMAS.map(base),
        section: ["Fotogramas", "Monochrome"],
        title: ["Recarga de Fotogramas de Zenless Zone Zero", "Zenless Zone Zero Monochrome top-up"],
        step1: ["Elige la cantidad", "Choose the amount"], choose: ["Elige una cantidad", "Choose an amount"] },
      { id: "pases", tab: ["Inter-Knot Membership", "Inter-Knot Membership"], icon: Ticket, items: ZZZ_PASES.map(base),
        section: ["Inter-Knot Membership", "Inter-Knot Membership"],
        title: ["Inter-Knot Membership de Zenless Zone Zero", "Zenless Zone Zero Inter-Knot Membership"],
        step1: ["Elige la membresía", "Choose the membership"], choose: ["Elige la membresía", "Choose the membership"] },
    ],
    plan: (c) => zzzPlan(c, "fotogramas"),
  },
  wuwa: {
    slug: "wuthering-waves", name: "Wuthering Waves", flow: "wuwa",
    facts: [["fast", "En minutos", "In minutes"], ["region", "Todos los servidores", "All servers"]],
    defaults: { method: "cuenta" },
    groups: [
      { id: "lunita", tab: ["Lunita", "Lunite"], icon: Moon, items: LUNITA.map(wwItem),
        section: ["Lunita", "Lunite"],
        title: ["Recarga de Lunita de Wuthering Waves", "Wuthering Waves Lunite top-up"],
        step1: ["Elige la cantidad", "Choose the amount"], choose: ["Elige una cantidad", "Choose an amount"] },
      { id: "pases", tab: ["Suscripción Mensual", "Monthly Pass"], icon: CalendarDays, items: WW_PASES.map(wwItem),
        section: ["Suscripción Mensual", "Monthly Subscription"],
        title: ["Suscripción Mensual de Wuthering Waves", "Wuthering Waves Monthly Subscription"],
        step1: ["Elige la suscripción", "Choose the subscription"], choose: ["Elige la suscripción", "Choose the subscription"] },
    ],
    price: (p, sel) => (sel.method === "uid" ? p.alt : undefined),
    cart: (p, sel, EN) => ({
      slug: `${p.slug}-${sel.method === "uid" ? "uid" : "cuenta"}`,
      name: `${EN ? p.nameEN || p.name : p.name} (${sel.method === "uid" ? (EN ? "Via UID" : "Vía UID") : (EN ? "Via Account" : "Vía Cuenta")})`,
    }),
    plan: ({ group, sel, EN, viaChat }) => {
      const uid = sel.method === "uid";
      const coins = group === "lunita";
      const what: L2 = coins ? ["la cantidad", "the amount"] : ["la suscripción", "the subscription"];
      const done: L2 = coins ? ["Recibes tu Lunita", "Get your Lunite"] : ["Recibes tu suscripción", "Get your subscription"];
      const method = WW_METHOD.options.find((o) => o.id === sel.method);
      const faqs = [
        { q: ["¿Por cuenta o por UID?", "Account or UID?"] as L2,
          a: [`Por cuenta entramos a tu cuenta (el acceso nos lo envías después de pagar) y ${coins ? "casi todas las cantidades cuestan menos" : "cuesta un poco menos"}. Por UID no necesitamos tu contraseña: solo tu UID y servidor.`,
              `With account access we sign in to your account (you send us the access after paying) and ${coins ? "most amounts cost less" : "it costs a bit less"}. With your UID we don't need your password: just your UID and server.`] as L2 },
        ...(coins ? [FIRST_DOUBLE(["Lunitas", "Lunite"], EXTRA_AFTER)] : []),
      ];
      return {
        chips: uid ? [WW_METHOD, WW_SERVER] : [WW_METHOD, WW_LOGIN],
        access: uid ? null : "Wuthering Waves",
        notices: uid ? (
          <NoticeBox tone="ok" icon={<ShieldCheck size={19} />} title={T(EN, ["Sin contraseña", "No password"])}>
            {T(EN, ["Solo necesitamos tu servidor y tu UID (lo escribes aquí abajo).", "We only need your server and your UID (enter it below)."])}
          </NoticeBox>
        ) : undefined,
        field: uid ? {
          key: "uid", label: ["Tu UID de Wuthering Waves", "Your Wuthering Waves UID"], placeholder: ["Ej: 200123456", "e.g. 200123456"],
          hint: ["Lo ves en tu perfil (ícono de tu avatar).", "You'll find it in your profile (avatar icon)."],
          error: ["Escribe tu UID", "Enter your UID"], ...DIGITS("UID"),
          help: <Help title={T(EN, ["¿Dónde encuentro mi UID?", "Where do I find my UID?"])}
            steps={EN ? ["Open Wuthering Waves on your device.", "Tap your profile icon on the main screen.", "Your UID appears below your Resonator name."]
                      : ["Abre Wuthering Waves en tu dispositivo.", "Toca el ícono de tu perfil en la pantalla principal.", "Tu UID aparece debajo de tu nombre de Resonador."]} />,
        } : nameField(["Tu nombre en el juego", "Your in-game name"], ["Tu nombre en Wuthering Waves", "Your name in Wuthering Waves"]),
        rows: [
          ...(method ? [row(EN, ["Método", "Method"], method.label as L2)] : []),
          ...(uid ? serverRow(EN, WW_SERVER, sel) : []),
          row(EN, DELIVERY, MINUTES),
        ],
        how: uid
          ? directHow(EN, viaChat, { what, ask: [", tu servidor y tu UID", ", your server and your UID"],
              work: ["Revisamos la captura y cargamos tu recarga con tu UID. No necesitas darnos tu contraseña.", "We check the screenshot and top up with your UID. You don't need to give us your password."],
              done, doneText: ["Llega a tu cuenta en pocos minutos.", "It arrives in your account within minutes."], faqs })
          : accessHow(EN, viaChat, { what, ask: [", dinos con qué inicias sesión y tu nombre en el juego", ", tell us how you sign in and your in-game name"], done,
              account: ["Con qué inicias sesión (Kuro, correo, Facebook o Google) y tu nombre en el juego. El acceso nos lo envías después de pagar.",
                        "How you sign in (Kuro, email, Facebook or Google) and your in-game name. You send us the access after paying."], faqs }),
      };
    },
  },
  hok: {
    slug: "honor-of-kings", name: "Honor of Kings", flow: "hok", idName: ["ID", "Player ID"],
    facts: [["fast", "En minutos", "In minutes"], ["region", "Región Global", "Global region"]],
    groups: [
      { id: "tokens", tab: ["Tokens", "Tokens"], icon: Coins,
        items: TOKENS.map((p) => ({ ...base(p), gets: p.bonus ? bonusText(p.tokens, p.bonus) : undefined })),
        section: ["Tokens", "Tokens"],
        title: ["Recarga de Tokens de Honor of Kings", "Honor of Kings Tokens top-up"],
        step1: ["Elige la cantidad", "Choose the amount"], choose: ["Elige una cantidad", "Choose an amount"] },
    ],
    plan: ({ EN, viaChat }) => ({
      chips: [],
      access: null,
      field: {
        key: "uid", label: ["Tu ID de jugador", "Your Player ID"], placeholder: ["Ej: 123456789", "e.g. 123456789"],
        hint: ["Sin contraseña: solo necesitamos tu ID.", "No password: we only need your ID."],
        error: ["Escribe tu ID de jugador", "Enter your Player ID"], ...DIGITS("ID"),
        help: <Help title={T(EN, ["¿Dónde encuentro mi ID?", "Where do I find my ID?"])}
          steps={EN ? ["Open Honor of Kings and go to your profile.", "Tap your avatar or username.", "Your Player ID is the number shown below your name."]
                    : ["Abre Honor of Kings y ve a tu perfil.", "Toca tu avatar o tu nombre de usuario.", "Tu ID de jugador es el número que aparece debajo de tu nombre."]}
          img={{ src: "/honor-of-kings/mi-player-id.png", w: 1080, h: 871, alt: T(EN, ["Dónde encontrar tu ID de jugador", "Where to find your Player ID"]) }} />,
      },
      rows: [row(EN, REGION, "Global"), row(EN, DELIVERY, MINUTES)],
      how: directHow(EN, viaChat, { what: ["la cantidad", "the amount"], ask: [" y escribe tu ID de jugador", " and enter your Player ID"],
        work: ["Revisamos la captura y cargamos tus Tokens con tu ID de jugador.", "We check the screenshot and load your Tokens with your Player ID."],
        done: ["Recibes tus Tokens", "Get your Tokens"], doneText: ["Llegan a tu cuenta en pocos minutos.", "They arrive in your account within minutes."] }),
    }),
  },
  freefire: {
    slug: "free-fire", name: "Free Fire", flow: "freefire", idName: ["ID", "Player ID"],
    imgFit: "cover",
    facts: [["fast", "En minutos", "In minutes"], ["region", "Región Latinoamérica", "Latin America region"]],
    groups: [
      { id: "diamantes", tab: ["Diamantes", "Diamonds"], icon: Gem, items: DIAMANTES_FF.map(withBonus),
        section: ["Diamantes", "Diamonds"],
        title: ["Recarga de Diamantes de Free Fire", "Free Fire Diamonds top-up"],
        step1: ["Elige la cantidad", "Choose the amount"], choose: ["Elige una cantidad", "Choose an amount"] },
      { id: "pases", tab: ["Pases y tarjetas", "Passes & memberships"], icon: Ticket,
        items: PASES_FF.map((p) => ({ ...base(p), gets: FF_GETS[p.slug] })),
        section: ["Pases y tarjetas", "Passes & memberships"],
        title: ["Pase Booyah y tarjetas de Free Fire", "Free Fire Booyah Pass and memberships"],
        step1: ["Elige tu pase o tarjeta", "Choose your pass or membership"], choose: ["Elige un pase o tarjeta", "Choose a pass or membership"] },
    ],
    plan: ({ group, item, EN, viaChat }) => ({
      chips: [],
      access: null,
      ...(group === "pases" ? { notices: <FreeFireNotice slug={item?.slug} EN={EN} /> } : {}),
      field: idField({
        label: ["Tu ID de jugador", "Your Player ID"], ph: "123456789",
        help: <Help title={T(EN, WHERE_ID)}
          steps={EN ? ["Open Free Fire and tap your avatar (top left corner).", "Your ID is the UID number on your profile card.", "Tap the copy icon and paste it here."]
                    : ["Abre Free Fire y toca tu avatar (esquina superior izquierda).", "Tu ID es el número UID de tu tarjeta de perfil.", "Toca el ícono de copiar y pégalo aquí."]}
          img={{ src: "/free-fire/mi-id.webp", w: 1080, h: 627, alt: T(EN, ["Tu ID en el perfil de Free Fire", "Your ID on your Free Fire profile"]) }} />,
      }),
      rows: [row(EN, REGION, ["Latinoamérica", "Latin America"]), row(EN, DELIVERY, MINUTES)],
      how: group === "pases" ? directHow(EN, viaChat, { what: ["el pase o la tarjeta", "the pass or membership"], ask: [" y escribe tu ID de jugador", " and enter your Player ID"],
        work: ["Revisamos la captura y hacemos la recarga con tu ID de jugador.", "We check the screenshot and top up with your Player ID."],
        done: ["Lo recibes en tu cuenta", "Get it on your account"],
        doneText: ["Se activa en pocos minutos. Si no lo ves, revisa el correo del juego. Con una tarjeta, entra cada día a recoger tus Diamantes.",
                   "It's activated within minutes. If you don't see it, check the in-game mail. With a membership, log in every day to collect your Diamonds."],
        faqs: [
          FF_REGION,
          { q: ["¿Cuántos Diamantes dan las tarjetas?", "How many Diamonds do the memberships give?"],
            a: ["La Semanal, 340 en total: 60 al activarse y 40 cada día, por 7 días. La Mensual, 1.800: 300 al activarse y 50 cada día, por 30 días. Los de cada día no llegan solos: hay que entrar al juego y recogerlos.",
                "Weekly, 340 in total: 60 on activation and 40 a day for 7 days. Monthly, 1,800: 300 on activation and 50 a day for 30 days. The daily ones aren't automatic: you have to log in and collect them."] },
          { q: ["¿Y si un día no entro al juego?", "What if I miss a day?"],
            a: ["Según Garena, puedes recuperar los Diamantes de ese día durante los 7 días siguientes, pagando con Oro del juego.",
                "According to Garena, you can recover that day's Diamonds within the next 7 days by paying with in-game Gold."] },
          { q: ["¿Las tarjetas cuentan para la recarga acumulada?", "Do memberships count towards accumulated top-up events?"],
            a: ["No. Garena no cuenta las tarjetas en esos eventos.", "No. Garena doesn't count memberships in those events."] },
        ] })
      : directHow(EN, viaChat, { what: ["la cantidad", "the amount"], ask: [" y escribe tu ID de jugador", " and enter your Player ID"],
        work: ["Revisamos la captura y cargamos tus Diamantes con tu ID de jugador.", "We check the screenshot and load your Diamonds with your Player ID."],
        done: ["Recibes tus Diamantes", "Get your Diamonds"], doneText: ["Llegan a tu cuenta en pocos minutos.", "They arrive in your account within minutes."],
        faqs: [
          FF_REGION,
          BONUS(["Diamantes", "Diamonds"], [310, 31]),
        ] }),
    }),
  },
  bloodstrike: {
    slug: "blood-strike", name: "Blood Strike", flow: "bloodstrike", idName: ["ID", "Player ID"],
    imgFit: "cover",
    facts: [["fast", "En minutos", "In minutes"], ["region", "Región Global", "Global region"]],
    groups: [
      { id: "oro", tab: ["Oro", "Gold"], icon: Coins, items: ORO.map(withBonus),
        section: ["Oro", "Gold"],
        title: ["Recarga de Oro de Blood Strike", "Blood Strike Gold top-up"],
        step1: ["Elige la cantidad", "Choose the amount"], choose: ["Elige una cantidad", "Choose an amount"] },
    ],
    plan: ({ EN, viaChat }) => ({
      chips: [],
      access: null,
      field: idField({
        label: ["Tu ID de jugador", "Your Player ID"], ph: "583000111222",
        help: <Help title={T(EN, WHERE_ID)}
          steps={EN ? ["Open Blood Strike and tap the gear (Settings), top right.", "Go to Account.", "Tap the copy icon next to Account ID and paste it here."]
                    : ["Abre Blood Strike y toca el engranaje (Configuración), arriba a la derecha.", "Entra a Cuenta.", "Toca el ícono de copiar junto a ID de cuenta y pégalo aquí."]}
          img={{ src: "/blood-strike/mi-id.webp", w: 1080, h: 1080, alt: T(EN, ["Configuración, Cuenta, ID de cuenta en Blood Strike", "Settings, Account, Account ID in Blood Strike"]) }} />,
      }),
      rows: [row(EN, REGION, "Global"), row(EN, DELIVERY, MINUTES)],
      how: directHow(EN, viaChat, { what: ["la cantidad", "the amount"], ask: [" y escribe tu ID de jugador", " and enter your Player ID"],
        work: ["Revisamos la captura y cargamos tu Oro con tu ID de jugador.", "We check the screenshot and load your Gold with your Player ID."],
        done: ["Recibes tu Oro", "Get your Gold"], doneText: ["Llega a tu cuenta en pocos minutos.", "It arrives in your account within minutes."],
        faqs: [BONUS(["Oro", "Gold"], [300, 20])] }),
    }),
  },
  mlbb: {
    slug: "mobile-legends", name: "Mobile Legends", flow: "mlbb", idName: ["ID", "User ID"],
    facts: [["fast", "En minutos", "In minutes"], ["region", "Región Global", "Global region"]],
    groups: [
      { id: "diamantes", tab: ["Diamantes", "Diamonds"], icon: Gem, items: DIAMANTES_ML.map(withBonus),
        section: ["Diamantes", "Diamonds"],
        title: ["Recarga de Diamantes de Mobile Legends", "Mobile Legends Diamonds top-up"],
        step1: ["Elige la cantidad", "Choose the amount"], choose: ["Elige una cantidad", "Choose an amount"] },
      { id: "pases", tab: ["Pase Semanal", "Weekly Pass"], icon: Ticket,
        items: PASES_ML.map((p) => ({ ...base(p), gets: ["80 al momento + 20 por día (7 días)", "80 now + 20 a day (7 days)"] as L2 })),
        section: ["Pase Semanal", "Weekly Pass"],
        title: ["Pase Semanal de Diamantes de Mobile Legends", "Mobile Legends Weekly Diamond Pass"],
        step1: ["Elige el pase", "Choose the pass"], choose: ["Elige el pase", "Choose the pass"] },
    ],
    plan: ({ group, EN, viaChat }) => {
      const pass = group === "pases";
      return {
        chips: [],
        access: null,
        notices: pass ? (
          <NoticeBox tone="warn" icon={<CalendarDays size={19} />} title={T(EN, ["Antes de comprar el pase", "Before buying the pass"])}>
            {T(EN, ["Tu cuenta debe ser de nivel 5 o más. Si ya tienes un Pase Semanal activo, espera a que termine para comprar otro.",
                    "Your account must be level 5 or higher. If you already have an active Weekly Pass, wait until it ends to buy another one."])}
          </NoticeBox>
        ) : undefined,
        field: idField({
          label: ["Tu ID de usuario", "Your User ID"], ph: "123456789",
          hint: ["Pégalo como sale en el juego: 123456789 (2345).", "Paste it as shown in the game: 123456789 (2345)."],
          help: <Help title={T(EN, ["¿Dónde encuentro mi ID y mi Zone ID?", "Where do I find my User ID and Zone ID?"])}
            steps={EN ? ["Open Mobile Legends and tap your avatar (top left corner).", "In your profile you'll see something like 123456789 (2345).", "The first number is your User ID; the one in parentheses is your Zone ID."]
                      : ["Abre Mobile Legends y toca tu avatar (esquina superior izquierda).", "En tu perfil verás algo como 123456789 (2345).", "El primer número es tu ID; el que está entre paréntesis es tu Zone ID."]}
            img={{ src: "/mobile-legends/mi-id.webp", w: 440, h: 130, alt: T(EN, ["Tu ID y tu Zone ID en el perfil de Mobile Legends", "Your User ID and Zone ID on your Mobile Legends profile"]) }} />,
        }),
        zone: { label: ["Zone ID", "Zone ID"], placeholder: ["Ej: 2345", "e.g. 2345"],
          error: ["Escribe tu Zone ID: es el número entre paréntesis junto a tu ID.", "Enter your Zone ID: it's the number in parentheses next to your User ID."] },
        rows: [row(EN, REGION, "Global"), row(EN, DELIVERY, MINUTES)],
        how: directHow(EN, viaChat, { what: pass ? ["el pase", "the pass"] : ["la cantidad", "the amount"],
          ask: [", escribe tu ID y tu Zone ID", ", enter your User ID and Zone ID"],
          work: ["Revisamos la captura y hacemos la recarga con tu ID y tu Zone ID.", "We check the screenshot and top up with your User ID and Zone ID."],
          done: pass ? ["Recibes tu pase", "Get your pass"] : ["Recibes tus Diamantes", "Get your Diamonds"],
          doneText: pass ? ["Los primeros 80 Diamantes llegan en pocos minutos; después, entra al juego cada día para recibir 20 más.", "The first 80 Diamonds arrive within minutes; then log in every day to get 20 more."]
            : ["Llegan a tu cuenta en pocos minutos.", "They arrive in your account within minutes."],
          faqs: [pass ? { q: ["¿Cuántos Diamantes recibo en total?", "How many Diamonds do I get in total?"],
              a: ["220: 80 al activarse el pase y 20 cada día que entres al juego durante 7 días.", "220: 80 when the pass is activated and 20 each day you log in, for 7 days."] }
            : BONUS(["Diamantes", "Diamonds"], [234, 23])] }),
      };
    },
  },
  stumbleguys: {
    slug: "stumble-guys", name: "Stumble Guys", flow: "stumbleguys", idName: ["ID", "User ID"],
    imgFit: "cover",
    facts: [["fast", "En minutos", "In minutes"], ["region", "Región Global", "Global region"]],
    groups: [
      { id: "gemas", tab: ["Gemas", "Gems"], icon: Gem, items: GEMAS.map((p) => ({ ...base(p) })),
        section: ["Gemas", "Gems"],
        title: ["Recarga de Gemas de Stumble Guys", "Stumble Guys Gems top-up"],
        step1: ["Elige la cantidad", "Choose the amount"], choose: ["Elige una cantidad", "Choose an amount"] },
    ],
    plan: ({ EN, viaChat }) => ({
      chips: [],
      access: null,
      field: {
        ...idField({
          label: ["Tu ID de usuario", "Your User ID"], ph: "",
          help: <Help title={T(EN, WHERE_ID)}
            steps={EN ? ["Open Stumble Guys and tap the pencil next to your name (main screen).", "Your User ID is on the right.", "Tap the copy icon and paste it here."]
                      : ["Abre Stumble Guys y toca el lápiz junto a tu nombre (pantalla principal).", "Tu ID de usuario (User ID) aparece a la derecha.", "Toca el ícono de copiar y pégalo aquí."]} />,
        }),
        // El proveedor no puede comprobar este ID y no se confirmó si lleva letras: se aceptan, y se pide copiarlo.
        placeholder: ["Pega aquí tu ID", "Paste your ID here"], check: null, valid: (v) => /^[a-z0-9]{4,40}$/i.test(v.trim()),
        hint: ["Cópialo desde el juego y revísalo bien: este ID no se puede comprobar antes de pagar y una recarga a otra cuenta no se puede devolver.",
               "Copy it from the game and double-check it: this ID can't be verified before paying, and a top-up sent to another account can't be reversed."],
        wrong: ["Revisa tu ID: va sin espacios ni signos. No es tu nombre.", "Check your ID: it has no spaces or symbols. It isn't your name."],
      },
      rows: [row(EN, REGION, "Global"), row(EN, DELIVERY, MINUTES)],
      how: directHow(EN, viaChat, { what: ["la cantidad", "the amount"], ask: [" y escribe tu ID de usuario", " and enter your User ID"],
        work: ["Revisamos la captura y cargamos tus Gemas con tu ID de usuario.", "We check the screenshot and load your Gems with your User ID."],
        done: ["Recibes tus Gemas", "Get your Gems"], doneText: ["Llegan a tu cuenta en pocos minutos.", "They arrive in your account within minutes."] }),
    }),
  },
  tft: {
    slug: "team-fight-tactics", name: "Teamfight Tactics", flow: "tft",
    facts: [["fast", "En minutos", "In minutes"], ["region", "Cualquier región", "Any region"]],
    groups: [
      { id: "coins", tab: ["TFT Coins", "TFT Coins"], icon: Coins,
        items: TFT_COINS.map((p) => ({ ...base(p), gets: /^\+0\b/.test(p.bonus) ? undefined : [p.subtitle, p.subtitleEN] as L2 })),
        section: ["TFT Coins", "TFT Coins"],
        title: ["Recarga de TFT Coins de Teamfight Tactics", "Teamfight Tactics TFT Coins top-up"],
        step1: ["Elige la cantidad", "Choose the amount"], choose: ["Elige una cantidad", "Choose an amount"] },
    ],
    plan: ({ EN, viaChat }) => ({
      chips: [loginChip("Teamfight Tactics", [
        { id: "riot", label: "Riot", icon: true }, { id: "facebook", label: "Facebook", icon: true },
        { id: "xbox", label: "Xbox", icon: true }, { id: "playstation", label: "PlayStation", icon: true },
      ])],
      access: "Riot Games",
      rows: [row(EN, REGION, "Global"), row(EN, DELIVERY, MINUTES)],
      how: accessHow(EN, viaChat, { what: ["la cantidad", "the amount"], ask: [", dinos con qué inicias sesión", ", tell us how you sign in"],
        done: ["Recibes tus TFT Coins", "Get your TFT Coins"], doneText: THEY_ARRIVE,
        account: ["Solo con qué inicias sesión (Riot, Facebook, Xbox o PlayStation). El acceso nos lo envías después de pagar.",
                  "Just how you sign in (Riot, Facebook, Xbox or PlayStation). You send us the access after paying."] }),
    }),
  },
  lol: {
    slug: "league-of-legends", name: "League of Legends", flow: "lol",
    facts: [["fast", "En minutos", "In minutes"], ["region", "Solo LAN y LAS", "LAN and LAS only"]],
    groups: [
      { id: "rp", tab: ["RP", "RP"], icon: Coins, items: RP.map(withBonus),
        section: ["RP", "RP"],
        title: ["Recarga de RP de League of Legends", "League of Legends RP top-up"],
        step1: ["Elige la cantidad", "Choose the amount"], choose: ["Elige una cantidad", "Choose an amount"] },
    ],
    plan: ({ sel, EN, viaChat }) => ({
      chips: [LOL_SERVER, LOL_LOGIN],
      access: "Riot Games",
      rows: [row(EN, REGION, "LAN / LAS"), ...serverRow(EN, LOL_SERVER, sel), row(EN, DELIVERY, MINUTES)],
      how: accessHow(EN, viaChat, { what: ["la cantidad", "the amount"], ask: [", dinos tu servidor y con qué inicias sesión", ", tell us your server and how you sign in"],
        done: ["Recibes tus RP", "Get your RP"], doneText: IT_ARRIVES,
        account: ["Tu servidor (LAN o LAS) y con qué inicias sesión (Riot, Google, Facebook, Xbox o PlayStation). El acceso nos lo envías después de pagar.",
                  "Your server (LAN or LAS) and how you sign in (Riot, Google, Facebook, Xbox or PlayStation). You send us the access after paying."],
        faqs: [
          { q: ["¿Para qué servidores sirve?", "Which servers does it work for?"],
            a: ["Solo para cuentas de LAN (Latinoamérica Norte) y LAS (Latinoamérica Sur). Si tu cuenta es de otro servidor, escríbenos antes de comprar.",
                "Only for accounts on LAN (Latin America North) and LAS (Latin America South). If your account is on another server, message us before buying."] },
          BONUS(["RP", "RP"], [1275, 105]),
        ] }),
    }),
  },
  brawl: {
    slug: "brawl-stars", name: "Brawl Stars", flow: "brawl",
    facts: [["fast", "En minutos", "In minutes"], ["region", "Región Global", "Global region"]],
    groups: [
      { id: "gemas", tab: ["Gemas", "Gems"], icon: Gem, items: GEMAS_BRAWL.map((p) => ({ ...base(p) })),
        section: ["Gemas", "Gems"],
        title: ["Recarga de Gemas de Brawl Stars", "Brawl Stars Gems top-up"],
        step1: ["Elige la cantidad", "Choose the amount"], choose: ["Elige una cantidad", "Choose an amount"] },
      { id: "pases", tab: ["Pases", "Passes"], icon: Ticket, items: PASES_BRAWL.map((p) => ({ ...base(p) })),
        section: ["Pases", "Passes"],
        title: ["Brawl Pass y Pro Pass de Brawl Stars", "Brawl Stars Brawl Pass and Pro Pass"],
        step1: ["Elige el pase", "Choose the pass"], choose: ["Elige un pase", "Choose a pass"] },
    ],
    plan: ({ group, item, EN, viaChat }) => {
      const pass = group === "pases";
      const pro = !item || item.slug === "brawl-cup-pro-pass"; // solo ese pase pide trofeos
      return {
        chips: [],
        access: "Brawl Stars",
        step2: ["Acceso a tu cuenta", "Your account access"],
        notices: pass ? (
          <NoticeBox tone="warn" icon={<CalendarDays size={19} />} title={T(EN, ["El pase es para la temporada actual", "The pass is for the current season"])}>
            {T(EN, ["Mira en el juego cuántos días le quedan. Si ya tienes ese pase en esta temporada, no lo compres. El Brawl Pass Plus ya incluye todo lo del Brawl Pass: elige solo uno de los dos.",
                    "Check in the game how many days are left. If you already have that pass this season, don't buy it. Brawl Pass Plus already includes everything in Brawl Pass: choose only one of the two."])}
            {pro && T(EN, [" Para el Pro Pass, la tienda de Supercell pide 5.000 trofeos o más: si tienes menos, escríbenos antes de pagar.",
                           " For the Pro Pass, Supercell's store requires 5,000 trophies or more: if you have fewer, message us before paying."])}
          </NoticeBox>
        ) : undefined,
        rows: [row(EN, REGION, "Global"), row(EN, DELIVERY, MINUTES)],
        how: accessHow(EN, viaChat, { what: pass ? ["el pase", "the pass"] : ["la cantidad", "the amount"], ask: ["", ""],
          done: pass ? ["Recibes tu pase", "Get your pass"] : ["Recibes tus Gemas", "Get your Gems"], doneText: pass ? undefined : THEY_ARRIVE,
          code: supercellCode(viaChat),
          account: ["Solo el correo de tu Supercell ID y el código que te llegue cuando entremos. No necesitamos ninguna contraseña.",
                    "Only your Supercell ID email and the code you receive when we sign in. We don't need any password."],
          faqs: [
            { q: ["¿Y si mi cuenta no tiene Supercell ID?", "What if my account doesn't have a Supercell ID?"],
              a: ["Créalo gratis antes de comprar: en Brawl Stars, entra a Ajustes, toca Supercell ID y sigue los pasos con tu correo. Sin él no podemos acceder a tu cuenta.",
                  "Create it for free before buying: in Brawl Stars, open Settings, tap Supercell ID and follow the steps with your email. Without it we can't access your account."] },
          ] }),
      };
    },
  },
  rocketleague: {
    slug: "rocket-league", name: "Rocket League", flow: "rocketleague",
    imgFit: "cover-top",
    facts: [["fast", "En minutos", "In minutes"], ["region", "Precios de la región Turquía", "Turkey region prices"]],
    groups: [
      { id: "creditos", tab: ["Créditos", "Credits"], icon: Coins, items: CREDITOS.map((p) => ({ ...base(p), gets: undefined })),
        section: ["Créditos", "Credits"],
        title: ["Recarga de Créditos de Rocket League", "Rocket League Credits top-up"],
        step1: ["Elige la cantidad", "Choose the amount"], choose: ["Elige una cantidad", "Choose an amount"] },
    ],
    plan: ({ EN, viaChat }) => ({
      chips: [loginChip("Epic Games", EPIC_PLATFORMS.map((pl) => ({ ...pl, icon: true })))],
      access: "Epic Games",
      notices: (
          <NoticeBox tone="info" icon={<Globe2 size={19} />} title={T(EN, ["Precios de la región Turquía", "Turkey region prices"])}>
            {T(EN, ["Estos precios vienen de la tienda de la región Turquía (TRY). Nuestro equipo se encarga del cambio de región en tu cuenta: tú no tienes que hacer nada.",
                    "These prices come from the Turkey store region (TRY). Our team handles the region change on your account: you don’t need to do anything."])}
          </NoticeBox>
      ),
      rows: [row(EN, REGION, ["Turquía", "Turkey"]), row(EN, DELIVERY, MINUTES)],
      how: accessHow(EN, viaChat, { what: ["la cantidad", "the amount"], ask: [", dinos con qué inicias sesión en Epic Games", ", tell us how you sign in to Epic Games"],
        done: ["Recibes tus Créditos", "Get your Credits"], doneText: THEY_ARRIVE,
        account: ["Con qué inicias sesión en Epic Games. Nosotros nos encargamos del cambio de región. El acceso nos lo envías después de pagar.",
                  "How you sign in to Epic Games. We take care of the region change. You send us the access after paying."] }),
    }),
  },
  roblox: {
    slug: "roblox", name: "Roblox", flow: "roblox",
    facts: [["pay", "Pago seguro", "Secure payment"]],
    groups: [
      { id: "usuario", tab: ["Solo tu usuario", "Username only"], icon: AtSign,
        items: SOLO_USUARIO.map((p) => ({ ...base(p), delivery: ROBLOX_DELIVERY(p), featured: p.featured, short: [robuxNumber(p.robux, false), robuxNumber(p.robux, true)] })),
        all: { title: ["Ver todas las cantidades", "See all amounts"], hint: (a, b) => [`De ${a[0]} a ${b[0]} Robux: elige la que necesitas`, `From ${a[1]} to ${b[1]} Robux: choose the one you need`] },
        section: ["Robux con tu usuario", "Robux with your username"],
        title: ["Robux con solo tu usuario de Roblox", "Robux with just your Roblox username"],
        step1: ["Elige la cantidad", "Choose the amount"], choose: ["Elige una cantidad", "Choose an amount"] },
      { id: "cuenta", tab: ["Vía Cuenta", "Via Account"], icon: UserRound,
        items: VIA_CUENTA.map((p) => ({ ...base(p), delivery: ROBLOX_DELIVERY(p) })),
        section: ["Robux vía cuenta", "Robux via account"],
        title: ["Robux para tu cuenta de Roblox", "Robux for your Roblox account"],
        step1: ["Elige la cantidad", "Choose the amount"], choose: ["Elige una cantidad", "Choose an amount"] },
      { id: "plus", tab: ["Roblox Plus", "Roblox Plus"], icon: Crown,
        items: ROBLOX_PLUS.map((p) => ({ ...base(p), delivery: ROBLOX_DELIVERY(p),
          bullets: { es: plusTierBenefits(p.plusTier ?? 0, "es"), en: plusTierBenefits(p.plusTier ?? 0, "en") } })),
        section: ["Roblox Plus", "Roblox Plus"],
        title: ["Roblox Plus para tu cuenta", "Roblox Plus for your account"],
        step1: ["Elige el plan", "Choose the plan"], choose: ["Elige un plan", "Choose a plan"] },
      { id: "grupo", tab: ["Vía Grupo", "Via Group"], icon: UsersRound,
        items: VIA_GRUPO.map((p) => ({ ...base(p), delivery: ROBLOX_DELIVERY(p) })),
        section: ["Robux vía grupo", "Robux via group"],
        title: ["Robux vía grupo (sin contraseña)", "Robux via group (no password)"],
        step1: ["Elige la cantidad", "Choose the amount"], choose: ["Elige una cantidad", "Choose an amount"] },
      // Oculta (config/visibility.ts) mientras el proveedor la tenga en pausa.
      { id: "gamepass", tab: ["Vía Gamepass", "Via Gamepass"], icon: Ticket,
        items: VIA_GAMEPASS.map((p) => ({ ...base(p), delivery: ROBLOX_DELIVERY(p), pass: gamepassPrice(p.robux) })),
        section: ["Robux por Gamepass", "Robux via Gamepass"],
        title: ["Robux por Gamepass (sin contraseña)", "Robux via Gamepass (no password)"],
        step1: ["Elige cuántos Robux recibes", "Choose how many Robux you get"], choose: ["Elige una cantidad", "Choose an amount"] },
    ],
    plan: ({ group, item, EN, viaChat, tabs }) => {
      if (group === "usuario") return robloxUserPlan(EN, viaChat, item, tabs);
      if (group === "gamepass") return robloxPassPlan(EN, viaChat, item);
      const userField: Field = {
        key: "gameName", label: ["Tu usuario de Roblox", "Your Roblox username"], placeholder: ["TuUsuarioDeRoblox", "YourRobloxUsername"],
        hint: group === "grupo" ? ["Sin contraseña: solo tu nombre de usuario.", "No password: just your username."]
                                : ["Para comprobar que entramos a la cuenta correcta.", "So we can check it's the right account."],
        error: ["Escribe tu usuario de Roblox", "Enter your Roblox username"],
      };
      const deliveryRow = row(EN, DELIVERY, item?.delivery ?? (group === "grupo" ? GROUP_TIME : group === "plus" ? PLUS_TIME : ACCOUNT_TIME));
      if (group === "grupo") {
        return {
          chips: [], access: null, facts: [["fast", ...(item?.delivery ?? GROUP_TIME)], ["pay", "Pago seguro", "Secure payment"]],
          notices: <RobloxGroups EN={EN} />,
          field: userField,
          rows: [deliveryRow],
          how: directHow(EN, viaChat, { what: ["la cantidad", "the amount"], ask: [" y escribe tu usuario de Roblox", " and enter your Roblox username"],
            work: ["Revisamos la captura y te enviamos los Robux desde el grupo. No necesitas darnos tu contraseña.", "We check the screenshot and send the Robux from the group. You don't need to give us your password."],
            done: ["Recibes tus Robux", "Get your Robux"], doneText: ["Te llegan desde el grupo a tu cuenta.", "They arrive from the group to your account."],
            faqs: [{ q: ["¿Por qué 14 días en el grupo?", "Why 14 days in the group?"],
              a: ["Roblox solo permite enviar Robux de un grupo a quien lleva al menos 14 días dentro. Únete hoy y compra cuando se cumplan.",
                  "Roblox only lets a group send Robux to members who've been in it for at least 14 days. Join today and buy once they're up."] }] }),
        };
      }
      const plus = group === "plus";
      return {
        chips: [signInChip("roblox")], access: "Roblox", facts: [["fast", ...(item?.delivery ?? (plus ? PLUS_TIME : ACCOUNT_TIME))], ["pay", "Pago seguro", "Secure payment"]],
        notices: plus && item?.bullets ? (
          <InfoList title={T(EN, ["Qué incluye", "What's included"])} items={EN ? item.bullets.en : item.bullets.es} />
        ) : undefined,
        field: userField,
        rows: [deliveryRow],
        how: accessHow(EN, viaChat, { what: plus ? ["el plan", "the plan"] : ["la cantidad", "the amount"],
          ask: [", dinos con qué inicias sesión y tu usuario de Roblox", ", tell us how you sign in and your Roblox username"],
          done: plus ? ["Se activa tu Roblox Plus", "Your Roblox Plus is activated"] : ["Recibes tus Robux", "Get your Robux"],
          doneText: plus ? ["Lo activamos en tu cuenta.", "We activate it on your account."] : ["Llegan a tu cuenta.", "They arrive in your account."],
          account: ["Con qué inicias sesión (Roblox, Google o Apple) y tu usuario de Roblox. El acceso a tu cuenta nos lo envías después de pagar.", "How you sign in (Roblox, Google or Apple) and your Roblox username. You send us your account access after paying."] }),
      };
    },
  },
  discord: {
    slug: "discord", name: "Discord", flow: "discord",
    imgFit: "cover-top",
    facts: [["fast", "De 1 a 12 horas", "1 to 12 hours"]],
    groups: [
      { id: "nitro", tab: ["Nitro", "Nitro"], icon: Gem,
        items: NITRO.map((p) => ({ ...base(p), key: p.deliveryMethod === "key", backupCodes: !!p.needsBackupCodes,
          delivery: p.deliveryTime ? [p.deliveryTime, p.deliveryTimeEN || p.deliveryTime] as L2 : undefined })),
        section: ["Discord Nitro", "Discord Nitro"],
        title: ["Discord Nitro", "Discord Nitro"],
        step1: ["Elige tu Nitro", "Choose your Nitro"], choose: ["Elige un Nitro", "Choose a Nitro"] },
      { id: "mejoras", tab: ["Mejoras", "Boosts"], icon: Rocket,
        items: MEJORAS.map((p) => ({ ...base(p), delivery: p.deliveryTime ? [p.deliveryTime, p.deliveryTimeEN || p.deliveryTime] as L2 : undefined })),
        section: ["Mejoras de servidor", "Server Boosts"],
        title: ["Mejoras para tu servidor de Discord", "Boosts for your Discord server"],
        step1: ["Elige las mejoras", "Choose the boosts"], choose: ["Elige una opción", "Choose an option"] },
    ],
    plan: ({ group, item, EN, viaChat }) => {
      const deliveryRow = row(EN, DELIVERY, item?.delivery ?? ["1h - 12h", "1h - 12h"]);
      if (group === "mejoras") {
        return {
          chips: [], access: null, step2: ["Tu servidor", "Your server"],
          notices: (
            <InfoList title={T(EN, ["Antes de comprar", "Before you buy"])} items={EN
              ? ["We need your server's permanent invite link.", "No expiry, captcha, questions or entry limits.", "The anti-raid filter must be turned off."]
              : ["Necesitamos el enlace de invitación permanente de tu servidor.", "Sin caducidad, captcha, preguntas ni límites de entrada.", "El filtro anti-raid debe estar desactivado."]} />
          ),
          field: {
            key: "link", label: ["Enlace de invitación de tu servidor", "Your server invite link"],
            placeholder: ["https://discord.gg/tu-servidor", "https://discord.gg/your-server"],
            hint: ["Permanente: sin caducidad ni límite de usos.", "Permanent: no expiry or use limit."],
            error: ["Pega el enlace de invitación (discord.gg/…)", "Paste the invite link (discord.gg/…)"],
            valid: (v) => /discord(\.gg|(app)?\.com\/invite)\/\S+/i.test(v.trim()),
          },
          rows: [deliveryRow],
          how: directHow(EN, viaChat, { what: ["las mejoras", "the boosts"], ask: [" y pega el enlace de tu servidor", " and paste your server link"],
            work: ["Revisamos la captura y aplicamos las mejoras a tu servidor. No necesitas darnos tu contraseña.", "We check the screenshot and apply the boosts to your server. You don't need to give us your password."],
            done: ["Tu servidor mejorado", "Your server, boosted"], doneText: ["Las mejoras se aplican en 1 a 12 horas.", "The boosts are applied within 1 to 12 hours."] }),
        };
      }
      if (item?.key) {
        // Prueba de Nitro de 3 meses: le enviamos un link de activación (sin entrar a su cuenta).
        const where: L2 = viaChat ? ["por el chat de tu pedido", "in your order chat"] : ["por WhatsApp", "on WhatsApp"];
        return {
          chips: [], access: null, step2: ["Requisitos para activarlo", "Requirements to activate it"],
          notices: (
            <InfoList tone="warn" title={T(EN, ["Revisa esto antes de comprar", "Check this before you buy"])} items={EN
              ? ["Your Discord account must be at least 1 month old.", "Your account must never have had an active Nitro subscription.",
                 "You need an active payment method: Discord charges US$0.99 and refunds it right away.",
                 "When the 3 months end, Discord renews it at its regular price. If you don't want to continue, cancel before then in Discord Settings.",
                 "It can only be activated once per IP address or payment method.",
                 `We send you an activation link ${where[1]}. It's valid for 24 hours: activate it as soon as you get it. We don't need your account or your password.`]
              : ["Tu cuenta de Discord debe tener al menos 1 mes de creada.", "Tu cuenta nunca debe haber tenido una suscripción activa de Nitro.",
                 "Necesitas un método de pago activo: Discord te cobra 0.99 US$ y te los reembolsa de inmediato.",
                 "Al terminar los 3 meses, Discord lo renueva a su precio normal. Si no quieres seguir, cancela antes en Ajustes de Discord.",
                 "Solo se puede activar una vez por dirección IP o método de pago.",
                 `Te enviamos un link de activación ${where[0]}. Vale 24 horas: actívalo apenas lo recibas. No necesitamos tu cuenta ni tu contraseña.`]} />
          ),
          confirm: {
            label: ["Mi cuenta tiene al menos 1 mes de creada, nunca tuvo Nitro, tengo un método de pago activo y lo activaré apenas reciba el link (vale 24 horas).",
                    "My account is at least 1 month old, has never had Nitro, I have an active payment method and I'll activate it as soon as I get the link (valid for 24 hours)."],
            error: ["Confirma que tu cuenta cumple los requisitos (paso 2).", "Confirm your account meets the requirements (step 2)."],
          },
          rows: [row(EN, ["Recibes", "You get"], ["Link de activación", "Activation link"]), deliveryRow],
          how: directHow(EN, viaChat, { what: ["tu Nitro", "your Nitro"], ask: ["", ""],
            work: ["Revisamos la captura y te dejamos el link de activación en el chat de tu pedido.", "We check the screenshot and leave the activation link in your order chat."],
            done: ["Activas tu Nitro", "You activate your Nitro"],
            doneText: ["Abres el link (vale 24 horas), inicias sesión con tu cuenta de Discord y agregas un método de pago activo (Discord te cobra 0.99 US$ y te los reembolsa de inmediato). Disfrutas 3 meses de Nitro.",
                       "Open the link (valid for 24 hours), sign in with your Discord account and add an active payment method (Discord charges US$0.99 and refunds it right away). Enjoy 3 months of Nitro."],
            faqs: [
              { q: ["¿Por qué me piden un método de pago?", "Why do they ask for a payment method?"],
                a: ["Discord pide un método de pago activo para activar la prueba: te cobra 0.99 US$ y te los reembolsa de inmediato. Tus datos de pago los pones tú en Discord; nosotros no los vemos.",
                    "Discord requires an active payment method to activate the trial: it charges US$0.99 and refunds it right away. You enter your payment details on Discord; we never see them."] },
              { q: ["¿Cuánto tiempo tengo para activarlo?", "How long do I have to activate it?"],
                a: ["El link vale 24 horas: actívalo apenas te lo enviemos.", "The link is valid for 24 hours: activate it as soon as we send it."] },
            ] }),
        };
      }
      return {
        chips: [], access: "Discord",
        notices: item?.backupCodes ? (
          <InfoList title={T(EN, ["Ten a mano", "Have at hand"])} items={EN
            ? ["If your account has two-step verification, we'll ask you for a backup code."]
            : ["Si tu cuenta tiene verificación en dos pasos, te pediremos un código de respaldo."]} />
        ) : undefined,
        field: nameField(["Tu usuario de Discord", "Your Discord username"], ["Tu nombre de usuario", "Your username"]),
        rows: [deliveryRow],
        how: accessHow(EN, viaChat, { what: ["tu Nitro", "your Nitro"], ask: [" y escribe tu usuario de Discord", " and enter your Discord username"],
          done: ["Se activa tu Nitro", "Your Nitro is activated"], doneText: ["Lo activamos en tu cuenta en 1 a 12 horas.", "We activate it on your account within 1 to 12 hours."],
          account: ["Tu usuario de Discord. El acceso a tu cuenta nos lo envías después de pagar.", "Your Discord username. You send us your account access after paying."] }),
      };
    },
  },
  // No pide contraseña, pero sí abre una sesión en su cuenta (la aprueba él con un QR: lib/tiktok.ts). Se dice claro, con su
  // riesgo, antes de pagar. Solo en soles: por eso no usa directHow, que nombra PayPal y dice que no entramos a su cuenta.
  tiktok: {
    slug: "tiktok", name: "TikTok", flow: "tiktok",
    imgFit: "cover-top", // fotos cuadradas: así en el celular salen enteras
    facts: [["region", "Cuentas de Perú", "Accounts from Peru"], ["user", "Desde 18 años", "18 or older"]],
    groups: [
      { id: "monedas", tab: ["Monedas", "Coins"], icon: Coins, items: MONEDAS.map((p) => ({ ...base(p) })),
        section: ["Monedas", "Coins"],
        title: ["Recarga de Monedas de TikTok", "TikTok Coins top-up"],
        step1: ["Elige la cantidad", "Choose the amount"], choose: ["Elige una cantidad", "Choose an amount"] },
    ],
    plan: ({ EN }) => ({
      chips: [],
      access: null,
      notices: (
        <>
          <InfoList title={T(EN, ["Así las cargamos, sin tu contraseña", "How we load them, without your password"])} items={EN
            ? ["Once we confirm your payment and you're ready, your order page shows you how to approve: with a button on your phone or a QR on your computer.",
               "You approve from your TikTok app. That opens a session on your account: we load your Coins and close it. If TikTok sends you a code, you type it on that same page.",
               "You need your phone with TikTok signed in to your account, and a few minutes with us during our business hours."]
            : ["Cuando confirmemos tu pago y estés listo, en la página de tu pedido te sale cómo aprobar: con un botón en el celular o un QR en la computadora.",
               "Apruebas desde tu app de TikTok. Eso abre una sesión en tu cuenta: cargamos tus Monedas y la cerramos. Si TikTok te manda un código, lo escribes en esa misma página.",
               "Necesitas tu celular con TikTok abierto en tu cuenta y unos minutos con nosotros, en nuestro horario de atención."]} />
          <InfoList tone="warn" title={T(EN, ["Lee esto antes de comprar", "Read this before you buy"])} items={EN
            ? ["TikTok has no relationship with KidStore and its rules don't allow this kind of top-up: it could limit your Coins or your account.",
               "If that happens because of our top-up, we refund your money.",
               "Do you earn money with your LIVEs? We recommend topping up yourself, from TikTok, so you don't put your account at risk.",
               `${MAX_NOTE[1]} Payment in soles only.`]
            : ["TikTok no tiene relación con KidStore y sus reglas no permiten este tipo de recarga: podría limitar tus Monedas o tu cuenta.",
               "Si pasa por nuestra recarga, te devolvemos tu dinero.",
               "¿Ganas dinero con tus LIVE? Te recomendamos recargar tú mismo desde TikTok, para no arriesgar tu cuenta.",
               `${MAX_NOTE[0]} Se paga solo en soles.`]} />
        </>
      ),
      field: {
        key: "gameName", label: ["Tu usuario de TikTok", "Your TikTok username"], placeholder: ["Ej: @tu.usuario", "e.g. @your.username"],
        hint: ["Está en tu perfil, con @. Revísalo bien: es la cuenta que recibe las Monedas.", "It's on your profile, with @. Double-check it: it's the account that gets the Coins."],
        error: ["Escribe tu usuario de TikTok", "Enter your TikTok username"],
        wrong: ["Revisa tu usuario: solo lleva letras, números, puntos y guiones bajos. No es tu nombre.", "Check your username: it only has letters, numbers, periods and underscores. It isn't your name."],
        valid: (v) => tiktokUser(v) !== null,
      },
      // Al cambiar lo que se acepta aquí, cambiar TIKTOK_TERMS (lib/tiktok.ts, front y back).
      confirm: {
        label: ["Tengo 18 años o más y la cuenta es mía y de Perú. Entiendo que se abrirá una sesión en mi cuenta para cargar las Monedas y que TikTok podría limitarla.",
                "I'm 18 or older and the account is mine and from Peru. I understand a session will be opened on my account to load the Coins and that TikTok could limit it."],
        error: ["Marca la casilla para aceptar estas condiciones (paso 2).", "Check the box to accept these conditions (step 2)."],
      },
      rows: [row(EN, REGION, ["Perú", "Peru"]), row(EN, DELIVERY, ["La coordinamos contigo", "We arrange it with you"])],
      how: {
        steps: [
          { title: T(EN, ["Eliges y pagas", "Choose and pay"]),
            text: EN ? `Pick the amount, enter your username and pay in soles with Yape, Plin or bank transfer, then upload the screenshot.`
                     : `Elige la cantidad, escribe tu usuario y paga en soles con Yape, Plin o transferencia; luego subes la captura.` },
          { title: T(EN, ["Apruebas en TikTok", "You approve on TikTok"]),
            text: T(EN, ["Con tu pago confirmado, tocas «Estoy listo» en tu pedido y te sale un botón que abre tu TikTok para aprobar. En la computadora, un QR.",
                         "With your payment confirmed, tap “I'm ready” on your order and you get a button that opens your TikTok to approve. On a computer, a QR."]) },
          { title: T(EN, ["Recibes tus Monedas", "Get your Coins"]),
            text: T(EN, ["Las cargamos, cerramos la sesión y te avisamos para que las revises en tu app.", "We load them, close the session and let you know so you can check them in your app."]) },
        ],
        faqs: [],
      },
    }),
  },
} satisfies Record<string, GameDef>;

export type BuyGameId = keyof typeof GAME_DEFS;

// ── Avisos con contenido propio ──────────────────────────────────────────────
function RobloxGroups({ EN }: { EN: boolean }) {
  return (
    <div className="space-y-3">
      <InfoList tone="warn" title={T(EN, ["Requisito obligatorio: léelo antes de comprar", "Mandatory requirement: read before buying"])} items={EN
        ? ["You must have been in the group for at least 14 days.", "Otherwise Roblox won't let us send you the Robux."]
        : ["Debes llevar mínimo 14 días dentro del grupo.", "Si no, Roblox no nos deja enviarte los Robux."]} />
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
        {Object.values(GRUPOS).map((g, i) => (
          <a key={g.name} href={g.url} target="_blank" rel="noopener noreferrer"
            className="flex min-h-11 items-center justify-between gap-2 rounded-xl bg-card px-3.5 py-2.5 text-sm font-semibold text-ink ring-1 ring-line-strong transition-colors hover:bg-card-hover hover:ring-primary">
            <span className="min-w-0">{T(EN, ["Grupo", "Group"])} {i + 1} · {g.name}</span>
            <span className="flex flex-shrink-0 items-center gap-0.5 text-[13px] text-primary">{T(EN, ["Unirse", "Join"])} <ArrowUpRight size={14} aria-hidden /></span>
          </a>
        ))}
      </div>
    </div>
  );
}

