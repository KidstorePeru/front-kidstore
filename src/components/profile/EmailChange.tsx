"use client";
// Cambiar el correo de la cuenta: contraseña actual + código al correo nuevo.
import { useRef, useState } from "react";
import Dialog from "@/components/ui/Dialog";
import { CodeForm, useEmailCode } from "@/components/auth/EmailCode";
import { BusyButton, Field, FormError, PasswordField, focusInvalid, validEmail } from "@/components/auth/FormKit";
import { failOf, useAuth, type User } from "@/context/AuthContext";

export default function EmailChange({ user, EN, open, onClose, onChanged }: {
  user: User; EN: boolean; open: boolean; onClose: () => void; onChanged: () => void;
}) {
  return (
    <Dialog open={open} onClose={onClose} title={EN ? "Change email" : "Cambiar correo"} width={460} keepOnOutside closeOnBack closeLabel={EN ? "Close" : "Cerrar"}>
      <Steps user={user} EN={EN} onDone={() => { onChanged(); onClose(); }} />
    </Dialog>
  );
}

function Steps({ user, EN, onDone }: { user: User; EN: boolean; onDone: () => void }) {
  const { updateProfile, isVerified } = useAuth();
  const box = useEmailCode(EN, "email-change");
  const [step, setStep] = useState<"data" | "code">("data");
  const [password, setPassword] = useState("");
  const [email, setEmail] = useState("");
  const [errs, setErrs] = useState<{ password?: string; email?: string }>({});
  const [fail, setFail] = useState("");
  const [busy, setBusy] = useState(false);
  const top = useRef<HTMLDivElement>(null);
  const mail = email.trim();

  async function submitData(ev: React.FormEvent<HTMLFormElement>) {
    ev.preventDefault();
    if (busy) return;
    const bad: typeof errs = {};
    if (!password) bad.password = EN ? "Enter your current password." : "Escribe tu contraseña actual.";
    if (!validEmail(email)) bad.email = EN ? "Enter a valid email." : "Escribe un correo válido.";
    else if (mail.toLowerCase() === user.email.toLowerCase()) bad.email = EN ? "That's already your account's email." : "Ese ya es el correo de tu cuenta.";
    setErrs(bad);
    if (bad.password || bad.email) { focusInvalid(ev.currentTarget); return; }
    setFail("");
    setBusy(true);
    try {
      if (isVerified(mail, "email-change")) await change();
      else { await box.send(mail); setStep("code"); }
    } catch (e) {
      setFail(failOf(e).message || (EN ? "Couldn't send the code. Try again." : "No se pudo enviar el código. Inténtalo de nuevo."));
    } finally { setBusy(false); }
  }

  async function submitCode(code: string) {
    setBusy(true);
    if (isVerified(mail, "email-change") || await box.check(mail, code)) await change();
    setBusy(false);
  }

  async function change() {
    try {
      await updateProfile({ newEmail: mail, currentPassword: password });
      onDone();
    } catch (e) {
      const { status, code, message } = failOf(e);
      if (code === "PASSWORD_WRONG" || code === "PASSWORD_REQUIRED") {
        // El código del correo ya quedó comprobado: solo hay que corregir la contraseña.
        setPassword("");
        setErrs({ password: EN ? "That's not your current password." : "Esa no es tu contraseña actual." });
        setStep("data");
        if (top.current) focusInvalid(top.current);
      } else if (code === "LOCKED") {
        setStep("data");
        setFail(message);
      } else if (status === 403) {
        setStep("data");
        setFail(EN ? "The code expired. Press “Send code” to get a new one." : "El código venció. Pulsa «Enviar código» para recibir otro.");
      } else {
        const text = message || (EN ? "We couldn't change your email." : "No pudimos cambiar tu correo.");
        if (status === 400) { setStep("data"); setFail(text); }
        else if (step === "code") box.setFail(text); else setFail(text);
      }
    }
  }

  return <div ref={top}>{step === "code" ? (
    <>
      <p className="mb-5 text-[15px] leading-relaxed text-muted">
        {EN ? "We sent a 6-digit code to " : "Enviamos un código de 6 cifras a "}<strong className="[overflow-wrap:anywhere] text-ink">{mail}</strong>.{" "}
        <button type="button" onClick={() => setStep("data")} className="font-semibold text-primary underline-offset-4 hover:underline">{EN ? "Use another one" : "Usar otro"}</button>
      </p>
      <CodeForm EN={EN} box={box} busy={busy} onSubmit={submitCode} onResend={() => box.resend(mail)} button={EN ? "Change my email" : "Cambiar mi correo"} />
    </>
  ) : (
    <form onSubmit={submitData} noValidate className="space-y-4">
      <p className="text-[15px] leading-relaxed text-muted">
        {EN ? "We ask for your password so that nobody else can take over your account. We'll let you know at " : "Te pedimos tu contraseña para que nadie más pueda quedarse con tu cuenta. También avisaremos del cambio a "}
        <strong className="[overflow-wrap:anywhere] text-ink">{user.email}</strong>.
      </p>
      <FormError>{fail}</FormError>
      <PasswordField EN={EN} label={EN ? "Current password" : "Contraseña actual"} name="current-password" autoComplete="current-password" value={password}
        onChange={(v) => { setPassword(v); setErrs((e) => ({ ...e, password: undefined })); }} error={errs.password} />
      <Field label={EN ? "New email" : "Correo nuevo"} name="new-email" type="email" autoComplete="email" autoCapitalize="none" spellCheck={false} maxLength={200} value={email}
        onChange={(v) => { setEmail(v); setFail(""); setErrs((e) => ({ ...e, email: undefined })); }} error={errs.email}
        help={EN ? "Your orders stay with you, in “My orders”. From then on, updates arrive at the new email." : "Tus pedidos se quedan contigo, en «Mis pedidos». Desde ese momento, las novedades llegan al correo nuevo."} />
      <BusyButton busy={busy} className="btn-primary w-full">{isVerified(mail, "email-change") ? (EN ? "Change my email" : "Cambiar mi correo") : (EN ? "Send code" : "Enviar código")}</BusyButton>
    </form>
  )}</div>;
}
