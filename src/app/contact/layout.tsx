import type { Metadata } from "next";
import { pageMetadata } from "@/lib/seo";

export const metadata: Metadata = pageMetadata({
  title: "Contacto — KidStore",
  description: "Escríbenos por WhatsApp, Discord, Instagram, Facebook o TikTok. Atención de lunes a domingo.",
  path: "/contact",
});

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
