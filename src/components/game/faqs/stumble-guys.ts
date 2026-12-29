import { yape, type GameFaqs } from "./types";

// Sin nombrar las Fichas: el juego ya no las tiene (ver data/stumbleguys.ts).
export const stumbleGuysFaqs = (): GameFaqs => ({
  gemas: [
    // El juego está en todas esas plataformas; que la recarga llegue a una cuenta de consola no está confirmado.
    { q: ["¿Sirve en celular, PC y consola?", "Does it work on mobile, PC and console?"],
      a: ["Stumble Guys está en celular, PC, web, Xbox, PlayStation y Nintendo Switch. Las Gemas llegan al ID de usuario que escribas: copia el de la cuenta con la que juegas. Si es de consola, escríbenos antes de comprar.",
          "Stumble Guys is on mobile, PC, web, Xbox, PlayStation and Nintendo Switch. The Gems go to the User ID you enter: copy the one from the account you play on. If it's on console, message us before buying."] },
    { q: ["¿Las Gemas vienen con anuncios o suscripción?", "Do the Gems come with ads or a subscription?"],
      a: ["No. Es una recarga única: la pagas una sola vez, no se renueva y no tienes que ver anuncios para recibirla.",
          "No. It's a one-time top-up: you pay once, it doesn't renew and you don't have to watch ads to get it."] },
    yape(),
  ],
});
