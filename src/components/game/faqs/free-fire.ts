import { priceOf, wrongId, yape, type GameFaqs } from "./types";

const price = (slug: string) => priceOf("free-fire", slug);
const YAPE = yape(["¿Puedo pagar con Yape sin usar Yape Gaming ni canjear un código?", "Can I pay with Yape without Yape Gaming or redeeming a code?"]);

export const freeFireFaqs = (): GameFaqs => ({
  diamantes: [
    { q: ["¿Cuánto cuestan 1.000 Diamantes en soles?", "How much are 1,000 Diamonds in soles?"],
      a: [`La opción más cercana es la de 1.166 Diamantes, a ${price("ff-1166-diamantes")}. Es el total que recibes, con el regalo incluido.`,
          `The closest option is 1,166 Diamonds, at ${price("ff-1166-diamantes")}. That's the total you get, bonus included.`],
      needs: ["product:ff-1166-diamantes"] },
    YAPE,
    { q: ["¿Sirve para Free Fire MAX?", "Does it work for Free Fire MAX?"],
      a: ["Sí. Free Fire y Free Fire MAX usan la misma cuenta y el mismo ID: escribe ese.",
          "Yes. Free Fire and Free Fire MAX use the same account and the same ID: enter that one."] },
    { q: ["¿Puedo recargar la cuenta de otra persona?", "Can I top up someone else's account?"],
      a: ["Sí. Escribe su ID de jugador en lugar del tuyo y revísalo con esa persona. Su cuenta también debe ser de la región Latinoamérica.",
          "Yes. Enter their Player ID instead of yours and check it with them. Their account must also be on the Latin America region."] },
    wrongId(["¿Qué pasa si escribo mal mi ID?", "What if I enter my ID wrong?"]),
  ],
  pases: [
    { q: ["¿Cuánto cuesta el Pase Booyah en Perú?", "How much is the Booyah Pass in Peru?"],
      a: [`En KidStore cuesta ${price("ff-pase-booyah")} y lo pagas en soles, con Yape, Plin o transferencia.`,
          `At KidStore it's ${price("ff-pase-booyah")}, paid in soles with Yape, Plin or bank transfer.`],
      needs: ["product:ff-pase-booyah"] },
    { q: ["¿Qué conviene más, la Tarjeta Semanal o comprar Diamantes sueltos?", "Which is better, the Weekly Membership or buying Diamonds?"],
      a: [`La Tarjeta Semanal da 340 Diamantes en 7 días por ${price("ff-tarjeta-semanal")}, pero debes entrar cada día a recogerlos. Los 341 Diamantes sueltos cuestan ${price("ff-341-diamantes")} y llegan todos juntos.`,
          `The Weekly Membership gives 340 Diamonds over 7 days for ${price("ff-tarjeta-semanal")}, but you have to log in every day to collect them. Buying 341 Diamonds costs ${price("ff-341-diamantes")} and they arrive all at once.`],
      needs: ["product:ff-tarjeta-semanal", "product:ff-341-diamantes"] },
    { q: ["¿Qué diferencia hay entre el Pase Booyah y el Premium Plus?", "What's the difference between the Booyah Pass and Premium Plus?"],
      a: ["El Pase Booyah desbloquea las recompensas premium de la temporada y los niveles los subes jugando. El Premium Plus trae lo mismo más 50 niveles al instante; aquí no lo vendemos.",
          "The Booyah Pass unlocks the season's premium rewards and you level up by playing. Premium Plus has the same plus 50 instant levels; we don't sell it here."],
      needs: ["product:ff-pase-booyah"] },
    { q: ["¿Puedo regalar el pase a otro jugador con su ID?", "Can I gift the pass to another player with their ID?"],
      a: ["Sí. Escribe su ID en lugar del tuyo. Su cuenta debe ser de la región Latinoamérica y no tener ya el pase de esta temporada.",
          "Yes. Enter their ID instead of yours. Their account must be on the Latin America region and not already have this season's pass."],
      needs: ["product:ff-pase-booyah"] },
    { q: ["¿Puedo comprar el Pase Booyah y una tarjeta en el mismo pedido?", "Can I buy the Booyah Pass and a membership in the same order?"],
      a: ["Sí. Agrega los dos al carrito y los pagas juntos.", "Yes. Add both to your cart and pay for them together."],
      needs: ["product:ff-pase-booyah"] },
    YAPE,
  ],
});
