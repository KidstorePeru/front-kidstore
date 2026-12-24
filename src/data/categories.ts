import type { Category } from "@/types";

// El icono de cada categoría está en components/ui/CategoryIcon.tsx.
export const categories: Category[] = [
  { id: "1", name: "MOBAs",         nameEN: "MOBAs",         slug: "moba" },
  { id: "2", name: "Shooters",      nameEN: "Shooters",      slug: "shooter" },
  { id: "3", name: "RPG",           nameEN: "RPG",           slug: "rpg" },
  { id: "4", name: "Battle Royale", nameEN: "Battle Royale", slug: "battle-royale" },
  { id: "5", name: "Suscripciones", nameEN: "Subscriptions", slug: "suscripciones" },
  { id: "6", name: "Estrategia",    nameEN: "Strategy",      slug: "estrategia" },
  { id: "7", name: "Otros",         nameEN: "Others",        slug: "otros" },
];
