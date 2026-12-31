"use client";

import { useEffect, useRef, useState, useSyncExternalStore, type FormEvent, type KeyboardEvent } from "react";
import Image from "next/image";
import { ArrowLeft, ChevronDown, CircleAlert, Clock, Eye, EyeOff, Loader2, LockKeyhole, MessageCircle, ReceiptText, Truck } from "lucide-react";
import { AdminLoginError, lastAdminEmail, useAdminAuth } from "@/context/AdminAuthContext";
import { ThemeButton } from "@/components/ui/ThemeToggle";
import { clearDrafts } from "./chat/store";
import { safeNext } from "@/lib/loginGuard";
import { toneBox } from "@/lib/tones";

const never = () => () => {};
/** A dónde se quería ir: lo dice proxy.ts en ?next=…; si el panel mandó aquí al vencer la sesión, la página de antes. */
function wanted(): string | null {
  const next = new URLSearchParams(window.location.search).get("next");
  if (next) return safeNext(next);
  try {
    const from = new URL(document.referrer);
    if (from.origin === window.location.origin && /^\/admin(?!\/login)/.test(from.pathname)) return safeNext(from.pathname + from.search);
  } catch { /* se abrió directamente */ }
  return null;
}
const hasNext = () => new URLSearchParams(window.location.search).has("next");
const clock = (ms: number) => { const s = Math.max(0, Math.ceil(ms / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; };

const TASKS = [
  { Icon: ReceiptText, title: "Pedidos y pagos", text: "Revisa las capturas y confirma cada pago." },
  { Icon: MessageCircle, title: "Chats con clientes", text: "Responde y resuelve en el mismo pedido." },
  { Icon: Truck, title: "Entregas", text: "Marca lo entregado y mira lo que falta." },
];

export default function AdminLoginPage() {
  const { loginAdmin } = useAdminAuth();

  const [step, setStep] = useState<"password" | "code">("password");
  const [cred, setCred] = useState({ email: "", password: "" }); // para mandarlos otra vez junto con el código
  const [error, setError] = useState<{ text: string; code: string } | null>(null);
  const [sending, setSending] = useState(false);
  const [showPass, setShowPass] = useState(false);
  const [caps, setCaps] = useState(false);
  const [lockedUntil, setLockedUntil] = useState(0);
  const [now, setNow] = useState(0);
  const savedEmail = useSyncExternalStore(never, lastAdminEmail, () => "");
  const comesBack = useSyncExternalStore(never, hasNext, () => false);

  const busy = useRef(false); // un doble toque no gasta dos de los cinco intentos
  const passInput = useRef<HTMLInputElement>(null), codeInput = useRef<HTMLInputElement>(null);

  const wait = lockedUntil - now;
  const locked = lockedUntil > 0 && wait > 0;
  useEffect(() => {
    if (!lockedUntil) return;
    const t = setInterval(() => {
      setNow(Date.now());
      if (Date.now() >= lockedUntil) { setLockedUntil(0); setError(null); }
    }, 1000);
    return () => clearInterval(t);
  }, [lockedUntil]);
  useEffect(() => { if (step === "code") codeInput.current?.focus(); }, [step]);

  async function submit(ev: FormEvent<HTMLFormElement>) {
    ev.preventDefault();
    if (busy.current || locked) return;
    // Se leen del formulario: lo que rellena el navegador solo no siempre pasa por React.
    const form = new FormData(ev.currentTarget);
    const who = step === "password" ? { email: String(form.get("email") ?? "").trim(), password: String(form.get("password") ?? "") } : cred;
    const code = String(form.get("code") ?? "").replace(/\D/g, "");
    if (step === "code" && code.length !== 6) {
      setError({ text: "El código tiene 6 cifras.", code: "TOTP_WRONG" });
      codeInput.current?.focus();
      return;
    }
    busy.current = true;
    setSending(true);
    setError(null);
    try {
      const before = lastAdminEmail().toLowerCase();
      await loginAdmin(who.email, who.password, step === "code" ? { code, remember: form.get("remember") === "on" } : undefined);
      if (before !== who.email.toLowerCase()) clearDrafts(); // lo que otra persona dejó a medias en este equipo
      // Carga la página entera: el panel lee de la dirección qué sección o chat abrir. «Entrando…» sigue hasta entonces.
      window.location.replace(wanted() ?? "/admin");
    } catch (e) {
      busy.current = false;
      setSending(false);
      const err = e instanceof AdminLoginError ? e : new AdminLoginError("No se pudo entrar. Inténtalo de nuevo.");
      if (err.code === "TOTP_REQUIRED") { setCred(who); setStep("code"); return; }
      if (err.code === "LOCKED") { setNow(Date.now()); setLockedUntil(Date.now() + (err.retryAfter || 900) * 1000); }
      setError({ text: err.message, code: err.code });
      const field = step === "code" ? codeInput : passInput;
      requestAnimationFrame(() => { field.current?.focus(); field.current?.select(); });
    }
  }

  const back = () => { setCred({ ...cred, password: "" }); setStep("password"); setError(null); setShowPass(false); };
  const watchCaps = (e: KeyboardEvent<HTMLInputElement>) => setCaps(e.getModifierState?.("CapsLock") ?? false);
  const wrong = error?.code === "BAD_CREDENTIALS" || error?.code === "TOTP_WRONG";
  const describedBy = error ? "login-error" : undefined;

  const alertBox = error && (
    <div id="login-error" role="alert" className="flex items-start gap-2.5 rounded-xl px-3.5 py-3 text-sm font-semibold leading-snug" style={toneBox(locked ? "warn" : "danger")}>
      {locked ? <Clock size={18} className="mt-px flex-shrink-0" aria-hidden /> : <CircleAlert size={18} className="mt-px flex-shrink-0" aria-hidden />}
      <span>{locked ? "Demasiados intentos fallidos. Por seguridad hay que esperar unos minutos." : error.text}</span>
    </div>
  );
  const button = (
    <button type="submit" disabled={sending || locked} className={`btn btn-lg w-full disabled:opacity-100 ${locked ? "btn-secondary" : "btn-primary"}`}>
      {sending ? <><Loader2 size={18} className="animate-spin" aria-hidden /> Entrando…</>
        : locked ? <span className="tabular-nums">Podrás intentarlo en {clock(wait)}</span>
        : "Entrar al panel"}
    </button>
  );

  return (
    <div className="flex min-h-dvh bg-page">
      {/* Sin cabecera, el iPhone difumina lo de arriba (ver Topbar en panel/shell): le basta una franja lisa de más de 10 px. */}
      <div aria-hidden className="pointer-events-none fixed inset-x-0 top-0 z-10 h-3 bg-page lg:hidden" />
      {/* Lado de marca: solo en computadora (en el celular, directo al formulario) */}
      <aside data-theme="dark" className="relative hidden w-[46%] max-w-[760px] flex-col justify-between overflow-hidden p-12 text-ink lg:flex xl:p-16" style={{ background: "var(--hero-bg)" }}>
        <Image src="/brand/kidstore-isotipo.png" alt="" aria-hidden width={720} height={672} priority
          className="pointer-events-none absolute -bottom-24 -right-40 h-auto w-[620px] select-none opacity-[0.14]" />
        <Image src="/brand/kidstore-imagotipo.png" alt="KidStore" width={184} height={48} priority className="relative h-12 w-auto self-start" />
        <div className="relative max-w-md">
          <h2 className="text-balance text-[34px] font-bold leading-tight">Todo lo de la tienda, en un solo lugar</h2>
          <ul className="mt-9 space-y-6">
            {TASKS.map(({ Icon, title, text }) => (
              <li key={title} className="flex items-start gap-4">
                <span className="flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-xl bg-primary-soft text-primary"><Icon size={21} aria-hidden /></span>
                <span>
                  <span className="block text-base font-bold">{title}</span>
                  <span className="mt-0.5 block text-sm text-muted">{text}</span>
                </span>
              </li>
            ))}
          </ul>
        </div>
        <p className="relative text-[13px] text-muted">Panel privado del equipo de KidStore</p>
      </aside>

      <main className="relative flex flex-1 flex-col items-center px-5 pb-10 pt-20 sm:justify-center sm:py-16">
        <div className="absolute right-4 top-4"><ThemeButton /></div>
        <div className="w-full max-w-[400px]">
          <Image src="/brand/kidstore-imagotipo.png" alt="KidStore" width={161} height={42} priority className="mb-9 h-[42px] w-auto lg:hidden" />

          {step === "password" ? (
            <>
              <h1 className="text-[28px] font-bold leading-tight text-ink">Entra al panel</h1>
              <p className="mt-2 text-[15px] leading-relaxed text-muted">
                {comesBack ? "Tu sesión se cerró. Entra otra vez y sigues donde estabas." : "Solo para el equipo de KidStore."}
              </p>
              <form key="password" onSubmit={submit} className="mt-7 space-y-5">
                {alertBox}
                <div>
                  <label htmlFor="admin-email" className="field-label">Correo</label>
                  <input key={savedEmail} id="admin-email" name="email" type="email" required autoComplete="username" autoCapitalize="none" spellCheck={false}
                    defaultValue={cred.email || savedEmail} aria-invalid={wrong || undefined} aria-describedby={describedBy} className="field" />
                </div>
                <div>
                  <label htmlFor="admin-password" className="field-label">Contraseña</label>
                  <div className="relative">
                    <input ref={passInput} id="admin-password" name="password" type={showPass ? "text" : "password"} required autoComplete="current-password"
                      autoCapitalize="none" spellCheck={false} onKeyDown={watchCaps} onKeyUp={watchCaps} onBlur={() => setCaps(false)}
                      aria-invalid={wrong || undefined} aria-describedby={[describedBy, caps ? "caps-on" : ""].filter(Boolean).join(" ") || undefined} className="field pr-12" />
                    <button type="button" onClick={() => setShowPass((v) => !v)} aria-pressed={showPass} aria-label={showPass ? "Ocultar la contraseña" : "Mostrar la contraseña"}
                      className="absolute inset-y-0 right-0 flex w-12 items-center justify-center rounded-r-xl text-subtle hover:text-ink">
                      {showPass ? <EyeOff size={19} aria-hidden /> : <Eye size={19} aria-hidden />}
                    </button>
                  </div>
                  {caps && <p id="caps-on" className="field-help text-warn">Tienes activadas las mayúsculas.</p>}
                </div>
                {button}
              </form>
              {locked && (
                <details className="group mt-6 rounded-xl border border-line-soft bg-card px-4 text-sm text-muted">
                  <summary className="flex min-h-11 list-none items-center justify-between gap-3 font-semibold text-ink [&::-webkit-details-marker]:hidden">
                    ¿No fuiste tú, o es urgente? <ChevronDown size={18} className="flex-shrink-0 text-subtle transition-transform group-open:rotate-180" aria-hidden />
                  </summary>
                  <p className="pb-4 leading-relaxed">
                    Si alguien está probando contraseñas, esta espera puede repetirse. Entra desde un celular o una computadora donde ya hayas usado el panel:
                    ahí no afecta. Si no tienes otro a mano, reinicia el servicio front-kidstore en Railway.
                  </p>
                </details>
              )}
            </>
          ) : (
            <>
              <span className="mb-5 flex h-12 w-12 items-center justify-center rounded-2xl bg-primary-soft text-primary"><LockKeyhole size={23} aria-hidden /></span>
              <h1 className="text-[28px] font-bold leading-tight text-ink">Ahora, tu código</h1>
              <p className="mt-2 text-[15px] leading-relaxed text-muted">Abre tu app de códigos en el celular y escribe las 6 cifras de KidStore. Cambian cada 30 segundos.</p>
              <form key="code" onSubmit={submit} className="mt-7 space-y-5">
                {alertBox}
                <div>
                  <label htmlFor="admin-code" className="field-label">Código de 6 cifras</label>
                  <input ref={codeInput} id="admin-code" name="code" type="text" inputMode="numeric" autoComplete="one-time-code" maxLength={7} required placeholder="000000"
                    onInput={(e) => { e.currentTarget.value = e.currentTarget.value.replace(/\D/g, "").slice(0, 6); }}
                    aria-invalid={wrong || undefined} aria-describedby={describedBy}
                    className="field min-h-16 pl-[calc(14px+0.35em)] text-center text-[28px]! font-bold tabular-nums tracking-[0.35em] placeholder:font-medium placeholder:opacity-40" />
                </div>
                <label className="flex min-h-11 cursor-pointer items-center gap-3 text-sm text-ink">
                  <input type="checkbox" name="remember" className="h-5 w-5 flex-shrink-0 accent-[var(--primary)]" />
                  No volver a pedirlo en este equipo durante 30 días
                </label>
                {button}
                <button type="button" onClick={back} disabled={sending} className="btn btn-ghost w-full"><ArrowLeft size={17} aria-hidden /> Volver</button>
              </form>
              <details className="mt-6 rounded-xl border border-line-soft bg-card px-4 text-sm text-muted">
                <summary className="flex min-h-11 items-center font-semibold text-ink">¿Perdiste el celular?</summary>
                <p className="pb-4 leading-relaxed">
                  En Railway, abre el servicio front-kidstore (el de la página), entra a <strong className="text-ink">Variables</strong> y borra <strong className="break-all text-ink">ADMIN_TOTP_SECRET</strong>.
                  Cuando termine de reiniciar, entrarás solo con tu contraseña.
                </p>
              </details>
            </>
          )}
        </div>
      </main>
    </div>
  );
}
