import type { Metadata } from "next";
import { pageMetadata } from "@/lib/seo";

export const metadata: Metadata = pageMetadata({
  title: "Contacto — KidStore",
  description: "Escríbenos por WhatsApp, Discord, Instagram, Facebook o TikTok. Atención de lunes a viernes de 9 a. m. a 11 p. m. y fines de semana de 2 p. m. a 11 p. m.",
  path: "/contact",
});

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
