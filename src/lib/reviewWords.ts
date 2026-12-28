// Reseña sin escribir: frases para tocar según las estrellas. Lo que toca (y lo que escriba) es el comentario que se envía.
import { REVIEW_MAX_COMMENT } from "./orderChat";

/** Lo que puede escribir: el resto queda para las frases que toque. */
export const REVIEW_MAX_TEXT = REVIEW_MAX_COMMENT - 100;

type Mood = "good" | "mid" | "bad";
const WORDS: Record<"ES" | "EN", Record<Mood, string[]>> = {
  ES: {
    good: ["Rápido", "Confiable", "Buena atención", "Fácil de comprar", "Volveré a comprar"],
    mid: ["Confiable", "Buena atención", "Demoró", "Podría ser más fácil"],
    bad: ["Demoró mucho", "Mala atención", "Fue complicado", "No era lo que esperaba"],
  },
  EN: {
    good: ["Fast", "Reliable", "Great support", "Easy to buy", "I'd buy again"],
    mid: ["Reliable", "Good support", "It took a while", "Could be easier"],
    bad: ["It took too long", "Poor support", "It was complicated", "Not what I expected"],
  },
};

export const reviewWords = (rating: number, EN: boolean) => WORDS[EN ? "EN" : "ES"][rating >= 4 ? "good" : rating === 3 ? "mid" : "bad"];

/** «Rápido, confiable y volveré a comprar.» + lo que escribió. */
export function reviewComment(picked: string[], text: string, EN: boolean) {
  const words = picked.map((w, i) => (i && !/^I'/.test(w) ? w[0].toLowerCase() + w.slice(1) : w));
  const last = words.at(-1);
  const said = !last ? "" : `${words.length > 1 ? `${words.slice(0, -1).join(", ")} ${EN ? "and" : "y"} ` : ""}${last}.`;
  return [said, text.trim()].filter(Boolean).join(" ");
}
