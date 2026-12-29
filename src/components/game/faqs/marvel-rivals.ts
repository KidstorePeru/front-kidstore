import { yape, type GameFaqs } from "./types";

export const marvelRivalsFaqs = (): GameFaqs => ({
  lattices: [
    { q: ["¿Sirve para PS5 y Xbox o solo PC?", "Does it work on PS5 and Xbox or only PC?"],
      a: ["Sirve en PC y en consola. Los Lattices se cargan a tu UID, así que copia el de la cuenta con la que juegas.",
          "It works on PC and console. Lattices are loaded to your UID, so copy the one from the account you play on."] },
    { q: ["¿Para qué sirven los Lattices y en qué se diferencian de las Unidades?", "What are Lattices for and how are they different from Units?"],
      a: ["Los Lattices (celosías) son la moneda de pago: con ellos compras Pases de Batalla y cosméticos. Las Unidades se consiguen cambiando Lattices, 1 por 1, o gratis, en cantidad limitada, con el pase, logros y eventos.",
          "Lattices are the paid currency: you use them to buy Battle Passes and cosmetics. You get Units by exchanging Lattices, 1 to 1, or for free, in limited amounts, from the pass, achievements and events."] },
    yape(),
  ],
});
