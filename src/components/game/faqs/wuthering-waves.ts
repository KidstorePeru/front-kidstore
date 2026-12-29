import { LUNITA, PASES } from "@/data/wutheringwaves";
import { bonusTable } from "./genshin-impact";
import { soles, yape, type GameFaqs, type L2, type PageFaq } from "./types";

const PASS = ["product:pase-mensual"];
const [sub] = PASES;
/** El precio se escribe igual en los dos idiomas. */
const cost = (n: number): L2 => [soles(n), soles(n)];

/** Va en las dos pestañas. Lo de PS5 y Perú es de las preguntas oficiales de Kuro Games (noticia 1858). */
const SERVER: PageFaq = {
  q: ["¿Dónde veo mi servidor?", "Where do I see my server?"],
  a: ["En la pantalla de inicio de sesión, antes de entrar al juego. Revisa que sea el servidor donde está tu personaje y elige aquí el mismo. En PS5 depende de tu cuenta de PlayStation: las de Perú juegan en América.",
      "On the login screen, before you enter the game. Make sure it's the server your character is on and choose the same one here. On PS5 it depends on your PlayStation account: those from Peru play on America."],
};

export const wutheringFaqs = (): GameFaqs => ({
  lunita: [
    { q: ["¿Cuánto cuesta cada cantidad por UID?", "How much is each amount with my UID?"],
      a: ["Estos son los precios de hoy de las dos formas: solo con tu UID (sin contraseña) o con acceso a tu cuenta.",
          "These are today's prices for both options: with just your UID (no password) or with access to your account."],
      table: {
        head: [["Lunitas", "Lunite"], ["Solo con tu UID", "UID only"], ["Con acceso a tu cuenta", "With account access"]],
        rows: LUNITA.map((p) => ({ needs: [`product:${p.slug}`], cells: [[p.name.split(" ")[0], p.nameEN.split(" ")[0]], cost(p.priceUID), cost(p.priceCuenta)] })),
      } },
    { q: ["¿Dónde encuentro mi UID de Wuthering Waves?", "Where do I find my Wuthering Waves UID?"],
      a: ["Abre el juego y toca el ícono de tu perfil en la pantalla principal: tu UID aparece debajo de tu nombre de Resonador.",
          "Open the game and tap your profile icon on the main screen: your UID appears below your Resonator name."] },
    SERVER,
    { q: ["¿Las Lunitas se cambian por Astritas?", "Can Lunite be exchanged for Astrite?"],
      a: ["Sí. Recibes Lunitas en tu cuenta y tú las canjeas por Astritas dentro del juego.",
          "Yes. You get Lunite in your account and you exchange it for Astrite in the game."] },
    { q: ["¿Las cantidades incluyen el bono?", "Do the amounts include the bonus?"],
      a: ["No, el número es la cantidad base y el extra del juego va aparte:", "No, the number is the base amount and the game's extra is separate:"],
      table: bonusTable(LUNITA) },
    yape(),
  ],
  pases: [
    { q: ["¿Qué incluye la Suscripción Mensual (Suscripción Lunita) y cuántos días dura?", "What does the Monthly Subscription (Lunite Subscription) include and how long does it last?"],
      a: ["Dura 30 días: recibes 300 Lunitas al activarse y 90 Astritas por día.",
          "It lasts 30 days: you get 300 Lunite on activation and 90 Astrite a day."],
      needs: PASS },
    { q: ["¿Se renueva sola?", "Does it renew by itself?"],
      a: ["No. Termina a los 30 días; si quieres seguir, compras otra.", "No. It ends after 30 days; if you want to continue, you buy another one."],
      needs: PASS },
    // Kuro solo publica que hay un límite de compra; el número (unos 180 días) es de guías: no se escribe.
    { q: ["¿Puedo comprar otra si ya tengo una activa?", "Can I buy another one if I already have one active?"],
      a: ["Sí. Suma 30 días a los que te quedan, hasta el límite de compra del juego, y el premio sigue siendo de 90 Astritas por día. Antes de pagar, mira en la tienda del juego que todavía te deje comprarla.",
          "Yes. It adds 30 days to the ones you have left, up to the game's purchase limit, and the reward is still 90 Astrite a day. Before paying, check in the game's store that it still lets you buy it."],
      needs: PASS },
    { q: ["¿Cuánto cuesta por UID?", "How much is it with my UID?"],
      a: [`Solo con tu UID, sin contraseña, cuesta ${soles(sub.priceUID)}. Con acceso a tu cuenta, ${soles(sub.priceCuenta)}.`,
          `With just your UID, no password, it's ${soles(sub.priceUID)}. With access to your account, ${soles(sub.priceCuenta)}.`],
      needs: PASS },
    SERVER,
    yape(),
  ],
});
