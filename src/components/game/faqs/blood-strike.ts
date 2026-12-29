import { wrongId, yape, type GameFaqs } from "./types";

export const bloodStrikeFaqs = (): GameFaqs => ({
  oro: [
    // No está confirmado que el celular y la PC compartan cuenta: solo se dice a qué ID llega.
    { q: ["¿Sirve para PC y celular?", "Does it work on PC and mobile?"],
      a: ["Blood Strike está en Android, iPhone, iPad y PC. El Oro llega al ID que escribas: copia el de la cuenta con la que juegas. Si juegas en los dos, revisa que el ID sea el mismo.",
          "Blood Strike is on Android, iPhone, iPad and PC. The Gold goes to the ID you enter: copy the one from the account you play on. If you play on both, check that the ID is the same."] },
    { q: ["¿Puedo recargarle a otra persona?", "Can I top up someone else's account?"],
      a: ["Sí. Escribe su ID de jugador en lugar del tuyo y revísalo con esa persona antes de pagar.",
          "Yes. Enter their Player ID instead of yours and check it with them before paying."] },
    { q: ["¿Venden el Pase Élite o Premium?", "Do you sell the Elite or Premium Pass?"],
      a: ["No, por ahora no vendemos pases de Blood Strike: solo Oro.", "No, we don't sell Blood Strike passes for now: only Gold."] },
    wrongId(["¿Qué pasa si escribo mal mi ID?", "What if I enter my ID wrong?"]),
    yape(),
  ],
});
