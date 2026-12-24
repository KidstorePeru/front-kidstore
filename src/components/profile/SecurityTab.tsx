"use client";
import { useState } from "react";
import { BadgeCheck, LogOut } from "lucide-react";
import { BusyButton, FormError, PasswordField, PasswordMeter, SavedNote, focusInvalid } from "@/components/auth/FormKit";
import { MIN_PASSWORD } from "@/components/auth/password";
import { failOf, useAuth, type User } from "@/context/AuthContext";
import EmailChange from "./EmailChange";
import { Block, useFlash } from "./parts";

export default function SecurityTab({ user, EN, onSignOut }: { user: User; EN: boolean; onSignOut: () => void }) {
  const [changing, setChanging] = useState(false);
  const [changed, flash] = useFlash(8000);
  return (
    <div className="grid gap-5 lg:grid-cols-2 lg:items-start">
      <ChangePassword user={user} EN={EN} />
      <div className="space-y-5">
        <Block title={EN ? "Account email" : "Correo de tu cuenta"} desc={EN ? "Your order updates and security codes arrive here." : "Aquí llegan los avisos de tus pedidos y los códigos de seguridad."}>
          <p className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-[15px] font-semibold text-ink">
            <span className="min-w-0 [overflow-wrap:anywhere]">{user.email}</span>
            <span className="flex items-center gap-1 text-[13px] text-ok"><BadgeCheck size={16} aria-hidden /> {EN ? "Verified" : "Verificado"}</span>
          </p>
          <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2">
            <button type="button" onClick={() => { flash(false); setChanging(true); }} className="btn btn-secondary">{EN ? "Change email" : "Cambiar correo"}</button>
            <SavedNote show={changed}>{EN ? "Your email was changed" : "Tu correo quedó cambiado"}</SavedNote>
          </div>
        </Block>
        <Block title={EN ? "This device" : "Este aparato"} desc={EN ? "Sign out if you're on a borrowed or shared device." : "Cierra la sesión si el aparato es prestado o compartido."}>
          <button type="button" onClick={onSignOut} className="btn btn-secondary"><LogOut size={18} aria-hidden /> {EN ? "Sign out" : "Cerrar sesión"}</button>
        </Block>
      </div>
      <EmailChange user={user} EN={EN} open={changing} onClose={() => setChanging(false)} onChanged={() => flash()} />
    </div>
  );
}

function ChangePassword({ user, EN }: { user: User; EN: boolean }) {
  const { changePassword } = useAuth();
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [errs, setErrs] = useState<{ current?: string; next?: string; confirm?: string }>({});
  const [fail, setFail] = useState("");
  const [busy, setBusy] = useState(false);
  const [saved, flash] = useFlash(8000);
  const edit = (key: keyof typeof errs, set: (v: string) => void) => (v: string) => { set(v); setErrs((e) => ({ ...e, [key]: undefined })); flash(false); };

  async function save(ev: React.FormEvent<HTMLFormElement>) {
    ev.preventDefault();
    if (busy) return;
    const form = ev.currentTarget;
    const bad: typeof errs = {};
    if (!current) bad.current = EN ? "Enter your current password." : "Escribe tu contraseña actual.";
    if (next.length < MIN_PASSWORD) bad.next = EN ? `Use at least ${MIN_PASSWORD} characters.` : `Usa al menos ${MIN_PASSWORD} caracteres.`;
    else if (next === current) bad.next = EN ? "Choose one different from the current one." : "Elige una distinta de la actual.";
    else if (next !== confirm) bad.confirm = EN ? "The two passwords don't match." : "Las dos contraseñas no coinciden.";
    setErrs(bad);
    if (Object.keys(bad).length) { focusInvalid(form); return; }
    setFail("");
    setBusy(true);
    try {
      await changePassword(current, next);
      setCurrent(""); setNext(""); setConfirm("");
      flash();
    } catch (e) {
      const { status, message } = failOf(e);
      if (status === 400 && /actual es incorrecta|current password/i.test(message)) {
        setErrs({ current: EN ? "That's not your current password." : "Esa no es tu contraseña actual." });
        focusInvalid(form);
      } else setFail(message || (EN ? "We couldn't change your password." : "No pudimos cambiar tu contraseña."));
    } finally { setBusy(false); }
  }

  return (
    <Block title={EN ? "Password" : "Contraseña"} desc={EN ? "Change it if you use it on another site or think someone knows it. You'll have to sign in again on your other devices." : "Cámbiala si la usas en otra página o crees que alguien la sabe. En tus otros aparatos tendrás que entrar de nuevo."}>
      <form onSubmit={save} noValidate className="space-y-4">
        <FormError>{fail}</FormError>
        <input type="email" name="username" autoComplete="username" value={user.email} readOnly tabIndex={-1} aria-hidden className="sr-only" />
        <PasswordField EN={EN} label={EN ? "Current password" : "Contraseña actual"} name="current-password" autoComplete="current-password"
          value={current} onChange={edit("current", setCurrent)} error={errs.current} />
        <div>
          <PasswordField EN={EN} label={EN ? "New password" : "Contraseña nueva"} name="new-password" autoComplete="new-password"
            value={next} onChange={edit("next", setNext)} error={errs.next} />
          <PasswordMeter password={next} personal={[user.username, user.email, user.fullName]} EN={EN} />
        </div>
        <PasswordField EN={EN} label={EN ? "Type the new one again" : "Escribe la nueva otra vez"} name="confirm-password" autoComplete="new-password"
          value={confirm} onChange={edit("confirm", setConfirm)} error={errs.confirm} />
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 pt-1">
          <BusyButton busy={busy}>{EN ? "Change password" : "Cambiar contraseña"}</BusyButton>
          <SavedNote show={saved}>{EN ? "Password changed" : "Contraseña cambiada"}</SavedNote>
        </div>
      </form>
    </Block>
  );
}
