"use client";
// Último paso de «olvidé mi contraseña»: lo usan la ventana de acceso y /reset-password. Al guardar entra en la cuenta con
// la contraseña nueva (el correo ya se comprobó con su código).
import { useRef, useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { api } from "@/lib/api";
import { BusyButton, FormError, PasswordField, PasswordMeter, focusInvalid } from "./FormKit";
import { MIN_PASSWORD } from "./password";

// Correo comprobado y su permiso (vale 15 min y una vez): si la página se recarga antes de guardar (el celular cierra la
// pestaña mientras se mira el correo), «¿La olvidaste?» y /reset-password siguen desde aquí.
const EMAIL_KEY = "kidstore_reset_email";
const TOKEN_KEY = "kidstore_reset_token";
const AT_KEY = "kidstore_reset_at";
const PERMIT_MS = 14 * 60_000;

export function rememberReset(email: string, token: string) {
  try { sessionStorage.setItem(EMAIL_KEY, email); sessionStorage.setItem(TOKEN_KEY, token); sessionStorage.setItem(AT_KEY, String(Date.now())); } catch { /* sin almacenamiento */ }
}
export function forgetReset() {
  try { sessionStorage.removeItem(EMAIL_KEY); sessionStorage.removeItem(TOKEN_KEY); sessionStorage.removeItem(AT_KEY); } catch { /* sin almacenamiento */ }
}
export function pendingReset(): { email: string; token: string } | null {
  try {
    const email = sessionStorage.getItem(EMAIL_KEY), token = sessionStorage.getItem(TOKEN_KEY);
    const old = Date.now() - Number(sessionStorage.getItem(AT_KEY) ?? Date.now()) > PERMIT_MS;
    return email && token && !old ? { email, token } : null;
  } catch { return null; }
}

export default function NewPasswordForm({ email, token, EN, onDone, onExpired }: {
  email: string; token: string; EN: boolean;
  /** `signedIn`: además de cambiarla, ya entró en su cuenta. */
  onDone: (signedIn: boolean) => void;
  onExpired: () => void;
}) {
  const { login } = useAuth();
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [errs, setErrs] = useState<{ password?: string; confirm?: string }>({});
  const [fail, setFail] = useState("");
  const [busy, setBusy] = useState(false);
  // Contraseña de un intento sin respuesta (se cortó la conexión): puede que sí haya quedado guardada.
  const lost = useRef("");

  async function submit(ev: React.FormEvent<HTMLFormElement>) {
    ev.preventDefault();
    if (busy) return;
    const bad: typeof errs = {};
    if (password.length < MIN_PASSWORD) bad.password = EN ? `Use at least ${MIN_PASSWORD} characters.` : `Usa al menos ${MIN_PASSWORD} caracteres.`;
    else if (password !== confirm) bad.confirm = EN ? "The two passwords don't match." : "Las dos contraseñas no coinciden.";
    setErrs(bad);
    if (bad.password || bad.confirm) { focusInvalid(ev.currentTarget); return; }
    setFail("");
    setBusy(true);
    const { error, status } = await api("/auth/reset-password", {
      method: "POST",
      body: JSON.stringify({ email, newPassword: password, verifyToken: token, lang: EN ? "EN" : "ES" }),
    });
    const signIn = () => login(email, password).then(() => true, () => false);
    if (status === 403) { // el código caducó (15 min) o ya se usó
      forgetReset();
      if (lost.current === password && await signIn()) { onDone(true); return; }
      setBusy(false);
      onExpired();
      return;
    }
    if (status === 0) lost.current = password;
    if (error) { setFail(error); setBusy(false); return; }
    forgetReset();
    onDone(await signIn());
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      <FormError>{fail}</FormError>
      {/* Para que el gestor de contraseñas sepa de qué cuenta es. */}
      <input type="email" name="username" autoComplete="username" value={email} readOnly tabIndex={-1} aria-hidden className="sr-only" />
      <div>
        <PasswordField EN={EN} label={EN ? "New password" : "Nueva contraseña"} name="new-password" autoComplete="new-password"
          value={password} onChange={(v) => { setPassword(v); setErrs({}); }} error={errs.password} />
        <PasswordMeter password={password} personal={[email]} EN={EN} />
      </div>
      <PasswordField EN={EN} label={EN ? "Type it again" : "Escríbela otra vez"} name="confirm-password" autoComplete="new-password"
        value={confirm} onChange={(v) => { setConfirm(v); setErrs((e) => ({ ...e, confirm: undefined })); }} error={errs.confirm} />
      <BusyButton busy={busy} className="btn-primary btn-lg w-full">{EN ? "Save new password" : "Guardar contraseña"}</BusyButton>
    </form>
  );
}
