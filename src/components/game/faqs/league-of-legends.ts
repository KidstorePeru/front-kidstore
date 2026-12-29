import { RP } from "@/data/leagueoflegends";
import { priceOf, yape, type GameFaqs } from "./types";

/** La opción de RP más pequeña que alcanza para una skin de 1.350 RP. */
const SKIN = 1350;
const total = (p: (typeof RP)[number]) => p.units + (p.bonus ?? 0);

export const leagueOfLegendsFaqs = (): GameFaqs => {
  const pack = RP.find((p) => total(p) >= SKIN)!;
  const price = priceOf("league-of-legends", pack.slug), left = total(pack) - SKIN;
  return {
    rp: [
      { q: ["¿Cuánto cuesta una skin de 1.350 RP en soles?", "How much is a 1,350 RP skin in soles?"],
        a: [`Te alcanza con la opción de ${pack.name}, que cuesta ${price}${left ? `. Te sobran ${left} RP` : ""}.`,
            `The ${pack.nameEN} option is enough, at ${price}${left ? `. You'll have ${left} RP left` : ""}.`],
        needs: [`product:${pack.slug}`] },
      { q: ["¿Mi cuenta de Perú es LAN o LAS, y dónde lo veo?", "Is my account from Peru LAN or LAS, and where do I see it?"],
        a: ["Riot recomienda LAN a quien juega entre México y Perú, pero la tuya puede ser LAS. Para verlo, toca el engranaje de abajo a la derecha en la pantalla de inicio de sesión: ahí sale tu región.",
            "Riot recommends LAN if you play between Mexico and Peru, but yours may be LAS. To check, click the cog at the bottom right of the login screen: your region is shown there."] },
      { q: ["¿Por qué necesitan entrar a mi cuenta y no me dan un código?", "Why do you need to sign in to my account instead of giving me a code?"],
        a: ["Porque hacemos la recarga dentro de tu cuenta de Riot. Aquí no vendemos códigos de RP: entramos, cargamos los RP que compraste y no tienes que canjear nada.",
            "Because we do the top-up inside your Riot account. We don't sell RP codes here: we sign in, load the RP you bought and you don't have to redeem anything."] },
      { q: ["¿Es seguro? ¿Qué hago con mi contraseña después?", "Is it safe? What do I do with my password afterwards?"],
        a: ["Envías el acceso solo con el botón seguro del chat de tu pedido: va cifrado, lo ve solo nuestro equipo y se borra al terminar (como máximo en 24 h). No cambiamos contraseñas; si quieres, cambia la tuya después.",
            "You send the access only with the secure button in your order chat: it's encrypted, only our team sees it and it's deleted when the order ends (within 24 h at most). We don't change passwords; you can change yours afterwards if you like."] },
      { q: ["¿Los RP sirven también para Teamfight Tactics en PC?", "Does RP also work for Teamfight Tactics on PC?"],
        a: ["Sí. En PC, League of Legends y Teamfight Tactics comparten los RP. En celular, Teamfight Tactics usa otra moneda: las TFT Coins.",
            "Yes. On PC, League of Legends and Teamfight Tactics share RP. On mobile, Teamfight Tactics uses a different currency: TFT Coins."] },
      yape(),
    ],
  };
};
