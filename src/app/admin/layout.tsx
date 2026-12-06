import type { Metadata } from "next";
import { AdminAuthProvider } from "@/context/AdminAuthContext";

export const metadata: Metadata = {
  title: "Admin — KidStore",
  robots: "noindex, nofollow",
  // Se puede "instalar" en el celular (en iPhone es la única forma de recibir avisos).
  manifest: "/admin.webmanifest",
  appleWebApp: { capable: true, title: "KS Panel", statusBarStyle: "black-translucent" },
};

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <AdminAuthProvider>
      {children}
    </AdminAuthProvider>
  );
}
