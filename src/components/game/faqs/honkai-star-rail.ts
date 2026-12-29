import { ESQUIRLAS } from "@/data/honkaistarrail";
import { bonusTable, HOYO_ACCESS } from "./genshin-impact";
import { yape, type GameFaqs } from "./types";

const PASS = ["product:pase-expreso"];

export const honkaiFaqs = (): GameFaqs => ({
  esquirla: [
    { q: ["¿Las Esquirlas Oníricas se cambian por Jade Estelar?", "Can Oneiric Shards be exchanged for Stellar Jade?"],
      a: ["Sí. Recibes Esquirlas Oníricas en tu cuenta y tú las canjeas por Jade Estelar dentro del juego.",
          "Yes. You get Oneiric Shards in your account and you exchange them for Stellar Jade in the game."] },
    { q: ["¿Las cantidades incluyen el bono?", "Do the amounts include the bonus?"],
      a: ["No, el número es la cantidad base y el extra del juego va aparte:", "No, the number is the base amount and the game's extra is separate:"],
      table: bonusTable(ESQUIRLAS) },
    { q: ["¿Dónde veo mi servidor?", "Where do I see my server?"],
      a: ["En la pantalla de inicio de sesión del juego, antes de entrar: ahí sale el servidor elegido. En PlayStation no se elige: depende de la región de tu cuenta. Si no lo ves, escríbenos antes de comprar.",
          "On the game's login screen, before you enter: it shows the selected server. On PlayStation you don't choose it: it depends on your account's region. If you don't see it, message us before buying."] },
    HOYO_ACCESS,
    yape(),
  ],
  pases: [
    { q: ["¿Qué da el pase y cuántos días dura?", "What does the pass give and how long does it last?"],
      a: ["Dura 30 días: recibes 300 Esquirlas Oníricas al activarse y 90 Jades Estelares cada día que entres (2.700 si entras los 30 días). No se renueva solo.",
          "It lasts 30 days: you get 300 Oneiric Shards on activation and 90 Stellar Jade each day you log in (2,700 if you log in all 30 days). It doesn't renew by itself."],
      needs: PASS },
    { q: ["¿Qué pasa si un día no entro?", "What if I don't log in one day?"],
      a: ["Pierdes los 90 Jades Estelares de ese día: lo que no reclamas no se devuelve. El premio se renueva cada día a las 4:00 a. m., hora de tu servidor.",
          "You lose that day's 90 Stellar Jade: what you don't claim isn't given back. The reward resets every day at 4:00 AM, your server's time."],
      needs: PASS },
    { q: ["¿Es lo mismo que el Pase de Batalla?", "Is it the same as the Battle Pass?"],
      a: ["No. Este es el Pase de Suministros del Expreso, de 30 días. El Pase de Batalla no lo vendemos aquí.",
          "No. This is the 30-day Express Supply Pass. We don't sell the Battle Pass here."],
      needs: PASS },
    { q: ["¿Se acumula si ya tengo uno?", "Does it stack if I already have one?"],
      a: ["Sí. Cada compra suma 30 días, siempre que a tu pase actual le queden menos de 179 días.",
          "Yes. Each purchase adds 30 days, as long as your current pass has less than 179 days left."],
      needs: PASS },
    yape(),
  ],
});
