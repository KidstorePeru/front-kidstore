import { priceOf, yape, type GameFaqs, type PageFaq } from "./types";

const price = (slug: string) => priceOf("mobile-legends", slug);
/** Va en las dos pestañas. */
const PERU: PageFaq = {
  q: ["¿Sirve para mi cuenta creada en Perú?", "Does it work for my account created in Peru?"],
  a: ["Sí. Las cuentas creadas en Perú aceptan esta recarga, que es para la región Global. Algunas cuentas de otras regiones no la aceptan: si la tuya es de otra región o no estás seguro, escríbenos con tu ID y tu Zone ID antes de comprar.",
      "Yes. Accounts created in Peru accept this top-up, which is for the Global region. Some accounts from other regions don't: if yours is from another region or you're not sure, message us with your User ID and Zone ID before buying."],
};

export const mobileLegendsFaqs = (): GameFaqs => ({
  diamantes: [
    PERU,
    yape(["¿Puedo pagar con Yape sin usar Yape Gaming?", "Can I pay with Yape without using Yape Gaming?"]),
    { q: ["¿Puedo recargar a un amigo con su ID y Zone ID?", "Can I top up a friend with their User ID and Zone ID?"],
      a: ["Sí. Escribe su ID y su Zone ID en lugar de los tuyos y revísalos con esa persona antes de pagar: una recarga enviada a otra cuenta no se puede recuperar.",
          "Yes. Enter their User ID and Zone ID instead of yours and check them with that person before paying: a top-up sent to another account can't be recovered."] },
  ],
  pases: [
    PERU,
    { q: ["¿Qué pasa si un día no entro al juego?", "What if I don't log in one day?"],
      a: ["Los 20 Diamantes diarios se dan por cada día que entras. Para recibir los 220, entra al juego los 7 días.",
          "The 20 daily Diamonds are given for each day you log in. To get all 220, log in on all 7 days."],
      needs: ["product:ml-pase-semanal"] },
    { q: ["¿Qué conviene más, el Pase Semanal o 257 Diamantes?", "Which is better, the Weekly Pass or 257 Diamonds?"],
      a: [`El Pase Semanal da 220 Diamantes por ${price("ml-pase-semanal")}, pero poco a poco: 80 al activarse y 20 cada día que entres, por 7 días. Los 257 Diamantes cuestan ${price("ml-257-diamantes")} y llegan todos juntos.`,
          `The Weekly Pass gives 220 Diamonds for ${price("ml-pase-semanal")}, but little by little: 80 on activation and 20 each day you log in, for 7 days. 257 Diamonds cost ${price("ml-257-diamantes")} and arrive all at once.`],
      needs: ["product:ml-pase-semanal", "tab:diamantes", "product:ml-257-diamantes"] },
    { q: ["¿Venden el Pase Crepuscular (Twilight Pass)?", "Do you sell the Twilight Pass?"],
      a: ["No, por ahora no lo vendemos. El único pase de Mobile Legends que tenemos es el Pase Semanal de Diamantes.",
          "No, we don't sell it for now. The only Mobile Legends pass we have is the Weekly Diamond Pass."],
      needs: ["product:ml-pase-semanal"] },
    yape(),
  ],
});
