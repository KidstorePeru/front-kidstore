// Atajos (respuestas rápidas) del chat del panel (dic 2026).
// Se arman según el pedido: el paso en que va (pago, entrega, entregado, reembolso), el juego y cómo
// se entrega (entrando a su cuenta, como regalo, por UID, desde el grupo de Roblox, con código o en su
// servidor de Discord). Los textos ya llevan el nombre del cliente, el total y sus datos.
// Lo que dicen de cada juego es lo mismo que los mensajes automáticos del servidor
// (back: lib/chatAuto.js): si cambias cómo se entrega un juego, cambia ambos.
// *negrita* y _cursiva_, como en WhatsApp (lib/chatFormat.ts): solo lo que hay que ver de un vistazo.
import { CLUB_CODE_PRODUCT, GAMES, type GameKey, askedKind, codeLogin, deliveryKind, directMode, directModes, gameOf, idNameOf, isUkraineItem, needsAccess, netInviteKind, type NetInviteKind, usesZone } from "@/lib/paymentProof";
import { BOT_COUNT, FIRST_BOT, LAST_BOT } from "@/data/fortniteBots";
import { VIA_CUENTA, robuxNumber } from "@/data/roblox";
import { undone } from "@/lib/autoOrders";
import { plainChat } from "@/lib/chatFormat";
import { hoursText } from "@/lib/serviceHours";
import { loginKind, platformId } from "@/lib/signIn";
import type { Tone } from "@/lib/tones";
import { tiktokUserOf } from "./chat/tiktok";
import { type InfoOrder, deliveryFields, money } from "./orderFields";

/** Quiere comprar otra vez (datos en lib/netInvite.ts). Menos de 400 caracteres: el correo de «mensaje nuevo» corta ahí. */
const NET_REPLY: Record<NetInviteKind, { label: string; text: string }> = {
  gift: { label: "⚡ Otro regalo", text: "¡Claro! 🎁 *Tu próximo regalo* pídelo en nuestra web automática 👇\nhttps://www.kidstoreperu.net/store\n\nCrea tu cuenta gratis con *tu mismo usuario de Epic*, recarga saldo (1 KidCoin = 1 pavo, al mismo precio con Yape, Plin o banco peruano) y elige. Con saldo cargado, normalmente llega en *1 a 5 min*.\n\n_Si ya eres amigo de uno de nuestros bots, no esperas las 48 h otra vez._" },
  pavos: { label: "⚡ Más pavos", text: "¡Claro! *Tus próximos pavos* los puedes comprar en nuestra web automática 👇\nhttps://www.kidstoreperu.net/pavos\n\nCrea tu cuenta gratis, recarga saldo (KidCoins) y conecta tu cuenta de Epic con un código, sin darnos tu contraseña.\n\n_Ojo: las cantidades y los precios pueden ser distintos a los de aquí._" },
  packs: { label: "⚡ Otro paquete", text: "¡Claro! *Los paquetes* también los puedes comprar en nuestra web automática 👇\nhttps://www.kidstoreperu.net/packs\n\nCrea tu cuenta gratis, recarga saldo (KidCoins) y conecta tu cuenta de Epic con un código, sin darnos tu contraseña.\n\n_Cada paquete se puede tener una sola vez por cuenta, y los precios pueden ser distintos a los de aquí._" },
  club: { label: "⚡ Renovar el Club", text: "¡Claro! *Cuando termine tu Club*, renuévalo tú mismo en nuestra web automática 👇\nhttps://www.kidstoreperu.net/club\n\n⚠️ *Espera a que termine el que tienes:* si compras otro antes, pierdes el nuevo y no hay reembolso.\n\nCrea tu cuenta gratis, recarga saldo (KidCoins) y conecta tu cuenta de Epic con un código, sin darnos tu contraseña." },
};

export interface QuickReply { id: string; label: string; text: string }
export interface ReplyGroup { id: string; title: string; tone: Tone; replies: QuickReply[] }

const HOYO = "HoYoverse, Google, Apple, Facebook o X";
// A qué cuenta entramos y quién envía el código de verificación (igual que back: lib/chatAuto.js).
const ACCOUNT: Record<string, string> = {
  access: "tu cuenta de Epic Games (la que usas en Fortnite)",
  xbox: "tu cuenta de Xbox (la vinculada a Epic Games)",
  wildrift: "tu cuenta de Wild Rift (la que usas para iniciar sesión: Riot, Google, Facebook o Xbox; debe ser de Latinoamérica)",
  pokemongo: "tu cuenta de Pokémon GO (la que usas para iniciar sesión: Central de Entrenadores Pokémon, Facebook o Google)",
  genshin: `tu cuenta de Genshin Impact (la que usas para iniciar sesión: ${HOYO})`,
  hsr: `tu cuenta de Honkai: Star Rail (la que usas para iniciar sesión: ${HOYO})`,
  zzz: `tu cuenta de Zenless Zone Zero (la que usas para iniciar sesión: ${HOYO})`,
  wuwa: "tu cuenta de Wuthering Waves (la que usas para iniciar sesión: Kuro, correo, Facebook o Google)",
  tft: "tu cuenta de Riot Games (la que usas en Teamfight Tactics: Riot, Facebook, Xbox o PlayStation)",
  lol: "tu cuenta de League of Legends (la que usas para iniciar sesión: Riot, Google, Facebook, Xbox o PlayStation; debe ser de LAN o LAS)",
  brawl: "tu cuenta de Brawl Stars",
  rocketleague: "tu cuenta de Epic Games (la que usas en Rocket League)",
  roblox: "tu cuenta de Roblox",
  discord: "tu cuenta de Discord",
};
const CODE_FROM: Record<string, string> = {
  access: "Epic Games", xbox: "Xbox o Epic Games", wildrift: "Riot, Google, Facebook o Xbox",
  pokemongo: "la Central de Entrenadores Pokémon, Facebook o Google", genshin: HOYO, hsr: HOYO, zzz: HOYO,
  wuwa: "Kuro Games, Facebook o Google", tft: "Riot, Facebook, Xbox o PlayStation", lol: "Riot, Google, Facebook, Xbox o PlayStation", brawl: "Supercell", rocketleague: "Epic Games",
  roblox: "Roblox, Google o Apple", discord: "Discord", multi: "alguna de tus cuentas",
};
// Con qué se puede iniciar sesión (para preguntarle cuál usa).
const LOGIN_WITH: Partial<Record<GameKey, string>> = {
  wildrift: "Riot, Google, Facebook o Xbox",
  pokemongo: "Central de Entrenadores Pokémon, Facebook o Google",
  wuwa: "Kuro, correo, Facebook o Google",
  tft: "Riot, Facebook, Xbox o PlayStation",
  lol: "Riot, Google, Facebook, Xbox o PlayStation",
  genshin: HOYO, hsr: HOYO, zzz: HOYO,
  roblox: "Roblox, Google o Apple",
};
// La cuenta propia de estos juegos: el código puede llegar de ella o de con lo que dijo que inicia sesión.
const OWN: Record<string, string> = { access: "Epic Games", rocketleague: "Epic Games", genshin: "HoYoverse", hsr: "HoYoverse", zzz: "HoYoverse", roblox: "Roblox" };

// Sin * ni _: dentro de un atajo se leerían como formato.
const firstName = (n: string) => (n || "").replace(/[*_]/g, "").trim().split(/\s+/)[0]?.slice(0, 30) || "";
/** Un dato del cliente, tal cual aunque lleve * o _ (entre «» no se le da formato). */
const exact = (v: string) => (plainChat(` ${v}`) === ` ${v}` ? v : `«${v}»`);
const hi = (name: string) => (name ? `Hola ${name}, ` : "Hola, ");

/** Nombre del juego (o juegos) del pedido para los textos: "Fortnite", "Wild Rift", "Fortnite y Roblox". */
function gamesOf(slugs: string[]): string[] {
  const set = new Set(slugs.map((s) => gameOf(s) ?? "fortnite"));
  return [...set].map((g) => (g === "fortnite" ? "Fortnite" : GAMES[g as GameKey]));
}

/**
 * Atajos del pedido, en grupos y en orden de utilidad para el paso en que va.
 * status: clave del panel (verificar, pendiente, procesando, entregado, rechazado, reembolsado…).
 * rest: el descanso de estos días (serviceHours.ts → breakText), para no dar un horario que hoy no se cumple.
 */
export function quickReplies(order: InfoOrder & { clubChoice?: "code" | "access" | null }, status: string, rest = ""): ReplyGroup[] {
  const name = firstName(order.customerName);
  const items = undone(order.items), slugs = items.map((i) => i.slug ?? "").filter(Boolean); // lo ya entregado no pide nada
  const kind = slugs.length ? askedKind(slugs) : "access";
  const modes = directModes(slugs);
  const games = gamesOf(slugs);
  const gameName = games.join(" y ") || "el juego";
  // Solo los juegos a los que entramos: ni los regalos ni lo que va por ID.
  const own = gamesOf(slugs.filter((s) => needsAccess(deliveryKind([s])))).join(" y ") || gameName;
  const fields = deliveryFields(order);
  const total = money(order.total, order.currency);
  const groups: ReplyGroup[] = [];

  // ── Pago ──
  const pay: QuickReply[] = [
    { id: "pay-checking", label: "👀 Revisando", text: `${hi(name)}ya estamos revisando tu comprobante. Danos un momento por favor 🙏` },
    { id: "pay-blurry", label: "🧾 Captura ilegible", text: "No se ve bien tu captura 😕 ¿Puedes enviarnos otra donde se vean *el monto, la fecha y el n.º de operación*?" },
    { id: "pay-amount", label: "💰 Monto distinto", text: `El monto de tu captura *no coincide con el total del pedido (${total})*. ¿Nos envías la captura correcta o nos cuentas qué pasó?` },
    { id: "pay-missing", label: "🔎 Aún no llega", text: "Todavía *no vemos tu pago* en nuestra cuenta. ¿Nos confirmas *a qué número o cuenta* lo enviaste y *a qué hora*?" },
    { id: "pay-repeat", label: "♻️ Captura repetida", text: "Esa captura *ya se usó en otro pedido* 😕 ¿Nos envías la captura del pago de este pedido?" },
  ];

  // ── Según el juego y cómo se entrega ──
  const game: QuickReply[] = [];
  if (fields.length) {
    game.push({
      id: "data-confirm", label: "🆔 Confirmar datos",
      text: `¿Nos confirmas que *estos datos están bien*? 👇\n${fields.map((f) => `*${f.label}:* ${exact(f.value)}`).join("\n")}`,
    });
  }
  if (kind === "gift") {
    game.push(
      { id: "gift-bot", label: "🤖 Agrega un bot", text: `Aún no te vemos en la lista de amigos de nuestros bots 🤖 *Agrega como amigo a varios* (del ${FIRST_BOT} al ${LAST_BOT}) desde Fortnite o la app de Epic Games y avísanos aquí.` },
      { id: "gift-added", label: "🤝 Ya nos agregaste", text: "*¡Ya te vemos en nuestra lista de amigos!* 🤝 Apenas se cumplan *las 48 h* que exige Epic, te enviamos el regalo." },
      { id: "gift-48h", label: "⏳ 48 h de Epic", text: "Epic Games exige *48 h de amistad* antes de poder enviar regalos. Si nos agregaste hace más de 48 h, te lo enviamos hoy mismo." },
      { id: "gift-busy", label: "📦 Bot sin envíos", text: "Tenemos muchos pedidos y *el bot que agregaste se quedó sin envíos* por ahora: Fortnite permite *5 regalos cada 24 horas* por cuenta ⏳\n\nTu pedido *sigue en la cola*: te lo enviamos apenas se libere uno y te avisamos aquí." },
      { id: "gift-more", label: "➕ Agrega más bots", text: `Te recomendamos *agregar varios bots más* 🤖 Tenemos ${BOT_COUNT} y cada uno envía solo *5 regalos cada 24 horas*: si uno se queda sin envíos, otro te lo manda (pasadas sus *48 h de amistad*).\n\nCópialos aquí 👇\nhttps://www.kidstoreperu.com/games/fortnite?tab=bots` },
      { id: "gift-receive", label: "🎁 «Recibir regalos»", text: "Para que te llegue el regalo, *ten activada la opción «Recibir regalos»* en Fortnite 🎁" },
      { id: "gift-epicid", label: "🆔 Confirma tu Epic ID", text: "¿Nos confirmas *tu Epic ID* (tu nombre en Fortnite) tal como aparece? A ese nombre te enviamos el regalo." },
      { id: "gift-sent", label: "📬 Acepta el regalo", text: "*¡Te enviamos el regalo!* 🎁 Acéptalo cuando te aparezca la notificación en Fortnite." },
    );
  } else if (kind !== "uid") {
    // Entramos a su cuenta (Fortnite, Club de Xbox o el juego que sea)
    const epic = kind === "access" || kind === "rocketleague", home = OWN[kind];
    // Con qué dijo que inicia sesión en esa cuenta, si solo dijo una («Google»).
    const ways = new Set(items.filter((i) => (epic ? [undefined, "rocketleague"] : [kind]).includes(gameOf(i.slug ?? "")) && deliveryKind([i.slug ?? ""]) !== "gift").map((i) => i.details?.platform).filter((v) => platformId(v)));
    const via = home && ways.size === 1 ? [...ways][0]! : "";
    const account = kind === "multi"
      ? `las cuentas de cada juego de tu pedido (${own}). Envíanos el acceso de cada una por separado`
      : via && !epic ? `tu cuenta de ${own}${via === own ? "" : ` con ${via}`}` : ACCOUNT[kind] ?? ACCOUNT.access;
    // Mismo aviso que el mensaje automático (back: lib/chatAuto.js).
    const servers = items.filter((i) => gameOf(i.slug ?? "") === "lol").map((i) => i.details?.server);
    const two = servers.includes("LAN") && servers.includes("LAS") ? " En League of Legends son dos cuentas, una de LAN y otra de LAS: envíanos el acceso de cada una." : "";
    // Brawl Stars: se entra con el correo de su Supercell ID y un código; no hay contraseña.
    const aside = kind === "multi" && slugs.some((s) => codeLogin(gameOf(s))) ? " De Brawl Stars solo necesitamos el correo de tu Supercell ID, sin contraseña." : "";
    if (codeLogin(kind)) game.push(
      { id: "acc-button", label: "🔐 Botón seguro", text: `Para cargar tu pedido necesitamos entrar a ${account}.\n\n👉 Toca el botón verde *«Enviar acceso de forma segura»* (arriba del chat) y escribe el correo de tu Supercell ID. No necesitamos ninguna contraseña.\n\n📩 Cuando entremos, te llegará *un código a ese correo*: escríbelo aquí apenas lo recibas.` },
      { id: "acc-ready", label: "📱 ¿Estás atento?", text: `Vamos a entrar a ${account} *ahora*. ¿Estás atento a tu correo? Te llegará *un código de Supercell*: pásanoslo aquí apenas lo recibas.` },
      { id: "acc-code", label: "🔢 Pedir código", text: "Te acaba de llegar *un código de Supercell* a tu correo. ¿Nos lo escribes aquí, por favor?" },
      { id: "acc-code-again", label: "🔁 Código nuevo", text: "Ese código ya no funcionó 😕 Te acabamos de pedir otro: escríbenos aquí *el último que te llegó*." },
      { id: "acc-wrong", label: "✉️ Correo incorrecto", text: `*Con ese correo no nos aparece tu cuenta* de ${own} 😕 Míralo en el juego (Ajustes → Supercell ID) y vuelve a enviarlo con «Volver a enviar el acceso» (arriba del chat).` },
      { id: "acc-nologin", label: "⏳ No inicies sesión", text: `Estamos dentro de tu cuenta cargando tu pedido. Por favor *no inicies sesión* en ${own} hasta que te avisemos 🙏` },
    );
    // El código puede llegar de con lo que inicia sesión o de la cuenta del juego: «Google o Epic Games».
    const from = !via ? CODE_FROM[kind] ?? CODE_FROM.access : via === home ? via : `${via} o ${home}`;
    const byUser = !!via && ["user", "any"].includes(loginKind("fortnite", platformId(via))); // Steam y LEGO: el usuario vale
    if (!codeLogin(kind)) game.push(
      { id: "acc-button", label: "🔐 Botón seguro", text: `Para cargar tu pedido necesitamos entrar a ${account}.${two}${aside}\n\n👉 Toca el botón verde *«Enviar acceso de forma segura»* (arriba del chat). Tu contraseña viaja cifrada y se borra sola al terminar.\n\n⚠️ *Nunca escribas tu contraseña en un mensaje del chat.*` },
      ...(aside ? [{ id: "acc-ready", label: "📱 ¿Estás atento?", text: "Vamos a entrar a tu cuenta de Brawl Stars *ahora*. ¿Estás atento a tu correo? Te llegará *un código de Supercell*: pásanoslo aquí apenas lo recibas." }] : []),
      { id: "acc-code", label: "🔢 Pedir código", text: `Te acaba de llegar *un código de verificación* de ${from} a tu correo o celular. ¿Nos lo escribes aquí, por favor?` },
      { id: "acc-wrong", label: "🔑 Acceso incorrecto", text: "*El correo o la contraseña no funcionaron* 😕 Revísalos y vuelve a enviarlos con «Volver a enviar el acceso» (arriba del chat)." },
      ...((epic && !byUser) || kind === "xbox" ? [{ id: "acc-mail", label: "✉️ Falta el correo", text: `Nos llegó tu *usuario*, pero para entrar necesitamos *el correo* de tu cuenta${kind === "xbox" ? " de Xbox" : ""} 😕 Toca «Volver a enviar el acceso» (arriba del chat)${kind === "xbox" ? "" : ", elige *con qué inicias sesión*"} y escribe ahí tu correo y tu contraseña.` }] : []),
      { id: "acc-nologin", label: "⏳ No inicies sesión", text: `Estamos dentro de tu cuenta cargando tu pedido. Por favor *no inicies sesión* en ${own} ni cambies tu contraseña hasta que te avisemos 🙏` },
    );
    const login = kind in LOGIN_WITH ? LOGIN_WITH[kind as GameKey] : undefined;
    if (login) game.push({ id: "acc-loginwith", label: "❓ ¿Con qué inicias sesión?", text: `¿Con qué inicias sesión en ${own}: ${login}?` });
    if (kind === "wildrift") game.push({ id: "wr-region", label: "🌎 Región Latinoamérica", text: `Tu cuenta de ${own} debe ser de la región *Latinoamérica*. ¿Nos confirmas que es de esa región?` });
    if (kind === "lol") game.push({ id: "wr-region", label: "🌎 Región LAN/LAS", text: `Tu cuenta de ${own} debe ser de *LAN o LAS*. ¿Nos confirmas que es de una de esas regiones?` });
    if (slugs.some(isUkraineItem)) game.push({ id: "ua-region", label: "🇺🇦 Región Ucrania", text: "Tu pedido es para una cuenta de Epic Games con *región Ucrania*. ¿Nos confirmas que tu cuenta tiene esa región?" });
  }

  // ── Lo que va sin contraseña: un pedido puede llevar varias de estas entregas (o junto a algo que sí pide su cuenta) ──
  const byId = slugs.filter((s) => directModes([s])[0] === "uid");
  const idNames = [...new Set(byId.map(idNameOf))];
  const idName = `${idNames.length === 1 ? idNames[0] : "ID"}${byId.some(usesZone) ? " y tu Zone ID" : ""}`;
  const noPass = kind === "uid"; // «no necesitamos tu contraseña» solo si es verdad para todo el pedido
  if (modes.includes("group")) {
    game.push(
      { id: "rbx-14", label: "👥 14 días en el grupo", text: "Para enviarte Robux desde nuestro grupo de Roblox debes llevar *al menos 14 días en el grupo*." },
      { id: "rbx-user", label: "🆔 Confirma tu usuario", text: "¿Nos confirmas *tu usuario de Roblox* tal como aparece? A ese usuario te enviamos los Robux." },
      ...(noPass ? [{ id: "rbx-nopass", label: "🔒 Sin contraseña", text: "Para esta entrega no necesitamos tu contraseña: te enviamos los Robux desde el grupo. No tienes que hacer nada más 🙌" }] : []),
    );
  }
  if (modes.includes("user")) {
    // Entrando a su cuenta solo hay algunas cantidades: con las demás se le pregunta cuál quiere.
    const byAccount = slugs.filter((s) => /^usuario-\d+-robux$/.test(s)).every((s) => VIA_CUENTA.some((p) => s === `usuario-${p.robux}-robux`));
    const secure = "te activamos aquí un botón seguro para enviarnos el acceso (nunca escribas tu contraseña en el chat)";
    game.push(
      { id: "rbxu-user", label: "🆔 Confirma tu usuario", text: "¿Nos confirmas *tu usuario de Roblox*? Es *el que empieza con @* en tu perfil, no tu nombre para mostrar. A ese usuario te enviamos los Robux." },
      { id: "rbxu-reqs", label: "📋 Requisitos", text: "Para recibir los Robux, tu cuenta de Roblox debe ser de *18 años o más* y tener activada *la verificación en dos pasos*. ¿Nos confirmas que la tuya cumple?" },
      { id: "rbxu-other", label: "🔁 Ofrecer Vía Cuenta", text: byAccount
        ? `Roblox no nos dejó enviar los Robux a tu usuario 😕 ¿Quieres que te los carguemos entrando a tu cuenta, *al mismo precio*? Si nos dices que sí, ${secure}. Si prefieres, te devolvemos tu dinero.`
        : `Roblox no nos dejó enviar los Robux a tu usuario 😕 Podemos cargarlos entrando a tu cuenta, pero así solo hay ${VIA_CUENTA.map((p) => robuxNumber(p.robux, false)).join(", ")} Robux. ¿Cuál te sirve? Si aceptas, ${secure}. Si prefieres, te devolvemos tu dinero.` },
      ...(noPass ? [{ id: "rbxu-nopass", label: "🔒 Sin contraseña", text: "Para esta entrega no necesitamos tu contraseña, solo tu usuario de Roblox. No tienes que hacer nada más 🙌" }] : []),
    );
  }
  if (modes.includes("pass")) {
    game.push(
      { id: "rbxp-price", label: "💲 Precio del Gamepass", text: "Tu Gamepass *no tiene el precio exacto*. ¿Se lo cambias en Roblox y nos avisas aquí? El precio que debe tener está en la página donde lo compraste." },
      { id: "rbxp-sale", label: "🏷️ Ponlo en venta", text: "Tu Gamepass *no está a la venta* o tu juego *está privado* 😕 ¿Lo pones en venta, con el juego público, y nos avisas aquí?" },
      { id: "rbxp-wait", label: "⏳ 5 días", text: "*Ya compramos tu Gamepass* 🙌 Roblox deja los Robux como pendientes y te los acredita en *unos 5 días*." },
    );
  }
  if (modes.includes("key")) {
    // Prueba de Discord Nitro (3 meses): se envía un link de activación.
    game.push(
      { id: "key-here", label: "🔗 Aquí tu link", text: "Aquí tienes el link para activar tu Nitro de 3 meses 👇 *Vale 24 horas: actívalo ahora mismo.* Ábrelo, inicia sesión con tu cuenta de Discord y agrega un método de pago activo (Discord te cobra 0.99 US$ y te los reembolsa de inmediato)." },
      { id: "key-24h", label: "⏰ Vale 24 h", text: "Recuerda activar tu link *hoy mismo*: vale 24 horas." },
      { id: "key-reqs", label: "📋 Requisitos", text: "Recuerda: para activar la prueba, tu cuenta de Discord debe tener *al menos 1 mes* de creada y *nunca* haber tenido una suscripción activa de Nitro." },
      { id: "key-charge", label: "💳 Cobro de 0.99 US$", text: "Para activar la prueba se necesita *un método de pago activo*: Discord te cobra 0.99 US$ y te los reembolsa de inmediato." },
      { id: "key-ip", label: "🌐 1 vez por IP", text: "La prueba solo se puede activar *una vez por dirección IP o método de pago*. Si ya activaste una antes con esa conexión o ese método de pago, prueba con otros." },
    );
  }
  if (modes.includes("server")) {
    game.push(
      { id: "srv-link", label: "🔗 Enlace activo", text: "*Mantén el enlace de invitación activo* (sin caducidad ni límite de usos) y *el filtro anti-raid desactivado* hasta que te avisemos." },
      { id: "srv-expired", label: "⛓️ Enlace vencido", text: "El enlace de invitación de tu servidor *no funciona o venció* 😕 ¿Nos envías uno nuevo, sin caducidad ni límite de usos?" },
    );
  }
  if (modes.includes("qr")) {
    // Monedas de TikTok: aprueba desde su app. Los pasos son los de components/orders/TiktokStep.tsx.
    const user = tiktokUserOf(order);
    game.push(
      { id: "tt-ready", label: "📱 Toca «Estoy listo»", text: `${hi(name)}cuando tengas tu TikTok a la mano toca *«Estoy listo»* (arriba del chat) y *no salgas de esta página*: ahí te sale un botón para aprobar en TikTok (en computadora, un QR). Dura *menos de 2 minutos*.` },
      { id: "tt-code", label: "🔢 Le llegó un código", text: "Si TikTok te mandó un código, *guárdalo*: te va a salir una *casilla* arriba del chat para escribirlo. _No lo mandes por el chat ni por WhatsApp._ Míralo en tus mensajes de texto o en el correo de tu cuenta (también en Spam)." },
      { id: "tt-one", label: "🖼️ No se le abre TikTok", text: "Si TikTok no se abre con el botón, usa el QR que está debajo de ese botón (si no lo ves, toca *«No se abrió TikTok»*):\n\n*1.* Guarda la imagen del QR.\n*2.* En TikTok: Perfil → ☰ → Tu código QR → icono de escanear.\n*3.* Toca *Galería*, elige la imagen y acepta." },
      { id: "tt-app", label: "🌐 Abrió la página en otra app", text: "Parece que abriste tu pedido *dentro de otra app* (Instagram, Facebook…) y desde ahí TikTok puede no abrirse. Toca los *tres puntos* de arriba y elige *«Abrir en el navegador»*." },
      { id: "tt-again", label: "🔁 Aprobar otra vez", text: "Esta vez no pudimos entrar 😕 Ten tu TikTok a la mano y toca *«Estoy listo»* o *«Pedir otro»* (arriba del chat): te lo mandamos de nuevo." },
      { id: "tt-late", label: "⏰ Se pasó el tiempo", text: "¡Perdona la espera! 🙏 Pasó el tiempo y *no alcanzamos a atenderte*. Cuando tengas tu TikTok a la mano, toca *«Estoy listo»* otra vez (arriba del chat) y *no salgas de esta página*." },
      // El botón le vuelve a salir cuando en el panel se marca «Se abrió otra cuenta» (TiktokBar.tsx): por eso no se le dice que ya está.
      ...(user ? [{ id: "tt-other", label: "👤 Es otra cuenta", text: `Se abrió otra cuenta, *no la de tu pedido* 😕 En TikTok, cámbiate a ${exact(`@${user}`)}. Cuando te vuelva a salir el botón *«Estoy listo»* (arriba del chat), tócalo.` }] : []),
      { id: "tt-nopass", label: "🔒 Sin contraseña", text: "Nunca te pedimos tu contraseña: *solo apruebas* desde tu app. Si TikTok te manda un código, escríbelo _solo en la casilla_ de la página de tu pedido." },
      { id: "tt-risk", label: "⚠️ ¿Es seguro?", text: "Al aprobar se abre una sesión en tu cuenta: recargamos y la cerramos. TikTok no tiene relación con KidStore y *sus reglas no permiten este tipo de recarga*: podría limitar tus monedas o tu cuenta. Si pasa por nuestra recarga, *te devolvemos tu dinero*." },
    );
  }
  if (modes.includes("uid")) {
    game.push(
      { id: "uid-confirm", label: `🆔 Confirma tu ${idName}`, text: `¿Nos confirmas *tu ${idName}* de ${gamesOf(byId).join(" y ")}? Con ese dato hacemos la recarga, revisa que esté bien escrito 🙏` },
      ...(noPass ? [{ id: "uid-nopass", label: "🔒 Sin contraseña", text: `Para esta recarga no necesitamos tu contraseña ni ningún acceso, solo tu ${idName}. No tienes que hacer nada más 🙌` }] : []),
    );
  }

  // ── Club de Fortnite Global: lo activa él con un código (kidstoreperu.net) o lo activamos con su cuenta ──
  const club: QuickReply[] = slugs.includes(CLUB_CODE_PRODUCT) ? [
    { id: "club-choose", label: "🎟️ Elige una opción", text: `${hi(name)}para activar tu Club de Fortnite elige una opción arriba del chat:\n\n🎟️ *«Lo activo yo mismo»:* te enviamos un código y lo canjeas en kidstoreperu.net (no nos das tu cuenta).\n🔐 *«Actívenlo ustedes»:* nos envías el acceso a tu cuenta de Epic Games con el botón seguro.` },
    { id: "club-soon", label: "⏱️ Código en camino", text: "Estamos preparando tu código del Club 🎟️ Te llega por este chat en unos minutos." },
    { id: "club-how", label: "🔗 Cómo canjear", text: "Toca *«Canjear mi código»* (arriba del chat o en el mensaje del código) y sigue los pasos en kidstoreperu.net. El código vale hasta que se active: *no lo compartas*." },
    { id: "club-done", label: "✅ ¿Lo canjeaste?", text: "¿Pudiste canjear tu código del Club? Si te sale algún error, mándanos una captura por aquí y lo revisamos 🙌" },
  ] : [];

  // ── Después de la entrega / reembolso ──
  const netKind = netInviteKind(slugs);
  // El Club con código no pide su cuenta: no hay ningún acceso que «ya borramos».
  const byCode = order.clubChoice === "code" && slugs.every((s) => s === CLUB_CODE_PRODUCT);
  const after: QuickReply[] = [
    // Con código, «entregado» es que ya lo tiene: falta que lo canjee (sus atajos van primero).
    ...(byCode ? [] : [{ id: "done-check", label: "👀 Revisa tu cuenta", text: `*¡Listo${name ? `, ${name}` : ""}!* Revisa tu cuenta y cuéntanos si te llegó todo bien 🙌` }]),
    ...(kind !== "gift" && kind !== "uid" && !byCode && !codeLogin(kind)
      ? [{ id: "done-pass", label: "🔑 Cambia tu contraseña", text: "Por seguridad *ya borramos el acceso* que nos enviaste. _Si quieres, puedes cambiar tu contraseña cuando gustes._" }]
      : []),
    ...(modes.includes("qr") ? [{ id: "tt-devices", label: "🔐 Sesión cerrada", text: "*Ya cerramos la sesión* que abrimos en tu cuenta. Puedes revisarlo en TikTok: Perfil → ☰ → Ajustes y privacidad → Seguridad y permisos → *Administrar dispositivos*. _En tu app, los nombres pueden variar un poco._" }] : []),
    { id: "done-review", label: "⭐ Pide reseña", text: "¿Qué tal te fue? *Toca las estrellas* en la página de tu pedido y deja tu reseña ⭐ ¡Nos ayuda muchísimo!" },
    // Quiere comprar otra vez: se le invita a la web automática.
    ...(netKind ? [{ id: "done-net", ...NET_REPLY[netKind] }] : []),
    { id: "done-thanks", label: "💜 Gracias", text: `¡Gracias por comprar en KidStore${name ? `, ${name}` : ""}! 💜` },
  ];
  const refund: QuickReply[] = [
    { id: "ref-time", label: "💸 Puede tardar", text: "Según tu banco o app, el reembolso puede tardar *unos minutos* en verse en tu cuenta." },
    { id: "ref-shot", label: "🧾 Mira la captura", text: "Arriba te dejamos la captura del reembolso 📸 Si no lo ves en tu cuenta, escríbenos aquí." },
  ];

  // ── Siempre ──
  const general: QuickReply[] = [
    { id: "gen-wait", label: "⏱️ Un momento", text: "¡Gracias! Danos unos minutos y seguimos con tu pedido." },
    { id: "gen-patience", label: "🙌 Gracias por esperar", text: `¡Gracias por tu paciencia${name ? `, ${name}` : ""}! Ya casi está.` },
    { id: "gen-more", label: "💬 ¿Algo más?", text: "¿Te podemos ayudar con algo más? 😊" },
    { id: "gen-hours", label: "🕘 Horario", text: `Nuestro horario de atención: ${hoursText(false)}.${rest && `\n\n${rest}`}` },
  ];

  const mode = kind === "uid" ? directMode(slugs) : null;
  const gameTitle = kind === "gift" ? "Fortnite · regalo"
    : mode === "group" ? "Roblox · desde el grupo"
    : mode === "user" ? "Roblox · solo con su usuario"
    : mode === "pass" ? "Roblox · comprando su Gamepass"
    : mode === "key" ? `${gameName} · con link de activación`
    : mode === "server" ? `${gameName} · en su servidor`
    : mode === "qr" ? `${gameName} · aprueba un QR`
    : mode === "mixed" ? `${gameName} · sin contraseña`
    : kind === "uid" ? `${gameName} · por ${idName.replace(" y tu ", " y ")}`
    : `${gameName} · entrando a su cuenta`;
  const gameGroup: ReplyGroup = { id: "game", title: gameTitle, tone: "info", replies: game };
  const payGroup: ReplyGroup = { id: "pay", title: "Pago", tone: "violet", replies: pay };
  const afterGroup: ReplyGroup = { id: "after", title: "Después de la entrega", tone: "ok", replies: after };
  const refundGroup: ReplyGroup = { id: "refund", title: "Reembolso", tone: "pink", replies: refund };
  const generalGroup: ReplyGroup = { id: "general", title: "Generales", tone: "gray", replies: general };
  const clubGroup: ReplyGroup = { id: "club", title: "Club de Fortnite Global", tone: "cyan", replies: byCode && status === "entregado" ? club.filter((r) => r.id !== "club-choose" && r.id !== "club-soon") : club };

  if (status === "verificar" || status === "pendiente" || status === "rechazado") groups.push(payGroup, gameGroup, generalGroup, clubGroup);
  else if (status === "entregado") groups.push(...(byCode ? [clubGroup, afterGroup] : [afterGroup, clubGroup]), gameGroup, generalGroup);
  else if (status === "reembolsado") groups.push(refundGroup, generalGroup);
  else groups.push(clubGroup, gameGroup, generalGroup, payGroup);
  return groups.filter((g) => g.replies.length > 0);
}

/** Para buscar sin tildes ni mayúsculas ("codigo" encuentra "código"). */
export const searchKey = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
