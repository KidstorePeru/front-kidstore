"use client";
// /login, /register y /forgot-password: llevan a la página pedida (?next=/ruta; si no, al inicio) con la ventana de acceso encima.
import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { useAuthModal, type ModalView } from "./AuthModal";
import { safeNext } from "./safeNext";

export default function AuthRedirect({ view }: { view: ModalView }) {
  const { openModal } = useAuthModal();
  const { user, loading } = useAuth();
  const router = useRouter();
  useEffect(() => {
    if (loading) return;
    const next = safeNext(new URLSearchParams(window.location.search).get("next"));
    if (!user) openModal(view, new URL(next, window.location.origin).pathname); // con la sesión abierta, directo a la página
    router.replace(next);
  }, [openModal, router, view, user, loading]);
  return (
    <main className="flex min-h-dvh items-center justify-center bg-page">
      <Loader2 size={32} className="animate-spin text-primary" aria-hidden />
    </main>
  );
}
