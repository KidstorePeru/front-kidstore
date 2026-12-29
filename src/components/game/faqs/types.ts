// Preguntas propias de cada página de juego (las de cómo se compra están en gameBuyConfigs.tsx y en los *BuyClient).
// Se arman en el servidor con los precios de hoy y cada página recibe solo las suyas. Todo va en pares [español, inglés].
// Reglas: 1 o 2 líneas, solo datos confirmados, y lo mismo que dicen /faq, /refunds y /terms, sin prometer nada más.
import { amountText } from "@/lib/money";
import { storeProducts } from "@/lib/storeProducts";

export type L2 = readonly [es: string, en: string];

export interface PageFaq {
  q: L2;
  a: L2;
  /** Tabla corta debajo de la respuesta. */
  table?: { head: L2[]; rows: { needs?: string[]; cells: L2[] }[] };
  /** Lo que nombra («product:ff-110-diamantes», «tab:grupo»): si el panel lo oculta, la pregunta (o la fila) no sale. */
  needs?: string[];
}
/** Las de un juego, por pestaña. */
export type GameFaqs = Record<string, PageFaq[]>;

/** Precio de hoy de un producto, en soles: «S/ 29.90». Los precios nunca se escriben a mano. */
export function priceOf(game: string, slug: string): string {
  const p = storeProducts().find((x) => x.game === game && x.slug === slug);
  if (!p) throw new Error(`No existe ${game}/${slug}`);
  return soles(p.price);
}
export const soles = (n: number) => `S/ ${amountText(n)}`;

/** Va en todos los juegos. Se yapea a la tienda y se sube la captura: no es Yape Gaming ni somos parte de Yape. */
export const yape = (q: L2 = ["¿Puedo pagar con Yape sin usar un código?", "Can I pay with Yape without using a code?"]): PageFaq => ({
  q,
  a: ["Sí. Nos yapeas el monto de tu pedido y subes la captura en la web. No usas Yape Gaming ni canjeas ningún código.",
      "Yes. You send us the amount of your order with Yape and upload the screenshot on the website. You don't use Yape Gaming or redeem any code."],
});

/** La misma, para las páginas de Fortnite, que escriben sus preguntas en su propio componente. */
export const yapeFaq = (EN: boolean) => { const { q, a } = yape(); return { q: q[EN ? 1 : 0], a: a[EN ? 1 : 0] }; };

/** Lo mismo que /faq: qué pasa con un ID mal escrito. */
export const wrongId = (q: L2, id: L2 = ["ID", "ID"]): PageFaq => ({
  q,
  a: [`Escríbenos de inmediato por el chat de tu pedido: si aún no lo entregamos, lo corregimos. Una recarga ya enviada a otro ${id[0]} no se puede recuperar ni devolver, así que revísalo antes de pagar.`,
      `Message us right away in your order chat: if we haven't delivered it yet, we'll correct it. A top-up already sent to another ${id[1]} can't be recovered or refunded, so check it before paying.`],
});
