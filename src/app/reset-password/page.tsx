"use client";
// Nueva contraseña cuando la página se recargó antes de guardarla (lo normal es hacerlo en la ventana de acceso). El correo ya
// se comprobó con su código; ese permiso vive en esta pestaña.
import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CheckCircle2, Clock, Loader2 } from "lucide-react";
import NewPasswordForm, { pendingReset } from "@/components/auth/NewPasswordForm";
import { usePreferences } from "@/context/PreferencesContext";
import { SeasonSky } from "@/seasons/decor";

export default function ResetPasswordPage() {
  const router = useRouter();
  const EN = usePreferences().lang === "EN";
  const [reset, setReset] = useState<{ email: string; token: string } | null>(null);
  const [state, setState] = useState<"form" | "expired" | "in" | "out">("form");

  useEffect(() => {
    const found = pendingReset();
    // eslint-disable-next-line react-hooks/set-state-in-effect -- sessionStorage solo existe en el navegador
    if (found) setReset(found);
    else router.replace("/forgot-password");
  }, [router]);

  if (!reset) return (
    <main className="flex min-h-dvh items-center justify-center bg-page"><Loader2 size={32} className="animate-spin text-primary" aria-hidden /></main>
  );
  return (
    <main className="season-band relative flex min-h-dvh flex-col items-center justify-center bg-page px-4 py-10">
      <SeasonSky variant="auth" />
      <Link href="/" className="mb-7"><Image src="/brand/kidstore-imagotipo.png" alt="KidStore" width={161} height={42} className="h-[42px] w-auto" /></Link>
      <div className="panel w-full max-w-[440px] p-6 sm:p-8">
        {state === "form" ? (
          <>
            <h1 className="text-2xl font-bold text-ink">{EN ? "Your new password" : "Tu nueva contraseña"}</h1>
            <p className="mb-6 mt-1.5 text-[15px] text-muted">{EN ? "For " : "Para "}<strong className="[overflow-wrap:anywhere] text-ink">{reset.email}</strong></p>
            <NewPasswordForm EN={EN} email={reset.email} token={reset.token} onExpired={() => setState("expired")} onDone={(ok) => setState(ok ? "in" : "out")} />
          </>
        ) : state === "expired" ? (
          <>
            <Clock size={34} className="text-warn" aria-hidden />
            <h1 className="mt-4 text-2xl font-bold text-ink">{EN ? "Your code expired" : "El código caducó"}</h1>
            <p role="alert" className="mt-1.5 text-[15px] leading-relaxed text-muted">
              {EN ? "For your security the code lasts 15 minutes. Request a new one to continue." : "Por seguridad, el código dura 15 minutos. Pide uno nuevo para continuar."}
            </p>
            <Link href="/forgot-password" className="btn btn-primary btn-lg mt-6 w-full">{EN ? "Request a new code" : "Pedir un código nuevo"}</Link>
          </>
        ) : (
          <>
            <CheckCircle2 size={36} className="text-ok" aria-hidden />
            <h1 className="mt-4 text-2xl font-bold text-ink">{EN ? "Password changed" : "Contraseña cambiada"}</h1>
            <p role="status" className="mt-1.5 text-[15px] leading-relaxed text-muted">
              {state === "in" ? (EN ? "You're signed in. On your other devices you'll have to sign in again." : "Ya entraste a tu cuenta. En tus otros aparatos tendrás que entrar de nuevo.")
                : (EN ? "Sign in with your new password." : "Entra con tu nueva contraseña.")}
            </p>
            <Link href={state === "in" ? "/profile" : "/login"} className="btn btn-primary btn-lg mt-6 w-full">{state === "in" ? (EN ? "Go to my account" : "Ir a mi cuenta") : (EN ? "Sign in" : "Iniciar sesión")}</Link>
          </>
        )}
      </div>
    </main>
  );
}
