"use client";
// Contenido de la ventana de acceso: entrar, crear cuenta y recuperar la contraseña, un paso por pantalla.
// Se descarga aparte, la primera vez que se abre (ver AuthModal.tsx).
import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowLeft, CheckCircle2, Clock, MailCheck, MessageCircle, PackageSearch, UserCheck, X } from "lucide-react";
import { failOf, useAuth } from "@/context/AuthContext";
import { usePreferences } from "@/context/PreferencesContext";
import { useVisibility } from "@/context/VisibilityContext";
import { gameKey } from "@/config/visibility";
import { games } from "@/data";
import { toneBox } from "@/lib/tones";
import { SeasonSky } from "@/seasons/decor";
import type { ModalView } from "./AuthModal";
import { CodeForm, useEmailCode } from "./EmailCode";
import { BusyButton, Field, FormError, PasswordField, PasswordMeter, focusInvalid, validEmail } from "./FormKit";
import NewPasswordForm, { forgetReset, pendingReset, rememberReset } from "./NewPasswordForm";
import { MIN_PASSWORD } from "./password";

type View = NonNullable<ModalView>;
const linkCls = "font-semibold text-primary underline-offset-4 hover:underline";

export default function AuthPanels({ view, onView, onClose }: { view: View; onView: (v: View) => void; onClose: (href?: string) => void }) {
  const { lang } = usePreferences();
  const EN = lang === "EN";
  // El correo pasa de una pantalla a otra: nadie lo escribe dos veces.
  const [email, setEmail] = useState("");
  const shared = { EN, email, setEmail, onView, onClose };
  return (
    <div className="lg:grid lg:grid-cols-[380px_minmax(0,1fr)]">
      <Welcome EN={EN} />
      <div className="flex min-h-dvh flex-col sm:min-h-0 lg:min-h-[640px]">
        {view === "login" ? <Login {...shared} /> : view === "register" ? <Register {...shared} /> : <Forgot {...shared} />}
      </div>
    </div>
  );
}

// ── Lado izquierdo (solo computadora) ────────────────────────────────────────
function Welcome({ EN }: { EN: boolean }) {
  const { isVisible } = useVisibility();
  const covers = games.filter((g) => isVisible(gameKey(g.slug))).slice(0, 6);
  const perks = [
    { Icon: PackageSearch, text: EN ? "All your orders in one place" : "Todos tus pedidos en un solo lugar" },
    { Icon: MessageCircle, text: EN ? "One tap to each order's chat" : "El chat de cada pedido a un toque" },
    { Icon: UserCheck, text: EN ? "Your details fill in on their own when you buy" : "Tus datos se completan solos al comprar" },
  ];
  return (
    <aside data-theme="dark" className="relative hidden flex-col overflow-hidden p-8 text-ink lg:flex" style={{ background: "var(--hero-bg)" }}>
      <SeasonSky variant="auth" />
      <Image src="/brand/kidstore-imagotipo.png" alt="KidStore" width={165} height={43} className="relative z-10 h-auto w-[165px] self-start" />
      <p className="relative z-10 mt-9 font-readex text-[26px] font-bold leading-tight">
        {EN ? "Your games, your orders and your chats" : "Tus juegos, tus pedidos y tus chats"}
      </p>
      <ul className="relative z-10 mt-6 space-y-3.5">
        {perks.map(({ Icon, text }) => (
          <li key={text} className="flex items-center gap-3 text-sm text-muted">
            <span className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-lg bg-primary-soft text-primary"><Icon size={18} aria-hidden /></span>
            {text}
          </li>
        ))}
      </ul>
      <div className="relative z-10 mt-auto grid grid-cols-3 gap-2.5 pt-8" aria-hidden>
        {covers.map((g) => (
          <span key={g.slug} className="relative aspect-[3/4] overflow-hidden rounded-xl">
            <Image src={g.image} alt="" fill sizes="110px" className="object-cover" />
          </span>
        ))}
      </div>
    </aside>
  );
}

// ── Armazón de cada pantalla ─────────────────────────────────────────────────
function Screen({ EN, title, desc, step, onBack, onClose, focusField = false, children }: {
  EN: boolean; title: string; desc?: React.ReactNode;
  /** [paso, total] */
  step?: [number, number];
  onBack?: () => void; onClose: () => void;
  /** Pone el cursor en el campo también en el celular (el código, que solo se puede escribir). */
  focusField?: boolean;
  children: React.ReactNode;
}) {
  const body = useRef<HTMLDivElement>(null);
  // Al cambiar de pantalla el foco va al primer campo; en el celular, al título (así no salta el teclado).
  useEffect(() => {
    const t = window.setTimeout(() => {
      const field = body.current?.querySelector<HTMLElement>("input:not([tabindex='-1'])");
      const head = body.current?.querySelector<HTMLElement>("h2");
      const mouse = window.matchMedia("(pointer: fine)").matches;
      ((mouse || focusField ? field : null) ?? head)?.focus({ preventScroll: true });
    }, 30);
    return () => window.clearTimeout(t);
  }, [focusField]);
  return (
    <>
      <div className="sticky top-0 z-20 flex h-16 flex-shrink-0 items-center gap-2 bg-surface px-3 sm:px-4">
        {onBack ? (
          <button type="button" onClick={onBack} className="btn btn-ghost btn-icon" aria-label={EN ? "Back" : "Volver"}><ArrowLeft size={20} aria-hidden /></button>
        ) : (
          <Image src="/brand/kidstore-imagotipo.png" alt="KidStore" width={138} height={36} className="ml-2 h-auto w-[138px] lg:hidden" />
        )}
        <button type="button" onClick={onClose} className="btn btn-ghost btn-icon ml-auto" aria-label={EN ? "Close" : "Cerrar"}><X size={20} aria-hidden /></button>
      </div>
      <div ref={body} className="mx-auto w-full max-w-[420px] flex-1 px-5 pb-10 pt-4 sm:pb-12 lg:flex lg:flex-col lg:justify-center lg:pt-0">
        {step && (
          <div className="mb-4">
            <p className="text-[13px] font-semibold text-subtle">{EN ? `Step ${step[0]} of ${step[1]}` : `Paso ${step[0]} de ${step[1]}`}</p>
            <div className="mt-2 flex gap-1.5" aria-hidden>
              {Array.from({ length: step[1] }, (_, i) => <span key={i} className={`h-1 flex-1 rounded-full ${i < step[0] ? "bg-primary" : "bg-line"}`} />)}
            </div>
          </div>
        )}
        <h2 tabIndex={-1} className="text-[26px] font-bold leading-tight text-ink">{title}</h2>
        {desc && <p className="mt-2 text-[15px] leading-relaxed text-muted">{desc}</p>}
        <div className="mt-6">{children}</div>
      </div>
    </>
  );
}

function Done({ EN, title, desc, children, onClose }: { EN: boolean; title: string; desc: string; children: React.ReactNode; onClose: () => void }) {
  return (
    <Screen EN={EN} title={title} desc={desc} onClose={onClose}>
      <p className="mb-6 flex items-center gap-3 rounded-xl px-4 py-3 text-sm font-semibold" style={toneBox("ok")}>
        <CheckCircle2 size={20} className="flex-shrink-0" aria-hidden /> {EN ? "You're signed in" : "Ya entraste a tu cuenta"}
      </p>
      <div className="space-y-3">{children}</div>
    </Screen>
  );
}

interface ViewProps { EN: boolean; email: string; setEmail: (v: string) => void; onView: (v: View) => void; onClose: (href?: string) => void }

/** Enlace a otra página desde la ventana: primero se cierra y luego se va. */
function LeaveLink({ href, onClose, className, children }: { href: string; onClose: ViewProps["onClose"]; className: string; children: React.ReactNode }) {
  return (
    <Link href={href} className={className} onClick={(ev) => {
      if (ev.metaKey || ev.ctrlKey || ev.shiftKey) return; // en otra pestaña: la ventana sigue aquí
      ev.preventDefault();
      onClose(href);
    }}>{children}</Link>
  );
}

// ── Entrar ───────────────────────────────────────────────────────────────────
function Login({ EN, email, setEmail, onView, onClose }: ViewProps) {
  const { login, expired, user } = useAuth();
  const [id, setId] = useState(email);
  const [password, setPassword] = useState("");
  const [errs, setErrs] = useState<{ id?: string; password?: string }>({});
  const [fail, setFail] = useState("");
  const [busy, setBusy] = useState(false);
  // También cuando entró en otra pestaña con esta ventana abierta.
  useEffect(() => { if (user) onClose(); }, [user, onClose]);
  const leave = (v: View) => { if (validEmail(id)) setEmail(id.trim()); onView(v); };

  async function submit(ev: React.FormEvent<HTMLFormElement>) {
    ev.preventDefault();
    if (busy) return;
    const bad: typeof errs = {};
    if (id.trim().length < 3) bad.id = EN ? "Enter your email or username." : "Escribe tu correo o tu usuario.";
    if (!password) bad.password = EN ? "Enter your password." : "Escribe tu contraseña.";
    setErrs(bad);
    if (bad.id || bad.password) { focusInvalid(ev.currentTarget); return; }
    setFail("");
    setBusy(true);
    try {
      await login(id.trim(), password);
    } catch (e) {
      const { status, message } = failOf(e);
      setFail(status === 401 || !message ? (EN ? "Incorrect email, username or password." : "El correo, el usuario o la contraseña no son correctos.") : message);
      setBusy(false);
    }
  }

  return (
    <Screen EN={EN} onClose={onClose} title={EN ? "Welcome back!" : "¡Bienvenido de vuelta!"}
      desc={EN ? "Sign in to see your orders and your chats." : "Entra para ver tus pedidos y tus chats."}>
      {expired && (
        <p role="status" className="mb-5 flex items-start gap-2.5 rounded-xl px-3.5 py-3 text-sm font-medium" style={toneBox("warn")}>
          <Clock size={18} className="mt-px flex-shrink-0" aria-hidden /> {EN ? "Your session expired. Sign in again." : "Tu sesión venció, entra de nuevo."}
        </p>
      )}
      <form onSubmit={submit} noValidate className="space-y-4">
        <FormError>{fail}</FormError>
        <Field label={EN ? "Email or username" : "Correo o usuario"} name="username" autoComplete="username" autoCapitalize="none" autoCorrect="off" spellCheck={false}
          inputMode="email" value={id} onChange={(v) => { setId(v); setErrs((e) => ({ ...e, id: undefined })); }} error={errs.id} />
        <PasswordField EN={EN} label={EN ? "Password" : "Contraseña"} name="password" autoComplete="current-password" value={password}
          onChange={(v) => { setPassword(v); setErrs((e) => ({ ...e, password: undefined })); }} error={errs.password}
          aside={<button type="button" onClick={() => leave("forgot")} className={`text-[13px] ${linkCls}`}>{EN ? "Forgot it?" : "¿La olvidaste?"}</button>} />
        <BusyButton busy={busy} className="btn-primary btn-lg w-full">{EN ? "Sign in" : "Iniciar sesión"}</BusyButton>
      </form>
      <div className="my-6 flex items-center gap-3 text-[13px] text-subtle before:h-px before:flex-1 before:bg-line after:h-px after:flex-1 after:bg-line">
        {EN ? "First time here?" : "¿Primera vez aquí?"}
      </div>
      <button type="button" onClick={() => leave("register")} className="btn btn-secondary btn-lg w-full">{EN ? "Create an account" : "Crear una cuenta"}</button>
      <p className="mt-6 text-center text-sm text-muted">
        {EN ? "Bought without an account? " : "¿Compraste sin cuenta? "}
        <LeaveLink href="/mi-pedido" onClose={onClose} className={linkCls}>{EN ? "Track your order" : "Sigue tu pedido"}</LeaveLink>
      </p>
    </Screen>
  );
}

// ── Crear cuenta ─────────────────────────────────────────────────────────────
function Register({ EN, email, setEmail, onView, onClose }: ViewProps) {
  const { checkAvailability, isVerified, register, login } = useAuth();
  const box = useEmailCode(EN, "register");
  const [step, setStep] = useState<"who" | "password" | "code" | "done">("who");
  const [username, setUsername] = useState("");
  const [fullName, setFullName] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [errs, setErrs] = useState<{ email?: React.ReactNode; username?: string; password?: string; confirm?: string }>({});
  const [fail, setFail] = useState("");
  const [busy, setBusy] = useState(false);
  // La conexión se cortó mientras se creaba la cuenta: puede que el servidor sí llegara a crearla.
  const cut = useRef(false);

  const user = username.trim(), mail = email.trim();
  const taken = {
    email: <>{EN ? "That email already has an account." : "Ese correo ya tiene una cuenta."}{" "}
      <button type="button" onClick={() => onView("login")} className="underline underline-offset-2">{EN ? "Sign in" : "Inicia sesión"}</button></>,
    username: EN ? "That username is taken. Try another one." : "Ese usuario ya está en uso. Prueba con otro.",
  };

  async function submitWho(ev: React.FormEvent<HTMLFormElement>) {
    ev.preventDefault();
    const form = ev.currentTarget;
    if (busy) return;
    const bad: typeof errs = {};
    if (!validEmail(email)) bad.email = EN ? "Enter a valid email." : "Escribe un correo válido.";
    if (!/^[A-Za-z0-9_]{3,32}$/.test(user)) bad.username = EN ? "3 to 32 letters, numbers or _ (no spaces or accents)." : "De 3 a 32 letras, números o _ (sin espacios ni tildes).";
    setErrs(bad);
    if (bad.email || bad.username) { focusInvalid(form); return; }
    setFail("");
    setBusy(true);
    try {
      // Se avisa antes de gastar un código. Si el servidor no puede comprobarlo, seguimos: el registro igual rechaza repetidos.
      const busyNames = await checkAvailability(user, mail);
      if (busyNames.emailTaken || busyNames.usernameTaken) {
        setErrs({ email: busyNames.emailTaken ? taken.email : undefined, username: busyNames.usernameTaken ? taken.username : undefined });
        focusInvalid(form);
        return;
      }
      setStep("password");
    } catch (e) {
      const { status, message } = failOf(e);
      if (status === 0 || status === 429) setFail(message); else setStep("password");
    } finally { setBusy(false); }
  }

  async function submitPassword(ev: React.FormEvent<HTMLFormElement>) {
    ev.preventDefault();
    if (busy) return;
    const bad: typeof errs = {};
    if (password.length < MIN_PASSWORD) bad.password = EN ? `Use at least ${MIN_PASSWORD} characters.` : `Usa al menos ${MIN_PASSWORD} caracteres.`;
    else if (password !== confirm) bad.confirm = EN ? "The two passwords don't match." : "Las dos contraseñas no coinciden.";
    setErrs(bad);
    if (bad.password || bad.confirm) { focusInvalid(ev.currentTarget); return; }
    setFail("");
    setBusy(true);
    try {
      if (isVerified(mail, "register")) await create();
      else { await box.send(mail, user); setStep("code"); }
    } catch (e) {
      const { status, message } = failOf(e);
      if (status === 400) { setErrs({ email: message }); setStep("who"); return; } // el servidor no acepta ese correo
      setFail(message || (EN ? "Couldn't send the code. Try again." : "No se pudo enviar el código. Inténtalo de nuevo."));
    } finally { setBusy(false); }
  }

  async function submitCode(code: string) {
    setBusy(true);
    // Un código sirve una sola vez: si ya se comprobó y falló la red al crear la cuenta, se sigue desde ahí.
    if (isVerified(mail, "register") || await box.check(mail, code)) await create();
    setBusy(false);
  }

  async function create() {
    try {
      await register(user, mail, password, fullName.trim() || undefined);
      setStep("done");
    } catch (e) {
      const { status, code, message } = failOf(e);
      const exists = status === 400 && /ya existe|already/i.test(message);
      if (cut.current && (exists || status === 403)) {
        // Tras un corte la cuenta pudo quedar creada: si estos datos entran, listo.
        cut.current = false;
        if (await login(mail, password).then(() => true, () => false)) { setStep("done"); return; }
      }
      if (exists) {
        setStep("who");
        setErrs({});
        setFail(EN ? "That username or email is already registered. Change the username or sign in." : "Ese usuario o correo ya está registrado. Cambia el usuario o inicia sesión.");
      } else if (status === 403) {
        // El permiso venció (15 min) o ya se usó: hace falta otro código.
        setStep("code");
        try {
          await box.send(mail, user, true);
          box.setFail(EN ? "We need to check your email again: we just sent you a new code." : "Necesitamos comprobar tu correo otra vez: te acabamos de enviar un código nuevo.");
        } catch (e2) { box.setFail(failOf(e2).message); }
      } else {
        cut.current ||= status === 0;
        const text = message || (EN ? "We couldn't create your account. Try again." : "No pudimos crear tu cuenta. Inténtalo de nuevo.");
        const again = code === "NO_STORAGE" ? text : `${text} ${EN ? "Your code is already checked: just try again." : "Tu código ya quedó comprobado: solo vuelve a intentarlo."}`;
        if (step === "code") box.setFail(again); else setFail(again);
      }
    }
  }

  if (step === "done") return (
    <Done EN={EN} onClose={onClose} title={EN ? "Your account is ready!" : "¡Tu cuenta está lista!"}
      desc={EN ? `If you'd already bought with ${mail}, those orders are now in “My orders”.` : `Si ya habías comprado con ${mail}, esos pedidos ya están en «Mis pedidos».`}>
      <button type="button" onClick={() => onClose()} className="btn btn-primary btn-lg w-full">{EN ? "Continue" : "Continuar"}</button>
      <LeaveLink href="/profile?tab=pedidos" onClose={onClose} className="btn btn-secondary btn-lg w-full">{EN ? "See my orders" : "Ver mis pedidos"}</LeaveLink>
    </Done>
  );

  if (step === "code") return (
    <Screen key="code" EN={EN} step={[3, 3]} onBack={() => setStep("password")} onClose={onClose} focusField
      title={EN ? "Check your email" : "Revisa tu correo"}
      desc={<>{EN ? "We sent a 6-digit code to " : "Enviamos un código de 6 cifras a "}<strong className="[overflow-wrap:anywhere] text-ink">{mail}</strong>.</>}>
      <CodeForm EN={EN} box={box} busy={busy} onSubmit={submitCode} onResend={() => box.resend(mail, user)} button={EN ? "Create my account" : "Crear mi cuenta"} />
    </Screen>
  );

  if (step === "password") return (
    <Screen key="password" EN={EN} step={[2, 3]} onBack={() => { setFail(""); setErrs({}); setStep("who"); }} onClose={onClose} title={EN ? "Create your password" : "Crea tu contraseña"}
      desc={EN ? "Use one you don't use on other sites." : "Usa una que no uses en otras páginas."}>
      <form onSubmit={submitPassword} noValidate className="space-y-4">
        <FormError>{fail}</FormError>
        <input type="email" name="username" autoComplete="username" value={mail} readOnly tabIndex={-1} aria-hidden className="sr-only" />
        <div>
          <PasswordField EN={EN} label={EN ? "Password" : "Contraseña"} name="new-password" autoComplete="new-password" value={password}
            onChange={(v) => { setPassword(v); setErrs({}); }} error={errs.password} />
          <PasswordMeter password={password} personal={[user, mail, fullName]} EN={EN} />
        </div>
        <PasswordField EN={EN} label={EN ? "Type it again" : "Escríbela otra vez"} name="confirm-password" autoComplete="new-password" value={confirm}
          onChange={(v) => { setConfirm(v); setErrs((e) => ({ ...e, confirm: undefined })); }} error={errs.confirm} />
        <BusyButton busy={busy} className="btn-primary btn-lg w-full">{EN ? "Continue" : "Continuar"}</BusyButton>
      </form>
    </Screen>
  );

  return (
    <Screen key="who" EN={EN} step={[1, 3]} onBack={() => onView("login")} onClose={onClose} title={EN ? "Create your account" : "Crea tu cuenta"}
      desc={EN ? "It's free and takes a minute." : "Es gratis y toma un minuto."}>
      <form onSubmit={submitWho} noValidate className="space-y-4">
        <FormError>{fail}</FormError>
        <Field label={EN ? "Email" : "Correo electrónico"} type="email" name="email" autoComplete="email" autoCapitalize="none" spellCheck={false} maxLength={200}
          value={email} onChange={(v) => { setEmail(v); setFail(""); setErrs((e) => ({ ...e, email: undefined })); }} error={errs.email}
          help={EN ? "We'll send you a code to confirm it." : "Te enviaremos un código para confirmarlo."} />
        <Field label={EN ? "Username" : "Nombre de usuario"} name="nickname" autoComplete="nickname" autoCapitalize="none" autoCorrect="off" spellCheck={false} maxLength={32}
          value={username} onChange={(v) => { setUsername(v); setFail(""); setErrs((e) => ({ ...e, username: undefined })); }} error={errs.username}
          help={EN ? "Letters, numbers or _ (no spaces). It's your KidStore username, not your game's." : "Letras, números o _ (sin espacios). Es tu usuario de KidStore, no el de tu juego."} />
        <Field label={EN ? "Full name" : "Nombre completo"} note={EN ? "optional" : "opcional"} name="name" autoComplete="name" maxLength={120}
          value={fullName} onChange={setFullName} />
        <BusyButton busy={busy} className="btn-primary btn-lg w-full">{EN ? "Continue" : "Continuar"}</BusyButton>
      </form>
      <p className="mt-6 text-center text-sm text-muted">
        {EN ? "Already have an account? " : "¿Ya tienes cuenta? "}
        <button type="button" onClick={() => onView("login")} className={linkCls}>{EN ? "Sign in" : "Inicia sesión"}</button>
      </p>
    </Screen>
  );
}

// ── Recuperar la contraseña ──────────────────────────────────────────────────
function Forgot({ EN, email, setEmail, onView, onClose }: ViewProps) {
  const box = useEmailCode(EN, "reset");
  const [saved, setSaved] = useState(pendingReset); // ya comprobó su código y la página se recargó: solo falta la contraseña
  const [step, setStep] = useState<"email" | "code" | "password" | "done">(saved ? "password" : "email");
  const [token, setToken] = useState(saved?.token ?? "");
  const [signedIn, setSignedIn] = useState(false);
  const [err, setErr] = useState("");
  const [fail, setFail] = useState("");
  const [busy, setBusy] = useState(false);
  const mail = saved?.email ?? email.trim();

  async function submitEmail(ev: React.FormEvent<HTMLFormElement>) {
    ev.preventDefault();
    if (busy) return;
    if (!validEmail(email)) { setErr(EN ? "Enter a valid email." : "Escribe un correo válido."); focusInvalid(ev.currentTarget); return; }
    setErr(""); setFail("");
    setBusy(true);
    try {
      await box.send(mail);
      setStep("code");
    } catch (e) {
      const { status, message } = failOf(e);
      if (status === 400) setErr(message);
      else setFail(message || (EN ? "Couldn't send the code. Try again." : "No se pudo enviar el código. Inténtalo de nuevo."));
    } finally { setBusy(false); }
  }
  async function submitCode(code: string) {
    setBusy(true);
    const permit = await box.check(mail, code);
    setBusy(false);
    if (permit === null) return;
    rememberReset(mail, permit);
    setToken(permit);
    setStep("password");
  }

  if (step === "done") return signedIn ? (
    <Done EN={EN} onClose={onClose} title={EN ? "Password changed" : "Contraseña cambiada"}
      desc={EN ? "On your other devices you'll have to sign in again with the new one." : "En tus otros aparatos tendrás que entrar de nuevo con la nueva."}>
      <button type="button" onClick={() => onClose()} className="btn btn-primary btn-lg w-full">{EN ? "Continue" : "Continuar"}</button>
    </Done>
  ) : (
    <Screen EN={EN} title={EN ? "Password changed" : "Contraseña cambiada"} desc={EN ? "Sign in with your new password." : "Entra con tu nueva contraseña."} onClose={onClose}>
      <button type="button" onClick={() => onView("login")} className="btn btn-primary btn-lg w-full">{EN ? "Sign in" : "Iniciar sesión"}</button>
    </Screen>
  );

  if (step === "password") return (
    <Screen key="password" EN={EN} step={[3, 3]} onClose={() => { forgetReset(); onClose(); }} title={EN ? "Your new password" : "Tu nueva contraseña"}
      desc={<>{EN ? "For " : "Para "}<strong className="[overflow-wrap:anywhere] text-ink">{mail}</strong>.</>}>
      <NewPasswordForm EN={EN} email={mail} token={token} onDone={(ok) => { setSignedIn(ok); setStep("done"); }}
        onExpired={() => { setEmail(mail); setSaved(null); setStep("email"); setFail(EN ? "For your security the code lasts 15 minutes. Request a new one." : "Por seguridad, el código dura 15 minutos. Pide uno nuevo."); }} />
    </Screen>
  );

  if (step === "code") return (
    <Screen key="code" EN={EN} step={[2, 3]} onBack={() => setStep("email")} onClose={onClose} focusField title={EN ? "Check your email" : "Revisa tu correo"}
      desc={<>{EN ? "If " : "Si "}<strong className="[overflow-wrap:anywhere] text-ink">{mail}</strong>{EN ? " has an account, a 6-digit code will arrive in a moment." : " tiene una cuenta, en un momento te llegará un código de 6 cifras."}</>}>
      <CodeForm EN={EN} box={box} busy={busy} onSubmit={submitCode} onResend={() => box.resend(mail)} button={EN ? "Check code" : "Comprobar código"} />
    </Screen>
  );

  return (
    <Screen key="email" EN={EN} step={[1, 3]} onBack={() => onView("login")} onClose={onClose} title={EN ? "Recover your password" : "Recupera tu contraseña"}
      desc={EN ? "Enter your account's email and we'll send you a code to create a new one." : "Escribe el correo de tu cuenta y te enviaremos un código para crear una nueva."}>
      <form onSubmit={submitEmail} noValidate className="space-y-4">
        <FormError>{fail}</FormError>
        <Field label={EN ? "Email" : "Correo electrónico"} type="email" name="email" autoComplete="email" autoCapitalize="none" spellCheck={false}
          value={email} onChange={(v) => { setEmail(v); setErr(""); setFail(""); }} error={err} />
        <BusyButton busy={busy} className="btn-primary btn-lg w-full"><MailCheck size={18} aria-hidden /> {EN ? "Send code" : "Enviar código"}</BusyButton>
      </form>
    </Screen>
  );
}
