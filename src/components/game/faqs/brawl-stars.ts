import { priceOf, yape, type GameFaqs } from "./types";

const price = (slug: string) => priceOf("brawl-stars", slug);

export const brawlStarsFaqs = (): GameFaqs => ({
  gemas: [
    yape(["¿Puedo pagar Gemas de Brawl Stars con Yape?", "Can I pay for Brawl Stars Gems with Yape?"]),
    { q: ["¿Se puede recargar solo con mi ID o tag de jugador?", "Can you top up with just my ID or player tag?"],
      a: ["No. Con el tag no podemos cargar nada: necesitamos el correo de tu Supercell ID y el código que te llegue cuando entremos. No te pedimos ninguna contraseña.",
          "No. We can't load anything with your tag: we need your Supercell ID email and the code you get when we sign in. We don't ask for any password."] },
    { q: ["¿Es seguro darles el código de Supercell ID?", "Is it safe to give you my Supercell ID code?"],
      a: ["Sí. Lo usamos solo para entrar y cargar tu compra. Dánoslo únicamente en el chat de tu pedido. Tu correo va cifrado con el botón seguro, solo lo ve nuestro equipo y se borra al terminar (como máximo en 24 h).",
          "Yes. We use it only to sign in and load your purchase. Give it to us only in your order chat. Your email is encrypted with the secure button, only our team sees it and it's deleted when the order ends (within 24 h at most)."] },
    { q: ["¿Cuánto cuestan 2.000 Gemas en soles?", "How much are 2,000 Gems in soles?"],
      a: [`En KidStore, 2.000 Gemas cuestan ${price("brawl-2000-gemas")}. Las pagas en soles, con Yape, Plin o transferencia.`,
          `At KidStore, 2,000 Gems cost ${price("brawl-2000-gemas")}, paid in soles with Yape, Plin or bank transfer.`],
      needs: ["product:brawl-2000-gemas"] },
    // Qué pasa con la sesión abierta no está confirmado: se dice lo mismo que en el chat del pedido.
    { q: ["¿Puedo seguir jugando mientras recargan?", "Can I keep playing while you top up?"],
      a: ["No. Desde que nos envías tu correo, no inicies sesión en Brawl Stars hasta que te avisemos que terminamos.",
          "No. Once you send us your email, don't log in to Brawl Stars until we tell you we're done."] },
  ],
  pases: [
    { q: ["¿Qué trae el Brawl Pass y qué agrega el Plus?", "What's in the Brawl Pass and what does Plus add?"],
      a: ["El Brawl Pass da más recompensas que el camino gratis: monedas, puntos de fuerza, créditos, Gemas y llaves para elegir recursos, skins o Brawlers. El Plus incluye todo eso, con más llaves y Gemas. El contenido puede cambiar cada temporada.",
          "Brawl Pass gives more rewards than the free track: coins, power points, credits, Gems and keys to choose resources, skins or Brawlers. Plus includes all of that, with more keys and Gems. The contents can change every season."],
      needs: ["product:brawl-pass", "product:brawl-pass-plus"] },
    { q: ["¿Qué es el Brawl Cup - Pro Pass?", "What is the Brawl Cup - Pro Pass?"],
      a: ["Es el Pro Pass: un pase aparte del Brawl Pass, que avanza ganando partidas Competitivas. La tienda de Supercell pide 5.000 trofeos o más para comprarlo: si tienes menos, escríbenos antes de pagar.",
          "It's the Pro Pass: a separate pass from the Brawl Pass that progresses by winning Ranked matches. Supercell's store requires 5,000 trophies or more to buy it: if you have fewer, message us before paying."],
      needs: ["product:brawl-cup-pro-pass"] },
    { ...yape(["¿Puedo comprar el Brawl Pass con Yape?", "Can I buy the Brawl Pass with Yape?"]), needs: ["product:brawl-pass"] },
    { q: ["¿Puedo pasar del Brawl Pass al Plus después?", "Can I upgrade from Brawl Pass to Plus later?"],
      a: ["En el juego existe una mejora aparte para eso, pero aquí no la vendemos. Si quieres el Plus, elígelo desde el inicio: ya incluye todo lo del Brawl Pass.",
          "The game has a separate upgrade for that, but we don't sell it here. If you want Plus, choose it from the start: it already includes everything in Brawl Pass."],
      needs: ["product:brawl-pass", "product:brawl-pass-plus"] },
    { q: ["¿Cuánto dura la temporada?", "How long is the season?"],
      a: ["La del Brawl Pass cambia cada mes, el primer jueves. El Pro Pass tiene su propia temporada, con otras fechas. Mira en el juego cuántos días le quedan a la tuya antes de comprar.",
          "The Brawl Pass season changes every month, on the first Thursday. The Pro Pass has its own season, with different dates. Check in the game how many days are left before buying."],
      needs: ["product:brawl-pass", "product:brawl-cup-pro-pass"] },
  ],
});
