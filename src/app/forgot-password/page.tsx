import type { Metadata } from "next";
import AuthRedirect from "@/components/auth/AuthRedirect";

export const metadata: Metadata = { title: "Recuperar contraseña — KidStore", robots: { index: false, follow: false } };

export default function ForgotPage() {
  return <AuthRedirect view="forgot" />;
}
