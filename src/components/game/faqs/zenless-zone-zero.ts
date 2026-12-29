import { HOYO_ACCESS } from "./genshin-impact";
import { yape, type GameFaqs } from "./types";

const PASS = ["product:inter-knot-membership"];

// Sin «300 + 30»: el juego no publica cuánto extra dan las compras siguientes.
export const zenlessFaqs = (): GameFaqs => ({
  fotogramas: [
    { q: ["¿Cómo sé si mi cuenta es del servidor América?", "How do I know if my account is on the America server?"],
      a: ["En la pantalla de inicio de sesión, antes de entrar: el servidor elegido debe ser América. En PlayStation no se elige: depende de la región de tu cuenta. Si no lo ves o es otro, escríbenos antes de comprar.",
          "On the login screen, before you enter: the selected server must be America. On PlayStation you don't choose it: it depends on your account's region. If you don't see it or it's a different one, message us before buying."] },
    { q: ["¿Los Fotogramas se cambian por Películas (Policromos)?", "Can Monochrome be exchanged for Polychrome?"],
      a: ["Sí. Recibes Fotogramas en tu cuenta y tú los canjeas por Películas dentro del juego.",
          "Yes. You get Monochrome in your account and you exchange it for Polychrome in the game."] },
    { q: ["¿Las cantidades incluyen el bono?", "Do the amounts include the bonus?"],
      a: ["No, el número es la cantidad base. El doble de la primera compra se suma aparte: en la de 300, recibes 300 + 300.",
          "No, the number is the base amount. The first-purchase double is added on top: with the 300 pack, you get 300 + 300."],
      needs: ["product:fotogramas-300"] },
    HOYO_ACCESS,
    yape(),
  ],
  pases: [
    { q: ["¿Qué incluye y cuántos días dura?", "What does it include and how long does it last?"],
      a: ["Dura 30 días: recibes 300 Fotogramas al activarse y 90 Películas (Policromos) cada día que entres. No se renueva sola.",
          "It lasts 30 days: you get 300 Monochrome on activation and 90 Polychrome each day you log in. It doesn't renew by itself."],
      needs: PASS },
    { q: ["¿Tengo que entrar todos los días?", "Do I have to log in every day?"],
      a: ["Sí, para recibirlo todo: las 90 Películas son por cada día que entras al juego.",
          "Yes, to get everything: the 90 Polychrome are for each day you log in to the game."],
      needs: PASS },
    { q: ["¿Es lo mismo que el Pase de Batalla?", "Is it the same as the Battle Pass?"],
      a: ["No. Esta es la Inter-Knot Membership (Suscripción proxy), de 30 días. El Pase de Batalla no lo vendemos aquí.",
          "No. This is the 30-day Inter-Knot Membership. We don't sell the Battle Pass here."],
      needs: PASS },
    { q: ["¿Funciona en otros servidores?", "Does it work on other servers?"],
      a: ["No. Solo la activamos en cuentas del servidor América.", "No. We only activate it on America server accounts."],
      needs: PASS },
    yape(),
  ],
});
