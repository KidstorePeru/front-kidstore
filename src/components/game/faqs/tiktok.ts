import { yape, type GameFaqs } from "./types";

// Lo mismo que se acepta en la ficha y que dicen /terms y /refunds. Los pasos del celular se probaron en un iPhone, no en Android.
export const tiktokFaqs = (): GameFaqs => ({
  monedas: [
    { q: ["¿Me piden mi contraseña de TikTok?", "Do you ask for my TikTok password?"],
      a: ["No, nunca. Apruebas desde tu app y eso abre una sesión en tu cuenta para cargar las Monedas. Si TikTok te manda un código, lo escribes solo en la página de tu pedido. Al terminar cerramos la sesión.",
          "No, never. You approve from your app and that opens a session on your account to load the Coins. If TikTok sends you a code, you type it only on your order page. We close the session when we're done."] },
    { q: ["¿Puedo hacerlo con un solo celular?", "Can I do it with a single phone?"],
      a: ["Sí. En la página de tu pedido te sale el botón «Aprobar en TikTok», que abre tu app. Si no se abre, ahí mismo tienes un QR para guardarlo y elegirlo desde TikTok. Si abres tu pedido en una computadora, lo escaneas de la pantalla.",
          "Yes. Your order page shows an “Approve on TikTok” button that opens your app. If it doesn't open, there's a QR you can save and choose from TikTok. If you open your order on a computer, scan it from the screen."] },
    { q: ["¿Cuánto demora la recarga de Monedas?", "How long does the Coins top-up take?"],
      a: ["La coordinamos contigo en nuestro horario de atención, después de confirmar tu pago. Ten tu celular a la mano: tienes menos de 2 minutos para aprobar y, si se pasa, te enviamos otro. Si ahora no puedes, tu pedido te espera.",
          "We arrange it with you during our business hours, after confirming your payment. Keep your phone at hand: you have less than 2 minutes to approve and, if time runs out, we send another. If you can't now, your order waits for you."] },
    { q: ["¿Y si TikTok limita mis Monedas o mi cuenta?", "What if TikTok limits my Coins or my account?"],
      a: ["Puede pasar: sus reglas no permiten este tipo de recarga y TikTok no tiene relación con KidStore. Si es por nuestra recarga, escríbenos por el chat de tu pedido y te devolvemos lo que pagaste.",
          "It can happen: its rules don't allow this kind of top-up and TikTok has no relationship with KidStore. If it's because of our top-up, message us in your order chat and we refund what you paid."] },
    { q: ["¿Puedo comprar Monedas si soy menor de edad?", "Can I buy Coins if I'm under 18?"],
      a: ["No. TikTok pide tener 18 años o más para comprar Monedas. Además, la cuenta debe ser tuya y de Perú.",
          "No. TikTok requires you to be 18 or older to buy Coins. The account must also be yours and from Peru."] },
    yape(["¿Puedo pagar Monedas de TikTok con Yape?", "Can I pay for TikTok Coins with Yape?"]),
  ],
});
