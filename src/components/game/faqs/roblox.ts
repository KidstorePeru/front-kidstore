import { ROBLOX_PLUS, SOLO_USUARIO, VIA_CUENTA, VIA_GRUPO, robuxNumber, type RobloxProduct } from "@/data/roblox";
import { hoursText } from "@/lib/serviceHours";
import { priceOf, soles, yape, type GameFaqs, type L2 } from "./types";

const price = (slug: string) => priceOf("roblox", slug);
const product = (p: RobloxProduct) => `product:${p.slug}`;
const n = (robux: number): L2 => [robuxNumber(robux, false), robuxNumber(robux, true)];
/** La menor y la mayor cantidad de una pestaña: «De 80 a 10.000». */
const range = (list: RobloxProduct[]): L2 => {
  const a = n(list[0].robux), b = n(list.at(-1)!.robux);
  return [`De ${a[0]} a ${b[0]}`, `From ${a[1]} to ${b[1]}`];
};

export const robloxFaqs = (): GameFaqs => {
  // Los precios de «Solo tu usuario» van de menor a mayor: la última que no pasa de 20 soles es la mayor cantidad.
  const for20 = SOLO_USUARIO.filter((p) => p.price <= 20).at(-1)!;
  const maxUser = SOLO_USUARIO.at(-1)!, maxAccount = VIA_CUENTA.at(-1)!;
  return {
    usuario: [
      { q: ["¿Cuánto cuestan 400, 1.000 y 2.000 Robux en soles?", "How much are 400, 1,000 and 2,000 Robux in soles?"],
        a: [`Con solo tu usuario, 400 Robux cuestan ${price("usuario-400-robux")}; 1.000, ${price("usuario-1000-robux")}; y 2.000, ${price("usuario-2000-robux")}. Recibes la cantidad exacta.`,
            `With just your username, 400 Robux cost ${price("usuario-400-robux")}; 1,000, ${price("usuario-1000-robux")}; and 2,000, ${price("usuario-2000-robux")}. You get the exact amount.`],
        needs: ["product:usuario-400-robux", "product:usuario-1000-robux", "product:usuario-2000-robux"] },
      { q: ["¿Cuántos Robux recibo por 20 soles?", "How many Robux do I get for 20 soles?"],
        a: [`${for20.name}, a ${soles(for20.price)}: es la opción más grande que te alcanza con 20 soles usando solo tu usuario.`,
            `${for20.nameEN}, at ${soles(for20.price)}: that's the largest option you can get with 20 soles using just your username.`],
        needs: [product(for20)] },
      yape(["¿Puedo pagar con Yape sin canjear un código ni una gift card?", "Can I pay with Yape without redeeming a code or a gift card?"]),
      { q: ["¿Puedo enviar Robux a un amigo con su usuario?", "Can I send Robux to a friend with their username?"],
        a: ["Sí. Escribe su usuario en lugar del tuyo y revísalo con esa persona. Su cuenta debe cumplir lo mismo que pedimos para la tuya: 18 años o más y verificación en dos pasos.",
            "Yes. Enter their username instead of yours and check it with them. Their account must meet the same things we ask of yours: 18 or older and 2-step verification."] },
      { q: ["¿Qué opción me conviene para comprar Robux?", "Which option should I choose to buy Robux?"],
        a: ["Si tu cuenta cumple los requisitos, «Solo tu usuario»: recibes la cantidad exacta y no entramos a tu cuenta. Si no los cumple, compara:",
            "If your account meets the requirements, «Username only»: you get the exact amount and we don't sign in to your account. If it doesn't, compare:"],
        table: {
          head: [["Opción", "Option"], ["Qué pedimos", "What we ask for"], ["Qué recibes", "What you get"]],
          rows: [
            { cells: [["Solo tu usuario", "Username only"],
              ["Cuenta de 18 años o más con verificación en dos pasos", "18+ account with 2-step verification"],
              [`${range(SOLO_USUARIO)[0]} Robux, en minutos`, `${range(SOLO_USUARIO)[1]} Robux, in minutes`]] },
            { needs: ["tab:cuenta", product(VIA_CUENTA[0]), product(maxAccount)], cells: [["Vía Cuenta", "Via Account"],
              ["Acceso a tu cuenta, con el botón seguro", "Access to your account, with the secure button"],
              [`${range(VIA_CUENTA)[0]} Robux, en ${VIA_CUENTA[0].deliveryTime}`, `${range(VIA_CUENTA)[1]} Robux, in ${VIA_CUENTA[0].deliveryTimeEN}`]] },
            { needs: ["tab:grupo", product(VIA_GRUPO[0])], cells: [["Vía Grupo", "Via Group"],
              ["Llevar 14 días o más en el grupo, sin contraseña", "14 days or more in the group, no password"],
              [`${VIA_GRUPO[0].name}, al confirmar tu pago`, `${VIA_GRUPO[0].nameEN}, once we confirm your payment`]] },
          ],
        },
        needs: ["tab:cuenta", product(SOLO_USUARIO[0]), product(maxUser)] },
    ],
    cuenta: [
      { q: ["¿Por qué elegir Vía Cuenta si existe la opción con solo mi usuario?", "Why choose Via Account if there's an option with just my username?"],
        a: [`Porque no pide que tu cuenta sea de 18 años o más ni que tenga verificación en dos pasos, y llega hasta ${n(maxAccount.robux)[0]} Robux por compra (con solo tu usuario, ${n(maxUser.robux)[0]}). A cambio, entramos a tu cuenta para cargarlos.`,
            `Because your account doesn't have to be 18+ or have 2-step verification, and it goes up to ${n(maxAccount.robux)[1]} Robux per purchase (${n(maxUser.robux)[1]} with just your username). In exchange, we sign in to your account to load them.`],
        needs: ["tab:usuario", product(maxUser), product(maxAccount)] },
      { q: ["¿Sirve para cuentas de menores de 18 años?", "Does it work for accounts under 18?"],
        a: ["Sí. Para Vía Cuenta no pedimos que la cuenta sea de 18 años o más ni que tenga verificación en dos pasos.",
            "Yes. For Via Account we don't ask for the account to be 18+ or to have 2-step verification."] },
      { q: ["¿Es seguro darles acceso a mi cuenta? ¿Debo cambiar la contraseña después?", "Is it safe to give you access to my account? Should I change the password afterwards?"],
        a: ["Sí. Lo envías solo con el botón seguro del chat de tu pedido: va cifrado, lo ve solo nuestro equipo y se borra al terminar (como máximo en 24 h). No cambiamos contraseñas; si quieres, cambia la tuya después.",
            "Yes. You send it only with the secure button in your order chat: it's encrypted, only our team sees it and it's deleted when the order ends (within 24 h at most). We don't change passwords; you can change yours afterwards if you like."] },
      { q: ["¿Por qué dice 800–1.000 Robux y no una cantidad exacta?", "Why does it say 800–1,000 Robux and not an exact amount?"],
        a: ["Porque en esa opción la cantidad puede variar: recibes entre 800 y 1.000 Robux. Si quieres una cantidad exacta, compra con «Solo tu usuario», que pide una cuenta de 18 años o más con verificación en dos pasos.",
            "Because the amount can vary with that option: you get between 800 and 1,000 Robux. If you want an exact amount, buy with «Username only», which needs an 18+ account with 2-step verification."],
        needs: ["product:cuenta-1000-robux", "tab:usuario"] },
      { q: ["¿Desde cuándo cuentan los 10 minutos a 7 horas?", "When do the 10 minutes to 7 hours start counting?"],
        a: ["El tiempo corre desde que verificamos tu pago y tenemos el acceso a tu cuenta (fuera del horario de atención, desde que abrimos). Envíalo pronto con el botón seguro del chat de tu pedido. Si te llega un código, mándalo por el mismo chat.",
            "The time runs from when we verify your payment and have access to your account (outside our hours, from when we open). Send it soon with the secure button in your order chat. If you get a code, send it in the same chat."] },
      yape(),
    ],
    plus: [
      { q: ["¿Qué incluye Roblox Plus?", "What does Roblox Plus include?"],
        a: ["Por 1 mes: 10 % de descuento en objetos dentro del juego, avatares y más, servidores privados gratis y envío de Robux sin comisión. El plan básico no trae Robux; los que llevan «+ Robux» en el nombre, sí.",
            "For 1 month: 10% off in-game items, avatars and more, free private servers and sending Robux with no fee. The basic plan doesn't include Robux; the ones with «+ Robux» in their name do."] },
      { q: ["¿Cuánto dura y se renueva solo?", "How long does it last and does it renew by itself?"],
        a: ["Dura 1 mes. No se renueva solo ni se vuelve a cobrar: si quieres seguir, compras otro mes.",
            "It lasts 1 month. It doesn't renew by itself and you're not charged again: if you want to continue, you buy another month."] },
      { q: ["¿Los 500, 1.000 o 2.000 Robux llegan una vez o cada mes?", "Do the 500, 1,000 or 2,000 Robux arrive once or every month?"],
        a: ["Una sola vez, con el mes que compras. Recibes exactamente la cantidad de tu plan.",
            "Only once, with the month you buy. You get exactly the amount in your plan."],
        needs: ROBLOX_PLUS.filter((p) => p.plusTier).map(product) },
      { q: ["¿Es lo mismo que Roblox Premium?", "Is it the same as Roblox Premium?"],
        a: ["No. Son suscripciones distintas y Premium ya no acepta nuevos suscriptores. Plus da descuentos, servidores privados gratis y envío de Robux sin comisión.",
            "No. They're different subscriptions, and Premium no longer accepts new subscribers. Plus gives discounts, free private servers and sending Robux with no fee."] },
      { q: ["¿Cuánto tarda en activarse?", "How long does activation take?"],
        a: [`Hasta 15 minutos desde que verificamos tu pago y tenemos el acceso a tu cuenta, dentro del horario de atención: ${hoursText(false)}.`,
            `Up to 15 minutes after we verify your payment and have access to your account, during our hours: ${hoursText(true)}.`] },
      yape(),
    ],
    grupo: [
      { q: ["¿Cuánto cuestan 1.000 Robux por grupo?", "How much are 1,000 Robux via group?"],
        a: [`Cuestan ${price("grupo-1000-robux")}. Te los enviamos desde el grupo a tu usuario, sin contraseña, si ya llevas 14 días o más dentro.`,
            `They're ${price("grupo-1000-robux")}. We send them from the group to your username, no password, if you've been in it for 14 days or more.`],
        needs: ["product:grupo-1000-robux"] },
      { q: ["¿Qué hago si todavía no cumplo 14 días en el grupo?", "What if I haven't been in the group for 14 days yet?"],
        a: ["Únete y espera a cumplirlos antes de pagar, o compra con «Solo tu usuario»: no pide estar en un grupo, pero sí una cuenta de 18 años o más con verificación en dos pasos.",
            "Join and wait until you reach them before paying, or buy with «Username only»: it doesn't need a group, but it does need an 18+ account with 2-step verification."],
        needs: ["tab:usuario"] },
      yape(),
    ],
  };
};
