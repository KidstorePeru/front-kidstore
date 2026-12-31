import type { Metadata, Viewport } from "next";
import { AdminAuthProvider } from "@/context/AdminAuthContext";

export const metadata: Metadata = {
  title: "Admin — KidStore",
  robots: "noindex, nofollow",
  // Se puede "instalar" en el celular (en iPhone es la única forma de recibir avisos).
  manifest: "/admin.webmanifest",
  // En /brand y no como archivo de esta carpeta: todo lo de /admin pide sesión, y el iPhone baja el icono sin ella.
  icons: { icon: { url: "/icon.png", type: "image/png", sizes: "512x512" }, apple: { url: "/brand/panel-apple-180.png", sizes: "180x180" } },
  appleWebApp: { capable: true, title: "KS Panel", statusBarStyle: "default" },
};

// Instalado como app, la página llega hasta los bordes del iPhone: así se sabe cuánto ocupa la franja de gestos (--safe-b).
export const viewport: Viewport = { viewportFit: "cover" };

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <AdminAuthProvider>
      {children}
    </AdminAuthProvider>
  );
}
