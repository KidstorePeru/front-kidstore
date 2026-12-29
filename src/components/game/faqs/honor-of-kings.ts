import { TOKENS } from "@/data/honorofkings";
import { robuxNumber } from "@/data/roblox";
import { wrongId, yape, type GameFaqs, type L2 } from "./types";

const num = (n: number): L2 => [robuxNumber(n, false), robuxNumber(n, true)];

export const honorOfKingsFaqs = (): GameFaqs => ({
  tokens: [
    { q: ["¿Cuántos Tokens de regalo trae cada cantidad?", "How many bonus Tokens does each amount include?"],
      a: ["Estas cantidades traen Tokens (fichas) extra de regalo. Las demás no traen.", "These amounts come with extra bonus Tokens. The others don't."],
      table: {
        head: [["Compras", "You buy"], ["De regalo", "Bonus"], ["Recibes en total", "You get in total"]],
        rows: TOKENS.flatMap((p) => (p.bonus ? [{ needs: [`product:${p.slug}`], cells: [[p.name, p.nameEN], num(p.bonus), num(p.tokens + p.bonus)] as L2[] }] : [])),
      } },
    { q: ["¿Sirve para la versión global y no para la china?", "Is it for the global version and not the Chinese one?"],
      a: ["Es para cuentas de la región Global. Si juegas la versión china o no estás seguro de cuál tienes, escríbenos con tu ID antes de comprar.",
          "It's for accounts on the Global region. If you play the Chinese version or aren't sure which one you have, message us with your Player ID before buying."] },
    wrongId(["¿Qué pasa si escribo mal mi ID?", "What if I enter my ID wrong?"]),
    { q: ["¿Venden el pase semanal?", "Do you sell the weekly pass?"],
      a: ["No, por ahora no. De Honor of Kings solo vendemos Tokens (fichas).", "No, not for now. For Honor of Kings we only sell Tokens."] },
    yape(),
  ],
});
