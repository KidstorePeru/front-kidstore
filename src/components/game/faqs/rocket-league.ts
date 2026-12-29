import { yape, type GameFaqs } from "./types";

// Oculto en el panel (dic 2026). Falta que el dueño diga en qué plataforma quedan los Créditos y si la región vuelve a Perú.
export const rocketLeagueFaqs = (): GameFaqs => ({
  creditos: [
    { q: ["¿Veo los Créditos en PS5, Xbox o Switch?", "Will I see the Credits on PS5, Xbox or Switch?"],
      a: ["Los Créditos comprados solo se ven en la plataforma donde se compraron; los objetos que compras con ellos sí pasan a tus plataformas vinculadas. Si juegas en consola, escríbenos antes de comprar.",
          "Purchased Credits only show on the platform where they were bought; the items you buy with them do carry over to your linked platforms. If you play on console, message us before buying."] },
    { q: ["¿Qué puedo comprar con 500 o 1.100 Créditos?", "What can I buy with 500 or 1,100 Credits?"],
      a: ["Con 1.100 te alcanza para el Rocket Pass Premium, que cuesta 1.000 Créditos según Epic. Con 500 puedes comprar objetos de la tienda del juego que cuesten hasta esa cantidad.",
          "1,100 is enough for Rocket Pass Premium, which costs 1,000 Credits according to Epic. With 500 you can buy items from the in-game shop that cost up to that amount."],
      needs: ["product:creditos-500", "product:creditos-1100"] },
    { q: ["¿Se pueden pasar o intercambiar los Créditos?", "Can Credits be transferred or traded?"],
      a: ["No. Rocket League quitó el intercambio entre jugadores en diciembre de 2023, y los Créditos comprados tampoco se pasan a otra plataforma.",
          "No. Rocket League removed player-to-player trading in December 2023, and purchased Credits can't be moved to another platform either."] },
    yape(),
  ],
});
