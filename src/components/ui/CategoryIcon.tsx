import { ChessKnight, Crosshair, Gamepad2, Star, Swords, Trophy, WandSparkles, type LucideIcon } from "lucide-react";

const ICON: Record<string, LucideIcon> = {
  moba: Swords, shooter: Crosshair, rpg: WandSparkles, "battle-royale": Trophy, suscripciones: Star, estrategia: ChessKnight,
};

/** Icono de una categoría de juegos (en vez de los emojis, que cambian según el celular). */
export default function CategoryIcon({ slug, size = 16, className }: { slug: string; size?: number; className?: string }) {
  const Icon = ICON[slug] ?? Gamepad2;
  return <Icon size={size} className={className} aria-hidden />;
}
