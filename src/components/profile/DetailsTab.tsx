"use client";
// Mis datos: lo que se completa solo al comprar, el usuario, la foto (solo en este aparato) y las preferencias.
import { useRef, useState } from "react";
import Link from "next/link";
import { BadgeCheck, Camera, Trash2 } from "lucide-react";
import { ThemeSelect } from "@/components/ui/ThemeToggle";
import { BusyButton, Field, FormError, SavedNote, focusInvalid } from "@/components/auth/FormKit";
import { failOf, useAuth, type User } from "@/context/AuthContext";
import { usePreferences, type Currency, type Lang } from "@/context/PreferencesContext";
import { Avatar, Block, useFlash } from "./parts";

const MAX_PHOTO = 15 * 1024 * 1024;

export default function DetailsTab({ user, EN }: { user: User; EN: boolean }) {
  return (
    <div className="grid gap-5 lg:grid-cols-2 lg:items-start">
      <div className="space-y-5">
        <PurchaseData user={user} EN={EN} />
        <Username key={user.username} user={user} EN={EN} />
      </div>
      <div className="space-y-5">
        <Photo user={user} EN={EN} />
        <Preferences EN={EN} />
        <AccountInfo user={user} EN={EN} />
      </div>
    </div>
  );
}

function PurchaseData({ user, EN }: { user: User; EN: boolean }) {
  const { updateProfile } = useAuth();
  const [fullName, setFullName] = useState(user.fullName ?? "");
  const [phone, setPhone] = useState(user.phone ?? "");
  const [nameErr, setNameErr] = useState("");
  const [fail, setFail] = useState("");
  const [busy, setBusy] = useState(false);
  const [saved, flash] = useFlash();

  async function save(ev: React.FormEvent<HTMLFormElement>) {
    ev.preventDefault();
    if (busy) return;
    setFail(""); flash(false);
    if (fullName.trim() && fullName.trim().length < 3) {
      setNameErr(EN ? "Full name must be at least 3 characters." : "El nombre completo debe tener al menos 3 caracteres.");
      focusInvalid(ev.currentTarget);
      return;
    }
    setBusy(true);
    try { await updateProfile({ fullName: fullName.trim(), phone: phone.trim() }); flash(); }
    catch (e) { setFail(failOf(e).message || (EN ? "We couldn't save your details." : "No pudimos guardar tus datos.")); }
    finally { setBusy(false); }
  }

  return (
    <Block title={EN ? "Purchase details" : "Datos de compra"} desc={EN ? "They fill in on their own at checkout. Edit them anytime." : "Se completan solos al pagar. Cámbialos cuando quieras."}>
      <form onSubmit={save} noValidate className="space-y-4">
        <FormError>{fail}</FormError>
        <Field label={EN ? "Full name" : "Nombre completo"} name="name" autoComplete="name" maxLength={120} value={fullName} error={nameErr}
          onChange={(v) => { setFullName(v); setNameErr(""); flash(false); }} />
        <Field label="WhatsApp" name="tel" type="tel" inputMode="tel" autoComplete="tel" maxLength={30} placeholder="+51 999 999 999" value={phone}
          onChange={(v) => { setPhone(v.replace(/[^0-9+ ]/g, "")); flash(false); }}
          help={EN ? "We only use it if there's a problem with your order. Delivery is arranged in your order's chat." : "Solo lo usamos si hay un problema con tu pedido. La entrega se coordina en el chat de tu pedido."} />
        <div>
          <p className="field-label">{EN ? "Email" : "Correo electrónico"}</p>
          <p className="flex min-h-11 flex-wrap items-center justify-between gap-x-3 gap-y-1 rounded-xl bg-sunken px-3.5 py-2.5 text-[15px] text-ink">
            <span className="min-w-0 [overflow-wrap:anywhere]">{user.email}</span>
            <span className="flex items-center gap-1 text-[13px] font-semibold text-ok"><BadgeCheck size={16} aria-hidden /> {EN ? "Verified" : "Verificado"}</span>
          </p>
          <p className="field-help">{EN ? "Your order updates arrive here. " : "Aquí llegan los avisos de tus pedidos. "}
            <Link href="/profile?tab=seguridad" className="whitespace-nowrap font-semibold text-primary underline-offset-4 hover:underline">{EN ? "Change email" : "Cambiar correo"}</Link></p>
        </div>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 pt-1">
          <BusyButton busy={busy}>{EN ? "Save details" : "Guardar datos"}</BusyButton>
          <SavedNote show={saved}>{EN ? "Saved" : "Guardado"}</SavedNote>
        </div>
      </form>
    </Block>
  );
}

function Username({ user, EN }: { user: User; EN: boolean }) {
  const { updateProfile } = useAuth();
  const [username, setUsername] = useState(user.username);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const name = username.trim();

  async function save(ev: React.FormEvent<HTMLFormElement>) {
    ev.preventDefault();
    if (busy) return;
    const form = ev.currentTarget;
    if (!/^[A-Za-z0-9_]{3,32}$/.test(name)) {
      setErr(EN ? "3 to 32 letters, numbers or _ (no spaces or accents)." : "De 3 a 32 letras, números o _ (sin espacios ni tildes).");
      focusInvalid(form);
      return;
    }
    setErr("");
    setBusy(true);
    try { await updateProfile({ username: name }); }
    catch (e) {
      const { status, message } = failOf(e);
      setErr(status === 400 && /ya est|already/i.test(message)
        ? (EN ? "That username is taken. Try another one." : "Ese usuario ya está en uso. Prueba con otro.")
        : message || (EN ? "We couldn't change your username." : "No pudimos cambiar tu usuario."));
      focusInvalid(form);
    } finally { setBusy(false); }
  }

  return (
    <Block title={EN ? "Username" : "Nombre de usuario"}>
      <form onSubmit={save} noValidate>
        <Field label={EN ? "Your username" : "Tu usuario"} name="nickname" autoComplete="nickname" autoCapitalize="none" autoCorrect="off" spellCheck={false} maxLength={32}
          value={username} onChange={(v) => { setUsername(v); setErr(""); }} error={err}
          help={EN ? "You can also sign in with it. Letters, numbers or _, no spaces." : "También sirve para iniciar sesión. Letras, números o _, sin espacios."} />
        <BusyButton busy={busy} disabled={name === user.username} className="btn-secondary mt-4">{EN ? "Change username" : "Cambiar usuario"}</BusyButton>
      </form>
    </Block>
  );
}

function Photo({ user, EN }: { user: User; EN: boolean }) {
  const { updateProfile } = useAuth();
  const input = useRef<HTMLInputElement>(null);
  const [err, setErr] = useState("");
  const [saved, flash] = useFlash();

  // Se reduce a 256 px (JPEG): pesa unos KB en vez de MB y cabe en el almacenamiento del navegador.
  function pick(ev: React.ChangeEvent<HTMLInputElement>) {
    const file = ev.target.files?.[0];
    ev.target.value = ""; // para poder elegir la misma otra vez
    if (!file) return;
    setErr(""); flash(false);
    const unreadable = EN ? "We couldn't read that image. Try a JPG or PNG." : "No pudimos leer esa imagen. Prueba con una JPG o PNG.";
    if (file.size > MAX_PHOTO) { setErr(EN ? "The image can't be larger than 15 MB." : "La imagen no puede pesar más de 15 MB."); return; }
    const url = URL.createObjectURL(file);
    const img = new window.Image();
    img.onload = () => {
      const side = Math.min(img.width, img.height);
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = 256;
      const ctx = canvas.getContext("2d");
      URL.revokeObjectURL(url);
      if (!ctx || !side) { setErr(unreadable); return; }
      ctx.drawImage(img, (img.width - side) / 2, (img.height - side) / 2, side, side, 0, 0, 256, 256);
      void updateProfile({ avatar: canvas.toDataURL("image/jpeg", 0.85) }).then(() => flash());
    };
    img.onerror = () => { URL.revokeObjectURL(url); setErr(unreadable); };
    img.src = url;
  }

  return (
    <Block title={EN ? "Your photo" : "Tu foto"}>
      <div className="flex items-center gap-4">
        <Avatar username={user.username} src={user.avatar} size={76} />
        <div className="min-w-0">
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => input.current?.click()} className="btn btn-secondary px-4 text-sm">
              <Camera size={17} aria-hidden /> {user.avatar ? (EN ? "Change photo" : "Cambiar foto") : (EN ? "Upload photo" : "Subir foto")}
            </button>
            {user.avatar && (
              <button type="button" onClick={() => { flash(false); void updateProfile({ avatar: undefined }); }} className="btn btn-ghost px-3 text-sm">
                <Trash2 size={17} aria-hidden /> {EN ? "Remove" : "Quitar"}
              </button>
            )}
          </div>
          <input ref={input} type="file" accept="image/*" className="hidden" aria-label={EN ? "Profile photo" : "Foto de perfil"} onChange={pick} />
          <p className="field-help">{EN ? "Only shown on this device." : "Solo se ve en este aparato."} <SavedNote show={saved}>{EN ? "Saved" : "Guardada"}</SavedNote></p>
        </div>
      </div>
      <FormError className="mt-4">{err}</FormError>
    </Block>
  );
}

function Preferences({ EN }: { EN: boolean }) {
  const { lang, currency, setLang, setCurrency } = usePreferences();
  return (
    <Block title={EN ? "Preferences" : "Preferencias"} desc={EN ? "Saved on this device." : "Se guardan en este aparato."}>
      <div className="space-y-4">
        <div><p className="field-label">{EN ? "Theme" : "Tema"}</p><ThemeSelect EN={EN} className="[&_button]:min-h-11 [&_button]:text-[13px] sm:[&_button]:min-h-9" /></div>
        <Choice<Lang> label={EN ? "Language" : "Idioma"} value={lang} onPick={setLang} options={[["ES", "Español"], ["EN", "English"]]} />
        <Choice<Currency> label={EN ? "Currency" : "Moneda"} value={currency} onPick={setCurrency}
          options={[["PEN", "Soles (S/)"], ["USD", EN ? "Dollars ($)" : "Dólares ($)"]]} />
      </div>
    </Block>
  );
}

function Choice<T extends string>({ label, value, options, onPick }: { label: string; value: T; options: [T, string][]; onPick: (v: T) => void }) {
  return (
    <div>
      <p className="field-label">{label}</p>
      <div role="group" aria-label={label} className="flex gap-1 rounded-xl bg-sunken p-1">
        {options.map(([id, text]) => (
          <button key={id} type="button" aria-pressed={value === id} onClick={() => onPick(id)}
            className={`min-h-11 flex-1 rounded-lg px-2.5 text-[13px] font-bold sm:min-h-9 transition-colors ${value === id ? "bg-card text-primary shadow-soft" : "text-muted hover:text-ink"}`}>
            {text}
          </button>
        ))}
      </div>
    </div>
  );
}

function AccountInfo({ user, EN }: { user: User; EN: boolean }) {
  const rows = [
    [EN ? "User ID" : "ID de usuario", String(user.id ?? "—")],
    [EN ? "Customer since" : "Cliente desde", user.createdAt ? new Date(user.createdAt).toLocaleString(EN ? "en-US" : "es-PE", { dateStyle: "long", timeStyle: "short" }) : "—"],
  ];
  return (
    <Block title={EN ? "Account information" : "Información de la cuenta"}>
      <dl className="divide-y divide-line-soft text-sm">
        {rows.map(([k, v]) => (
          <div key={k} className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 py-3 first:pt-0 last:pb-0">
            <dt className="text-muted">{k}</dt><dd className="font-semibold text-ink">{v}</dd>
          </div>
        ))}
      </dl>
    </Block>
  );
}
