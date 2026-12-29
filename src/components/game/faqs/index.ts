// Solo lo usa el servidor (GamePage.tsx): así cada página envía al navegador sus preguntas y no las de todos los juegos.
import { freeFireFaqs } from "./free-fire";
import type { GameFaqs, PageFaq } from "./types";

const FAQS: Record<string, () => GameFaqs> = {
  "free-fire": freeFireFaqs,
};

export const pageFaqs = (game: string, tab: string): PageFaq[] => FAQS[game]?.()[tab] ?? [];
