"use client";
import { useId, useRef, useState } from "react";
import { Eye, EyeOff, Loader2, Lock, ShieldCheck } from "lucide-react";
import Dialog from "@/components/ui/Dialog";
import { api } from "@/lib/api";
import PlatformIcon from "@/components/purchase/PlatformIcon";
import { accessGameName, codeLogin } from "@/lib/paymentProof";
import { isEmail, type LoginKind, loginKind, loginOk, platformLabel, signInHint } from "@/lib/signIn";
import { type AccessState, type Account, accountGame, accountKind, accountLogin, accountProducts, sharersOf, signInOptions, takesSignIn } from "./access";

/**
 * Acceso a la cuenta por un canal aparte del chat: se guarda cifrado, solo lo ve el asesor y se borra solo al terminar el
 * pedido (o a las 24 h). Lo escrito no se guarda en este aparato.
 */
export default function AccessDialog({ open, onClose, EN, base, state }: { open: boolean; onClose: () => void; EN: boolean; base: string; state: AccessState }) {
  // Las que faltan; si ya llegaron todas, puede volver a mandar cualquiera.
  const choices = state.open.length ? state.open : state.accounts;
  const [picked, setPicked] = useState<string | null>(null);
  // Sube cuando la cuenta de la ventana deja de faltar: el formulario de la siguiente empieza vacío.
  const [round, setRound] = useState(0);
  const account = choices.find((a) => a.key === picked) ?? choices[0];
  // La cuenta se fija al abrir: aunque cambie la lista, lo que está escribiendo sigue siendo de la misma.
  if (open && account && account.key !== picked) { setPicked(account.key); if (picked) setRound(round + 1); }
  const game = account && (state.accounts.length > 1 ? accountLogin(account) : accessGameName(accountKind(account)));
  return (
    <Dialog open={open} onClose={onClose} variant="sheet" width={440} keepOnOutside closeOnBack closeLabel={EN ? "Close" : "Cerrar"}
      title={game ? (EN ? `Access to your ${game} account` : `Acceso a tu cuenta de ${game}`) : (EN ? "Access to your account" : "Acceso a tu cuenta")}>
      <AccessForm key={round} EN={EN} base={base} choices={choices} account={account} onPick={setPicked} onDone={onClose} />
    </Dialog>
  );
}

/** Qué tiene que escribir, según con qué inicia sesión. */
function loginLabel(byCode: boolean, kind: LoginKind, via: string | null, EN: boolean): string {
  if (byCode) return EN ? "Your Supercell ID email" : "Correo de tu Supercell ID";
  const name = via && via !== "email" ? platformLabel(via, EN) : "";
  if (kind === "email") return name ? (EN ? `Your ${name} account email` : `Correo de tu cuenta de ${name}`) : EN ? "Your account email" : "Correo de tu cuenta";
  if (kind === "phone") return EN ? `Your ${name} email or phone number` : `Correo o celular de tu ${name}`;
  if (kind === "user") return EN ? `Your ${name} username` : `Usuario de tu cuenta de ${name}`;
  return EN ? "Email or username" : "Correo o usuario";
}

function AccessForm({ EN, base, choices, account, onPick, onDone }: {
  EN: boolean; base: string; choices: Account[];
  /** La cuenta de la que es este acceso. */
  account: Account | undefined; onPick: (key: string) => void; onDone: () => void;
}) {
  const id = useId();
  const [login, setLogin] = useState("");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [same, setSame] = useState(false);
  // Con Supercell ID no hay contraseña: solo su correo (el código llega cuando entramos y va por el chat).
  const byCode = codeLogin(account?.game);
  // Con qué inicia sesión en cada cuenta: lo que eligió al comprar ya viene puesto.
  const [chosen, setChosen] = useState<Record<string, string>>({});
  const [change, setChange] = useState(false);
  const options = account ? signInOptions(account) : [];
  const via = account ? chosen[account.key] ?? account.via ?? null : null;
  const asks = options.length > 0 && (change || !account?.via);
  const hint = account && signInHint(account.game);
  const kind = account ? loginKind(account.game, via) : "any", mail = kind === "email";
  // Otras que faltan y suelen usar esa misma cuenta (los juegos de HoYoverse, los de Riot, los de Epic).
  const others = account && (via || !options.length) ? sharersOf(account, choices).filter((a) => takesSignIn(a, via)) : [];
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  // Ya se le avisó de que con esa cuenta se suele entrar con el usuario: si insiste con su correo, se envía.
  const told = useRef({ what: "", at: 0 });

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!login.trim() || (!byCode && !password) || busy) return;
    if (options.length && !via) { setError(EN ? "Choose how you sign in." : "Elige con qué inicias sesión."); return; }
    if (!loginOk(kind, login)) {
      setError(byCode ? (EN ? "Check the email: it's the one you use for your Supercell ID." : "Revisa el correo: es el que usas en tu Supercell ID.")
        : mail ? (EN ? "Enter your full email (e.g. name@gmail.com), not your username." : "Escribe tu correo completo (ej.: nombre@gmail.com), no tu usuario.")
          : EN ? "Enter your email or phone number, not your username." : "Escribe tu correo o tu celular, no tu usuario.");
      return;
    }
    const what = `${via} ${login.trim()}`, again = told.current.what === what;
    if (kind === "user" && via && isEmail(login) && (!again || e.timeStamp - told.current.at < 800)) { // un doble clic no es insistir
      if (!again) told.current = { what, at: e.timeStamp };
      const name = platformLabel(via, EN);
      setError(EN ? `With ${name} you sign in with your username, not your email. If you're sure, tap the button again.` : `Con ${name} se entra con tu usuario, no con tu correo. Si estás seguro, toca el botón otra vez.`);
      return;
    }
    setBusy(true);
    setError("");
    // El servidor recibe qué producto es (su código) y anota el nombre que tiene en el pedido.
    const send = (items: string[]) => api<{ success: boolean; items?: string[] }>(`${base}/access`, {
      method: "POST",
      body: JSON.stringify({ login: login.trim(), password: byCode ? "" : password, items, ...(via ? { platform: via } : {}) }),
    });
    const items = [account, ...(same ? others : [])].flatMap((a) => a?.refs[0] ?? []);
    let { data, error: err, status } = await send(items);
    // Un servidor que aún no sabe de productos guarda un solo acceso por envío.
    for (const id of data?.success && !data.items ? items.slice(1) : []) ({ data, error: err, status } = await send([id]));
    setBusy(false);
    if (!data?.success) { setError(status === 0 ? err! : EN ? "Couldn't send. Try again." : (err || "No se pudo enviar. Inténtalo de nuevo.")); return; }
    setPassword("");
    onDone();
  }

  return (
    <form onSubmit={submit} autoComplete="off" className="space-y-4" aria-describedby={error ? `${id}-e` : undefined}>
      <p className="flex items-start gap-2.5 rounded-xl bg-ok-soft p-3 text-[13px] leading-relaxed text-ink">
        <ShieldCheck size={20} aria-hidden className="mt-0.5 flex-shrink-0 text-ok" />
        {byCode ? (EN ? "We only need your email: Supercell ID has no password. It's stored encrypted and deleted automatically when your order ends (max. 24 h). When we sign in you'll get a code: send it in the chat."
            : "Solo necesitamos tu correo: Supercell ID no usa contraseña. Se guarda cifrado y se borra solo al terminar tu pedido (máx. 24 h). Cuando entremos te llegará un código: mándalo por el chat.")
          : EN ? "It's stored encrypted, only our team sees it and it's deleted automatically when your order ends (max. 24 h). If you get a verification code, send it in the chat."
            : "Se guarda cifrado, solo lo ve nuestro equipo y se borra solo al terminar tu pedido (máx. 24 h). Si te llega un código de verificación, mándalo por el chat."}
      </p>
      {account && (choices.length > 1 ? (
        <fieldset>
          <legend className="field-label">{EN ? "Which product is this account for?" : "¿Para qué producto es esta cuenta?"}</legend>
          <div className="space-y-2">
            {choices.map((a) => (
              <label key={a.key} className="flex min-h-12 cursor-pointer items-center gap-3 rounded-xl border border-line px-3.5 py-2 transition-colors has-[:checked]:border-primary has-[:checked]:bg-primary-soft">
                <input type="radio" name={`${id}-a`} checked={a === account} onChange={() => { onPick(a.key); setSame(false); setChange(false); setError(""); }} className="h-[18px] w-[18px] flex-shrink-0 accent-[var(--primary)]" />
                <span className="min-w-0">
                  <span className="block text-sm font-semibold leading-snug text-ink [overflow-wrap:anywhere]">{accountProducts(a, EN)}</span>
                  <span className="block text-[13px] text-muted">{accountGame(a)}</span>
                </span>
              </label>
            ))}
          </div>
        </fieldset>
      ) : (
        <p className="text-sm leading-snug text-muted [overflow-wrap:anywhere]">{EN ? "For" : "Para"} <b className="font-semibold text-ink">{accountProducts(account, EN)}</b> · {accountGame(account)}</p>
      ))}
      {asks && account ? (
        <fieldset aria-describedby={hint ? `${id}-w` : undefined}>
          <legend className="field-label">{EN ? `How do you sign in to ${accountGame(account)}?` : `¿Con qué inicias sesión en ${accountGame(account)}?`}</legend>
          <div className="grid grid-cols-2 gap-2">
            {options.map((o) => (
              <label key={o} className={`relative flex min-h-11 cursor-pointer items-center gap-2 rounded-xl border border-line px-3 py-1.5 text-sm font-semibold leading-tight text-ink transition-colors has-[:checked]:border-primary has-[:checked]:bg-primary-soft has-[:checked]:text-primary has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-primary ${o === "ptc" ? "col-span-2" : ""}`}>
                <input type="radio" name={`${id}-v`} checked={o === via} onChange={() => { setChosen({ ...chosen, [account.key]: o }); setSame(false); setError(""); }}
                  autoFocus={change && o === via} className="sr-only" />
                <span aria-hidden className="flex-shrink-0"><PlatformIcon id={o} size={18} /></span>
                <span className="min-w-0">{platformLabel(o, EN)}</span>
              </label>
            ))}
          </div>
          {hint && <p id={`${id}-w`} className="mt-2 text-[13px] leading-snug text-muted">{hint[EN ? 1 : 0]}</p>}
        </fieldset>
      ) : options.length > 0 && via && (
        <p className="flex items-center gap-2 text-sm text-muted">
          <span aria-hidden className="flex-shrink-0 text-ink"><PlatformIcon id={via} size={18} /></span>
          <span className="min-w-0 flex-1">{EN ? "You sign in with" : "Inicias sesión con"} <b className="font-semibold text-ink">{platformLabel(via, EN)}</b></span>
          <button type="button" onClick={() => setChange(true)} className="btn btn-ghost btn-sm -mr-2 min-h-11">{EN ? "Change" : "Cambiar"}</button>
        </p>
      )}
      <div>
        <label htmlFor={`${id}-l`} className="field-label">{loginLabel(byCode, kind, via, EN)}</label>
        <input id={`${id}-l`} value={login} onChange={(e) => { setLogin(e.target.value); setError(""); }} maxLength={200} inputMode={mail ? "email" : undefined} autoComplete="off" autoCapitalize="none" spellCheck={false} required
          name="ks-account-login" aria-describedby={mail && !byCode ? `${id}-h` : undefined} className="field" />
        {mail && !byCode && <p id={`${id}-h`} className="mt-1 text-[13px] text-muted">{EN ? "Your email, not your username: we can't sign in with the username." : "Tu correo, no tu nombre de usuario: con el usuario no podemos entrar."}</p>}
      </div>
      {!byCode && <div>
        <label htmlFor={`${id}-p`} className="field-label">{EN ? "Password" : "Contraseña"}</label>
        <span className="relative block">
          <input id={`${id}-p`} value={password} onChange={(e) => setPassword(e.target.value)} maxLength={200} required
            type={show ? "text" : "password"} autoComplete="new-password" autoCapitalize="none" spellCheck={false} name="ks-account-secret" data-1p-ignore data-lpignore="true" className="field pr-12" />
          <button type="button" onClick={() => setShow((v) => !v)} aria-pressed={show} aria-label={show ? (EN ? "Hide password" : "Ocultar contraseña") : (EN ? "Show password" : "Mostrar contraseña")}
            className="btn btn-ghost btn-icon absolute right-0.5 top-px">
            {show ? <EyeOff size={18} aria-hidden /> : <Eye size={18} aria-hidden />}
          </button>
        </span>
      </div>}
      {others.length > 0 && (
        <label className="flex min-h-11 cursor-pointer items-center gap-3 text-sm leading-snug text-ink">
          <input type="checkbox" checked={same} onChange={(e) => setSame(e.target.checked)} className="h-[18px] w-[18px] flex-shrink-0 accent-[var(--primary)]" />
          <span>{EN ? "I use this same account for " : "Uso esta misma cuenta para "}{others.map((a) => `${accountProducts(a, EN)} (${accountGame(a)})`).join(EN ? " and " : " y ")}</span>
        </label>
      )}
      {error && <p id={`${id}-e`} role="alert" className="field-error">{error}</p>}
      <button type="submit" disabled={busy || !login.trim() || (!byCode && !password)} className="btn btn-success w-full">
        {busy ? <Loader2 size={17} aria-hidden className="animate-spin" /> : <Lock size={17} aria-hidden />} {EN ? "Send securely" : "Enviar de forma segura"}
      </button>
    </form>
  );
}
