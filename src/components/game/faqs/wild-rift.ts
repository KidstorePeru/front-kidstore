import { priceOf, yape, type GameFaqs, type L2 } from "./types";

const price = (slug: string) => priceOf("wild-rift", slug);
const same = (text: string): L2 => [text, text];
const GIFT = "product:regalo-estelacornio", BLESSING = "product:bendicion-celestial";

// Los dos paquetes son los Bonos Estelares de Riot: duran 30 días y Riot no menciona ninguna skin.
export const wildRiftFaqs = (): GameFaqs => ({
  cores: [
    { q: ["¿Wild Cores y Núcleos Salvajes son lo mismo?", "Are Wild Cores and «Núcleos Salvajes» the same?"],
      a: ["Sí, es la misma moneda de Wild Rift. En Latinoamérica Riot la llama Wild Cores y en España, Núcleos Salvajes.",
          "Yes, it's the same Wild Rift currency. Riot calls it Wild Cores in Latin America and «Núcleos Salvajes» in Spain."] },
    { q: ["¿Los Wild Cores sirven en League of Legends de PC?", "Do Wild Cores work in League of Legends on PC?"],
      a: ["No. Los Wild Cores son la moneda de Wild Rift. League of Legends en PC usa otra: los RP.",
          "No. Wild Cores are Wild Rift's currency. League of Legends on PC uses a different one: RP."] },
    { q: ["¿Mi cuenta de Wild Rift es LAN o LAS?", "Is my Wild Rift account LAN or LAS?"],
      a: ["Ninguna de las dos: LAN y LAS son servidores de League of Legends en PC. En Wild Rift recargamos cuentas de la región Latinoamérica; si no sabes de qué región es la tuya, escríbenos antes de comprar.",
          "Neither: LAN and LAS are League of Legends servers on PC. For Wild Rift we top up accounts from the Latin America region; if you don't know which region yours is from, message us before buying."] },
    { q: ["¿Es seguro dar acceso a mi cuenta?", "Is it safe to give you access to my account?"],
      a: ["Sí. Lo envías solo con el botón seguro del chat de tu pedido: va cifrado, lo ve solo nuestro equipo y se borra al terminar (como máximo en 24 h). No cambiamos contraseñas; si quieres, cambia la tuya después.",
          "Yes. You send it only with the secure button in your order chat: it's encrypted, only our team sees it and it's deleted when the order ends (within 24 h at most). We don't change passwords; you can change yours afterwards if you like."] },
    yape(["¿Puedo pagar con Yape sin usar Yape Gaming?", "Can I pay with Yape without Yape Gaming?"]),
  ],
  bundles: [
    { q: ["¿Qué trae la Bendición Celestial y cuántos días dura?", "What's in Celestial Blessing and how many days does it last?"],
      a: ["Dura 30 días. Trae un regalo al comprarla, recompensas diarias por entrar, 10 % de descuento en campeones, 50 % más de experiencia, 10 pruebas de aspectos (ARAM y URF), adornos exclusivos y 2 cofres extra por semana que compras en el juego.",
          "It lasts 30 days. It has a gift on purchase, daily login rewards, 10% off champions, 50% more XP, 10 skin trials (ARAM and URF), exclusive decorations and 2 extra chests per week you can buy in the game."],
      needs: [BLESSING] },
    { q: ["¿Qué trae el Regalo de Estelacornio y cuántos días dura?", "What's in Stellacorn's Gift and how many days does it last?"],
      a: ["Dura 30 días. Trae un regalo al comprarlo, recompensas diarias por entrar, 10 % de descuento en campeones y 1 cofre extra por semana que puedes comprar en el juego.",
          "It lasts 30 days. It has a gift on purchase, daily login rewards, 10% off champions and 1 extra chest per week you can buy in the game."],
      needs: [GIFT] },
    { q: ["¿Cuál es la diferencia entre los dos?", "What's the difference between the two?"],
      a: ["Los dos duran 30 días y dan un regalo al comprarlos, recompensas diarias por entrar y 10 % de descuento en campeones. Esto es lo que cambia:",
          "Both last 30 days and give a gift on purchase, daily login rewards and 10% off champions. This is what changes:"],
      table: {
        head: [["Qué cambia", "What changes"], ["Regalo de Estelacornio", "Stellacorn's Gift"], ["Bendición Celestial", "Celestial Blessing"]],
        rows: [
          { cells: [["Precio", "Price"], same(price("regalo-estelacornio")), same(price("bendicion-celestial"))] },
          { cells: [["Cofres extra que puedes comprar", "Extra chests you can buy"], ["1 por semana", "1 per week"], ["2 por semana", "2 per week"]] },
          { cells: [["Experiencia por partida", "XP per match"], ["Normal", "Regular"], ["50 % más", "50% more"]] },
          { cells: [["Pruebas de aspectos y adornos", "Skin trials and decorations"], ["No", "No"], ["10 pruebas (ARAM y URF, hasta 2 al día) y adornos exclusivos", "10 trials (ARAM and URF, up to 2 a day) and exclusive decorations"]] },
        ],
      },
      needs: [GIFT, BLESSING] },
    { q: ["¿Conviene más que comprar Wild Cores?", "Is it better than buying Wild Cores?"],
      a: ["Depende de cómo juegas. Los Wild Cores los gastas en lo que elijas de la tienda del juego. Un paquete reparte recompensas por entrar cada día durante 30 días: conviene si juegas a diario.",
          "It depends on how you play. You spend Wild Cores on whatever you choose in the in-game store. A bundle gives rewards for logging in every day for 30 days: it's worth it if you play daily."],
      needs: ["tab:cores"] },
    { q: ["¿Puedo comprarlo si ya tengo uno activo?", "Can I buy it if I already have one active?"],
      a: ["Sí. Riot permite comprarlos por adelantado, hasta 360 días. También puedes tener los dos a la vez: los cofres extra se suman, pero el 10 % de descuento en campeones no.",
          "Yes. Riot lets you buy them in advance, up to 360 days. You can also have both at once: the extra chests add up, but the 10% champion discount doesn't."],
      needs: [GIFT, BLESSING] },
    yape(),
  ],
});
