import type { Metadata } from "next";
import { categories } from "@/data/categories";
import { pageMetadata } from "@/lib/seo";

interface Props {
  params: Promise<{ slug: string }>;
  children: React.ReactNode;
}

export async function generateMetadata({ params }: Omit<Props, "children">): Promise<Metadata> {
  const { slug } = await params;
  const cat = categories.find((c) => c.slug === slug);
  if (!cat) return { title: "Categoría — KidStore" };
  return pageMetadata({
    title: `${cat.name} — KidStore`,
    description: `Recargas de juegos en soles: ${cat.name}. Paga con Yape, Plin o transferencia.`,
    path: `/category/${cat.slug}`,
    noIndex: true, // sirven para navegar, pero repiten /games: Google no las guarda y sí sigue sus enlaces
  });
}

// Una categoría que no existe va directo a la página 404 ya hecha en el servidor.
export const dynamicParams = false;

export function generateStaticParams() {
  return categories.map((c) => ({ slug: c.slug }));
}

export default function CategoryLayout({ children }: Props) {
  return children;
}
