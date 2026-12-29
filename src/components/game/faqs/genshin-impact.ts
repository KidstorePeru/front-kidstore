import { CRISTALES, CRONONUCLEOS } from "@/data/genshinimpact";
import { robuxNumber } from "@/data/roblox";
import { hoursText } from "@/lib/serviceHours";
import { priceOf, yape, type GameFaqs, type L2, type PageFaq } from "./types";

const price = (slug: string) => priceOf("genshin-impact", slug);

/** Lo que da el juego en cada cantidad (60, 300, 980, 1.980, 3.280 y 6.480): el doble en la primera compra y, en las
 *  siguientes, este extra. Son los de las fichas oficiales de Genshin, Honkai: Star Rail y Wuthering Waves; Zenless no publica el suyo. */
const EXTRA = [0, 30, 110, 260, 600, 1600];
const n = (x: number): L2 => [robuxNumber(x, false), robuxNumber(x, true)];
const plus = (a: number, b: number): L2 => (b ? [`${n(a)[0]} + ${n(b)[0]}`, `${n(a)[1]} + ${n(b)[1]}`] : n(a));
const rows = (items: { slug: string }[], cells: (units: number, extra: number) => L2[]) =>
  items.map(({ slug }, i) => {
    const units = Number(slug.split("-").pop());
    return { needs: [`product:${slug}`], cells: [n(units), ...cells(units, EXTRA[i])] };
  });

/** «Cantidad · Primera compra · Siguientes compras»: 300 · 300 + 300 · 300 + 30. */
export const bonusTable = (items: { slug: string }[]): PageFaq["table"] => ({
  head: [["Cantidad", "Amount"], ["Primera compra", "First purchase"], ["Siguientes compras", "Later purchases"]],
  rows: rows(items, (units, extra) => [plus(units, units), plus(units, extra)]),
});

/** Los tres juegos de HoYoverse: por qué se entra a la cuenta. */
export const HOYO_ACCESS: PageFaq = {
  q: ["¿Por qué piden acceso a mi cuenta y no solo el UID?", "Why do you ask for account access and not just the UID?"],
  a: ["Aquí la recarga se hace dentro de tu cuenta de HoYoverse, y el UID solo no alcanza. Envías el acceso con el botón seguro del chat de tu pedido: va cifrado, lo ve solo nuestro equipo y se borra al terminar (como máximo en 24 h).",
      "Here the top-up is done inside your HoYoverse account, so the UID isn't enough. You send the access with the secure button in your order chat: it's encrypted, only our team sees it and it's deleted when we finish (within 24 h at most)."],
};

export const genshinFaqs = (): GameFaqs => ({
  cristales: [
    HOYO_ACCESS,
    { q: ["¿Los 300 Cristales incluyen los 30 de bono (330 en total)?", "Do the 300 Crystals include the 30 bonus (330 in total)?"],
      a: ["No, el extra va aparte. La primera vez que compras la de 300 recibes 300 + 300; las siguientes, 300 + 30 (330 en total).",
          "No, the extra is separate. The first time you buy the 300 pack you get 300 + 300; after that, 300 + 30 (330 in total)."],
      needs: ["product:cristales-300"] },
    { q: ["¿Cuántas Protogemas salen de cada cantidad?", "How many Primogems do I get from each amount?"],
      a: ["Cada Cristal de Génesis se cambia por 1 Protogema dentro del juego. Contando lo que el juego añade en cada compra, son:",
          "Each Genesis Crystal converts into 1 Primogem in the game. Counting what the game adds to each purchase, that's:"],
      table: {
        head: [["Cristales", "Crystals"], ["Protogemas, primera compra", "Primogems, first purchase"], ["Protogemas, siguientes compras", "Primogems, later purchases"]],
        rows: rows(CRISTALES, (units, extra) => [n(units * 2), n(units + extra)]),
      } },
    { q: ["¿Sirve si juego en PlayStation o Xbox?", "Does it work if I play on PlayStation or Xbox?"],
      a: ["Sí, si tu consola está vinculada a la cuenta de HoYoverse con la que nos das acceso: los Cristales de esa cuenta se comparten entre PlayStation, Xbox, PC y celular. Si no la tienes vinculada, escríbenos antes de comprar.",
          "Yes, if your console is linked to the HoYoverse account you give us access to: that account's Crystals are shared between PlayStation, Xbox, PC and mobile. If it isn't linked, message us before buying."] },
    { q: ["¿Qué pasa si compro fuera del horario de atención?", "What if I buy outside your business hours?"],
      a: [`Tu pedido queda registrado y lo atendemos al abrir; el tiempo de entrega cuenta desde ese momento. Atendemos: ${hoursText(false)}.`,
          `Your order is saved and we handle it when we open; the delivery time counts from then. Our hours: ${hoursText(true)}.`] },
    yape(),
  ],
  crononucleos: [
    { q: ["¿En qué se diferencian de los Cristales de Génesis?", "How are they different from Genesis Crystals?"],
      a: ["Los Crononúcleos son para Miliastra Wonderland: sirven para comprar vestuarios o canjearlos por Esquirlas arcanas. Los Cristales de Génesis se cambian por Protogemas.",
          "Chronal Nexus is for Miliastra Wonderland: use it to buy outfits or exchange it for Arcane Keystones. Genesis Crystals convert into Primogems."],
      needs: ["tab:cristales"] },
    { q: ["¿Se pueden convertir en Protogemas?", "Can they be converted into Primogems?"],
      a: ["El juego solo menciona dos usos para ellos: vestuarios de Miliastra Wonderland y Esquirlas arcanas. Si buscas Protogemas, elige Cristales: esos sí se cambian.",
          "The game only mentions two uses for it: Miliastra Wonderland outfits and Arcane Keystones. If you want Primogems, choose Crystals: those do convert."],
      needs: ["tab:cristales"] },
    { q: ["¿Las cantidades incluyen el bono?", "Do the amounts include the bonus?"],
      a: ["No, el número es la cantidad base y el extra del juego va aparte. En la primera compra, la mitad extra son Crononúcleos especiales, que no sirven para regalar:",
          "No, the number is the base amount and the game's extra is separate. On the first purchase, the extra half is Celebration Chronal Nexus, which can't be used for gifts:"],
      table: bonusTable(CRONONUCLEOS) },
    { q: ["¿El doble de la primera recarga es aparte del de los Cristales?", "Is the first top-up bonus separate from the Crystals one?"],
      a: ["Sí. Cada cantidad de Crononúcleos tiene el suyo, una sola vez. Ese extra llega en Crononúcleos especiales: los usa solo tu cuenta y no sirven para regalar.",
          "Yes. Each Chronal Nexus amount has its own, just once. That extra comes as Celebration Chronal Nexus: only your account can use it and it can't be used for gifts."],
      needs: ["tab:cristales"] },
    yape(),
  ],
  bendicion: [
    { q: ["¿Qué incluye la Bendición Lunar (Welkin) y cuántos días dura?", "What does the Blessing of the Welkin Moon include and how long does it last?"],
      a: ["Dura 30 días: recibes 300 Cristales de Génesis al activarse y 90 Protogemas cada día que entres (2.700 si entras los 30 días). No se renueva sola.",
          "It lasts 30 days: you get 300 Genesis Crystals on activation and 90 Primogems each day you log in (2,700 if you log in all 30 days). It doesn't renew by itself."],
      needs: ["product:bendicion-welkin"] },
    { q: ["¿Pierdo las Protogemas del día si no entro?", "Do I lose the day's Primogems if I don't log in?"],
      a: ["Sí. Pierdes las 90 Protogemas de ese día y los 30 días no se alargan.",
          "Yes. You lose that day's 90 Primogems and the 30 days aren't extended."],
      needs: ["product:bendicion-welkin"] },
    { q: ["¿Puedo comprar otra si ya tengo una activa?", "Can I buy another one if I already have one active?"],
      a: ["Sí. Cada compra suma 30 días, siempre que a la que tienes le queden 180 días o menos.",
          "Yes. Each purchase adds 30 days, as long as the one you have has 180 days or less left."],
      needs: ["product:bendicion-welkin"] },
    { q: ["¿Conviene más que 300 Cristales?", "Is it better than 300 Crystals?"],
      a: [`Recibes más si entras cada día: por ${price("bendicion-welkin")} da 300 Cristales y hasta 2.700 Protogemas en 30 días. La recarga de 300 Cristales cuesta ${price("cristales-300")} y llega toda junta; la primera vez trae el doble.`,
          `You get more if you log in every day: for ${price("bendicion-welkin")} it gives 300 Crystals and up to 2,700 Primogems over 30 days. The 300 Crystals top-up costs ${price("cristales-300")} and arrives all at once; the first time you get double.`],
      needs: ["product:bendicion-welkin", "tab:cristales", "product:cristales-300"] },
    { q: ["¿Se puede regalar?", "Can it be gifted?"],
      a: ["No la enviamos como regalo dentro del juego: la activamos entrando a la cuenta que la va a usar, así que hace falta el acceso a esa cuenta.",
          "We don't send it as an in-game gift: we activate it by signing in to the account that will use it, so we need access to that account."],
      needs: ["product:bendicion-welkin"] },
    yape(),
  ],
});
