import type { Metadata } from "next";
import { pageMetadata } from "@/lib/seo";

export const metadata: Metadata = pageMetadata({
  title: "Preguntas frecuentes — KidStore",
  description: "Resolvemos tus dudas sobre entregas, métodos de pago, seguridad y reembolsos de tus recargas de juegos.",
  path: "/faq",
});

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
