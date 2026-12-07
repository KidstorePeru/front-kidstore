import type { Metadata } from "next";
import { pageMetadata } from "@/lib/seo";

export const metadata: Metadata = pageMetadata({
  title: "Política de reembolsos — KidStore",
  description: "Cuándo y cómo puedes solicitar un reembolso o una solución en KidStore.",
  path: "/refunds",
});

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
