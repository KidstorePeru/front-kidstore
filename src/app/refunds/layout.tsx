import type { Metadata } from "next";
import { VisibilityFromServer } from "@/context/VisibilityContext";
import { pageMetadata } from "@/lib/seo";
import { siteConfig } from "@/lib/siteConfig";

export const metadata: Metadata = pageMetadata({
  title: "Política de reembolsos — KidStore",
  description: "Cuándo y cómo puedes solicitar un reembolso o una solución en KidStore.",
  path: "/refunds",
});

// Lo de un juego oculto en el panel (Monedas de TikTok) tampoco sale en esta página.
export default async function Layout({ children }: { children: React.ReactNode }) {
  return <VisibilityFromServer initial={await siteConfig()}>{children}</VisibilityFromServer>;
}
