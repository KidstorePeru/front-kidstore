import type { Metadata } from "next";
import NotFoundClient from "@/components/layout/NotFoundClient";

// Página 404 con la marca de KidStore y su propio título (Next ya la marca como noindex).
export const metadata: Metadata = {
  title: "Página no encontrada — KidStore",
  description: "La página que buscas no existe o el producto ya no está disponible.",
};

export default function NotFound() {
  return <NotFoundClient />;
}
