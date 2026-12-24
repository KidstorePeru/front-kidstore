import type { Metadata } from "next";
import AuthRedirect from "@/components/auth/AuthRedirect";

export const metadata: Metadata = { title: "Crear cuenta — KidStore", robots: { index: false, follow: false } };

export default function RegisterPage() {
  return <AuthRedirect view="register" />;
}
