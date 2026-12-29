import { yape, type GameFaqs } from "./types";

const TRIAL = "product:discord-nitro-boost-3-meses";

export const discordFaqs = (): GameFaqs => ({
  nitro: [
    { q: ["¿Quién puede usar la prueba de Nitro de 3 meses?", "Who can use the 3-month Nitro trial?"],
      a: ["Cuentas de al menos 1 mes que nunca tuvieron una suscripción activa de Nitro. Necesitas un método de pago activo (Discord te cobra 0.99 US$ y te los reembolsa de inmediato). Solo 1 vez por dirección IP o método de pago. El link vale 24 horas.",
          "Accounts at least 1 month old that never had an active Nitro subscription. You need an active payment method (Discord charges US$0.99 and refunds it right away). Only once per IP address or payment method. The link is valid for 24 hours."],
      needs: [TRIAL] },
    { q: ["¿La prueba de 3 meses se renueva sola?", "Does the 3-month trial renew by itself?"],
      a: ["Sí. Al terminar los 3 meses, Discord lo renueva a su precio normal. Si no quieres seguir, cancela antes en Ajustes de Discord.",
          "Yes. When the 3 months end, Discord renews it at its regular price. If you don't want to continue, cancel before then in Discord Settings."],
      needs: [TRIAL] },
    { q: ["¿Es Nitro completo o Nitro Basic?", "Is it full Nitro or Nitro Basic?"],
      a: ["Es Discord Nitro, no Nitro Basic. Una diferencia: con Nitro subes archivos de hasta 1 GB y con Basic, de hasta 50 MB.",
          "It's Discord Nitro, not Nitro Basic. One difference: with Nitro you can upload files up to 1 GB, and with Basic, up to 50 MB."] },
    { q: ["¿Qué opciones piden acceso a mi cuenta y cuáles no?", "Which options need access to my account and which don't?"],
      a: ["Depende de lo que elijas:", "It depends on what you choose:"],
      table: {
        head: [["Opción", "Option"], ["¿Entramos a tu cuenta?", "Do we sign in to your account?"]],
        rows: [
          { needs: [TRIAL], cells: [["Prueba de Nitro de 3 meses", "3-month Nitro trial"], ["No: te enviamos un link y lo activas tú", "No: we send you a link and you activate it"]] },
          { needs: ["product:discord-nitro-boost-mensual"], cells: [["Nitro de 1 mes", "1-month Nitro"], ["Sí, con el acceso que envías por el botón seguro", "Yes, with the access you send with the secure button"]] },
          { needs: ["product:discord-nitro-boost-1-ano"], cells: [["Nitro de 1 año", "1-year Nitro"], ["Sí, con el acceso que envías por el botón seguro", "Yes, with the access you send with the secure button"]] },
          { needs: ["tab:mejoras"], cells: [["Mejoras de servidor", "Server Boosts"], ["No: solo el enlace de invitación de tu servidor", "No: just your server's invite link"]] },
        ],
      } },
    yape(),
  ],
  mejoras: [
    { q: ["¿Qué nivel alcanza mi servidor con 14 mejoras?", "What level does my server reach with 14 boosts?"],
      a: ["El nivel 3, el más alto (el nivel 1 pide 2 mejoras y el nivel 2, 7). Da, por ejemplo, 250 espacios para emojis y archivos de hasta 100 MB para todos los miembros.",
          "Level 3, the highest one (level 1 takes 2 boosts and level 2 takes 7). It gives, for example, 250 emoji slots and uploads of up to 100 MB for every member."] },
    { q: ["¿Se suman a las mejoras que ya tengo?", "Do they add to the boosts I already have?"],
      a: ["Sí. Discord cuenta todas las mejoras de tu servidor juntas. Pasar de 14 no da un nivel 4: las demás sirven para ventajas adicionales.",
          "Yes. Discord counts all your server's boosts together. Going over 14 doesn't give a level 4: the rest are for additional perks."] },
    { q: ["¿Qué pasa si una mejora se cae antes de tiempo?", "What if a boost drops early?"],
      a: ["Si una mejora se cae antes de terminar tu plan, escríbenos en tu pedido y la reponemos gratis.",
          "If a boost drops before your plan ends, message us in your order and we'll replace it for free."] },
    { q: ["¿Qué pasa cuando termina el plan?", "What happens when the plan ends?"],
      a: ["Terminan las 14 mejoras. Si tu servidor baja de nivel, conserva casi todas sus ventajas 72 horas más y luego se desactivan hasta recuperar el nivel. El enlace personalizado se pierde a los 30 días.",
          "The 14 boosts end. If your server drops a level, it keeps almost all its perks for 72 more hours and then they turn off until it gets the level back. The custom invite link is lost after 30 days."] },
    yape(),
  ],
});
