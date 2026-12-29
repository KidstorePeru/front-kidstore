import { POKECOINS } from "@/data/pokemongo";
import { robuxNumber } from "@/data/roblox";
import { priceOf, yape, type GameFaqs, type L2 } from "./types";

const price = (slug: string) => priceOf("pokemon-go", slug);
const num = (n: number): L2 => [robuxNumber(n, false), robuxNumber(n, true)];

/** Las que traen bono, leídas de lo que ya dice «Recibes» («1,300 + 100 bonus PokéCoins»). */
const BONUS = POKECOINS.flatMap((p) => {
  const [coins, bonus] = (p.amountEN?.match(/\d[\d,]*/g) ?? []).map((n) => Number(n.replace(/,/g, "")));
  return bonus ? [{ needs: [`product:${p.slug}`], cells: [[p.name, p.nameEN], num(bonus), num(coins + bonus)] as L2[] }] : [];
});

export const pokemonGoFaqs = (): GameFaqs => ({
  coins: [
    { q: ["¿Cuántas Pokémonedas de bono trae cada cantidad?", "How many bonus PokéCoins does each amount include?"],
      a: ["Estas cantidades traen Pokémonedas extra. Las demás no traen bono.", "These amounts come with extra PokéCoins. The others have no bonus."],
      table: { head: [["Compras", "You buy"], ["Bono", "Bonus"], ["Recibes en total", "You get in total"]], rows: BONUS } },
    { q: ["¿Tengo que dejar de jugar mientras recargan?", "Do I have to stop playing while you top up?"],
      a: ["Sí, un rato. Desde que nos envías el acceso, no inicies sesión en Pokémon GO ni cambies tu contraseña hasta que te avisemos.",
          "Yes, for a while. Once you send us the access, don't log in to Pokémon GO or change your password until we tell you."] },
    { q: ["¿Puedo entrar con Apple o Niantic?", "Can I sign in with Apple or Niantic?"],
      a: ["No. Solo entramos con Central de Entrenadores Pokémon, Facebook o Google. Si usas Apple, escríbenos antes de comprar.",
          "No. We only sign in with Pokémon Trainer Central (formerly Trainer Club), Facebook or Google. If you use Apple, message us before buying."] },
    { q: ["¿Las monedas sirven en Android y iPhone?", "Do the coins work on Android and iPhone?"],
      a: ["Sí. Las Pokémonedas llegan a tu cuenta de Pokémon GO, no a un celular en particular: entra con esa misma cuenta y ahí las tienes.",
          "Yes. PokéCoins go to your Pokémon GO account, not to a particular phone: sign in with that same account and you'll have them."] },
    yape(["¿Puedo pagar las Pokémonedas con Yape?", "Can I pay for PokéCoins with Yape?"]),
  ],
  pases: [
    { q: ["¿De qué mes o evento es el pase y hasta cuándo sirve?", "Which month or event is the pass for, and how long does it last?"],
      a: ["Es el pase del mes: cada mes hay uno nuevo, y sus fechas salen en las noticias de pokemongo.com. Míralas antes de comprar. Si el del mes está por terminar o buscas uno de evento, escríbenos primero.",
          "It's the monthly pass: there's a new one every month, and its dates are in the news on pokemongo.com. Check them before buying. If this month's pass is about to end or you want an event pass, message us first."],
      needs: ["product:pase-go-deluxe"] },
    { q: ["¿Qué cambia con + 10 niveles?", "What changes with + 10 levels?"],
      a: [`Es el mismo Pase de GO Deluxe, pero suma los puntos de GO para subir 10 niveles del pase (no de tu cuenta de Entrenador). Cuesta ${price("pase-go-deluxe-plus")}; el normal, ${price("pase-go-deluxe")}. Elige solo uno de los dos: cada pase se compra una sola vez.`,
          `It's the same GO Deluxe Pass, but it adds the GO Points to move up 10 pass levels (not levels on your Trainer account). It costs ${price("pase-go-deluxe-plus")}; the regular one, ${price("pase-go-deluxe")}. Choose only one: each pass can only be bought once.`],
      needs: ["product:pase-go-deluxe", "product:pase-go-deluxe-plus"] },
    { q: ["¿Recibo las recompensas de los niveles que ya pasé?", "Do I get the rewards from levels I already passed?"],
      a: ["Sí. Con el Deluxe activado puedes recoger también las de los niveles que ya desbloqueaste. No lo dejes para después: caducan dos días después de que termina el pase.",
          "Yes. Once the Deluxe is active you can also collect the ones from levels you already unlocked. Don't leave it for later: they expire two days after the pass ends."],
      needs: ["product:pase-go-deluxe"] },
    { q: ["¿Qué trae el Paquete de iniciación y quién puede comprarlo?", "What's in the Starter Pack and who can buy it?"],
      a: ["Trae 30 Pokébolas, 3 Pases de Combate Premium, 3 Superincubadoras y 3 Huevos Suerte. Se compra una sola vez: si tu cuenta ya lo tuvo, no lo pidas. Si no estás seguro de que tu cuenta pueda tenerlo, escríbenos antes.",
          "It has 30 Poké Balls, 3 Premium Battle Passes, 3 Super Incubators and 3 Lucky Eggs. It can only be bought once: if your account already had it, don't order it. If you're not sure your account can get it, message us first."],
      needs: ["product:pase-iniciacion"] },
    yape(["¿Puedo pagar el pase con Yape?", "Can I pay for the pass with Yape?"]),
  ],
});
