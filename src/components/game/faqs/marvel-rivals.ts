import { priceOf, yape, type GameFaqs } from "./types";

const PACK = "lattices-1000";

export const marvelRivalsFaqs = (): GameFaqs => ({
  lattices: [
    { q: ["¿Sirve para PS5 y Xbox o solo PC?", "Does it work on PS5 and Xbox or only PC?"],
      a: ["Sirve en PC y en consola. Los Lattices se cargan a tu UID, así que copia el de la cuenta con la que juegas.",
          "It works on PC and console. Lattices are loaded to your UID, so copy the one from the account you play on."] },
    // 990 desde la temporada 1 (marvel.com lo publicó); el de la 11, según varias guías de nov.-dic. de 2026 y el dueño.
    { q: ["¿Cuántos Lattices necesito para el Pase de Batalla?", "How many Lattices do I need for the Battle Pass?"],
      a: [`El Pase de Batalla de lujo cuesta 990 Lattices en la temporada 11 (diciembre de 2026): con 1.000 Lattices (${priceOf("marvel-rivals", PACK)}) te alcanza. Confirma el precio en el juego antes de comprar, porque puede cambiar.`,
          `The Luxury Battle Pass costs 990 Lattices in Season 11 (December 2026): 1,000 Lattices (${priceOf("marvel-rivals", PACK)}) are enough. Check the price in the game before buying, as it can change.`],
      needs: [`product:${PACK}`] },
    { q: ["¿Para qué sirven los Lattices y en qué se diferencian de las Unidades?", "What are Lattices for and how are they different from Units?"],
      a: ["Los Lattices (celosías) son la moneda de pago: con ellos compras Pases de Batalla y cosméticos. Las Unidades se consiguen cambiando Lattices, 1 por 1, o gratis, en cantidad limitada, con el pase, logros y eventos.",
          "Lattices are the paid currency: you use them to buy Battle Passes and cosmetics. You get Units by exchanging Lattices, 1 to 1, or for free, in limited amounts, from the pass, achievements and events."] },
    yape(),
  ],
});
