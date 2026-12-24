import type { Metadata } from "next";
import AuthRedirect from "@/components/auth/AuthRedirect";

export const metadata: Metadata = { title: "Iniciar sesión — KidStore", robots: { index: false, follow: false } };

export default function LoginPage() {
  return <AuthRedirect view="login" />;
}
