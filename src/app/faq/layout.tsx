import type { Metadata } from "next";
import { VisibilityFromServer } from "@/context/VisibilityContext";
import { pageMetadata } from "@/lib/seo";
import { siteConfig } from "@/lib/siteConfig";

export const metadata: Metadata = pageMetadata({
  title: "Preguntas frecuentes — KidStore",
  description: "Resolvemos tus dudas sobre entregas, métodos de pago, seguridad y reembolsos de tus recargas de juegos.",
  path: "/faq",
});

export default async function Layout({ children }: { children: React.ReactNode }) {
  return <VisibilityFromServer initial={await siteConfig()}>{children}</VisibilityFromServer>;
}
