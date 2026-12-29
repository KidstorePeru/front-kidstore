import { yape, type GameFaqs } from "./types";

const PACKS = ["product:tft-coins-575", "product:tft-coins-1380"];

// Lo que se compra y cuánto cuesta sale de la ayuda de Riot (support.riotgames.com, dic 2026).
export const teamFightTacticsFaqs = (): GameFaqs => ({
  coins: [
    { q: ["¿Las TFT Coins (TC) sirven en PC?", "Do TFT Coins (TC) work on PC?"],
      a: ["No directamente: son la moneda de TFT en celular. En PC se paga con RP y las dos no se combinan. Lo que compras con TFT Coins en el celular sí lo puedes usar en PC con la misma cuenta.",
          "Not directly: they're the TFT currency on mobile. On PC you pay with RP and the two can't be combined. What you buy with TFT Coins on mobile can be used on PC with the same account."] },
    { q: ["¿Qué diferencia hay entre TFT Coins y RP?", "What's the difference between TFT Coins and RP?"],
      a: ["Las TFT Coins se gastan en TFT para celular. Los RP se gastan en PC, en Teamfight Tactics y en League of Legends. Un mismo objeto de TFT cuesta igual en las dos monedas.",
          "You spend TFT Coins in TFT on mobile. You spend RP on PC, in Teamfight Tactics and League of Legends. The same TFT item costs the same in both currencies."] },
    { q: ["¿Qué puedo comprar con 575 o 1.380 TFT Coins?", "What can I buy with 575 or 1,380 TFT Coins?"],
      a: ["Contenido estético de TFT, como estrategas y arenas. Por ejemplo, Riot dice que un estratega de 925 RP en PC cuesta 925 TFT Coins en celular: te alcanza con 1.380, pero no con 575.",
          "Cosmetic TFT content, such as Tacticians and arenas. For example, Riot says a Tactician that costs 925 RP on PC costs 925 TFT Coins on mobile: 1,380 is enough, but 575 isn't."],
      needs: PACKS },
    { q: ["¿Alcanzan para el pase de TFT?", "Are they enough for the TFT pass?"],
      a: ["Con 1.380 sí y con 575 no: Riot vende el Pase+ a 1.295 TFT Coins (diciembre de 2026). El precio lo pone Riot y puede cambiar, así que míralo en el juego antes de comprar.",
          "With 1,380, yes; with 575, no: Riot sells the Pass+ for 1,295 TFT Coins (December 2026). Riot sets the price and it can change, so check it in the game before buying."],
      needs: PACKS },
    { q: ["¿Es seguro dar acceso a mi cuenta?", "Is it safe to give you access to my account?"],
      a: ["Sí. Lo envías solo con el botón seguro del chat de tu pedido: va cifrado, lo ve solo nuestro equipo y se borra al terminar (como máximo en 24 h). No cambiamos contraseñas; si quieres, cambia la tuya después.",
          "Yes. You send it only with the secure button in your order chat: it's encrypted, only our team sees it and it's deleted when the order ends (within 24 h at most). We don't change passwords; you can change yours afterwards if you like."] },
    yape(),
  ],
});
