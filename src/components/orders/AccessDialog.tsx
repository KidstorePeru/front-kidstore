"use client";
import { useId, useState } from "react";
import { Eye, EyeOff, Loader2, Lock, ShieldCheck } from "lucide-react";
import Dialog from "@/components/ui/Dialog";
import { api } from "@/lib/api";
import { type DeliveryKind, accessGameName } from "@/lib/paymentProof";

/**
 * Acceso a la cuenta por un canal aparte del chat: se guarda cifrado, solo lo ve el asesor y se borra solo al terminar el
 * pedido (o a las 24 h). Lo escrito no se guarda en este aparato.
 */
export default function AccessDialog({ open, onClose, EN, base, kind }: { open: boolean; onClose: () => void; EN: boolean; base: string; kind: DeliveryKind }) {
  const game = accessGameName(kind);
  return (
    <Dialog open={open} onClose={onClose} variant="sheet" width={440} keepOnOutside closeOnBack closeLabel={EN ? "Close" : "Cerrar"}
      title={game ? (EN ? `Access to your ${game} account` : `Acceso a tu cuenta de ${game}`) : (EN ? "Access to your account" : "Acceso a tu cuenta")}>
      <AccessForm EN={EN} base={base} onDone={onClose} />
    </Dialog>
  );
}

function AccessForm({ EN, base, onDone }: { EN: boolean; base: string; onDone: () => void }) {
  const id = useId();
  const [login, setLogin] = useState("");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!login.trim() || !password || busy) return;
    setBusy(true);
    setError("");
    const { data, error: err, status } = await api<{ success: boolean }>(`${base}/access`, {
      method: "POST",
      body: JSON.stringify({ login: login.trim(), password }),
    });
    setBusy(false);
    if (!data?.success) { setError(status === 0 ? err! : EN ? "Couldn't send. Try again." : (err || "No se pudo enviar. Inténtalo de nuevo.")); return; }
    setPassword("");
    onDone();
  }

  return (
    <form onSubmit={submit} autoComplete="off" className="space-y-4" aria-describedby={error ? `${id}-e` : undefined}>
      <p className="flex items-start gap-2.5 rounded-xl bg-ok-soft p-3 text-[13px] leading-relaxed text-ink">
        <ShieldCheck size={20} aria-hidden className="mt-0.5 flex-shrink-0 text-ok" />
        {EN ? "It's stored encrypted, only our team sees it and it's deleted automatically when your order ends (max. 24 h). If you get a verification code, send it in the chat."
            : "Se guarda cifrado, solo lo ve nuestro equipo y se borra solo al terminar tu pedido (máx. 24 h). Si te llega un código de verificación, mándalo por el chat."}
      </p>
      <div>
        <label htmlFor={`${id}-l`} className="field-label">{EN ? "Email or username" : "Correo o usuario"}</label>
        <input id={`${id}-l`} value={login} onChange={(e) => setLogin(e.target.value)} maxLength={200} autoComplete="off" autoCapitalize="none" spellCheck={false} required
          name="ks-account-login" className="field" />
      </div>
      <div>
        <label htmlFor={`${id}-p`} className="field-label">{EN ? "Password" : "Contraseña"}</label>
        <span className="relative block">
          <input id={`${id}-p`} value={password} onChange={(e) => setPassword(e.target.value)} maxLength={200} required
            type={show ? "text" : "password"} autoComplete="new-password" autoCapitalize="none" spellCheck={false} name="ks-account-secret" data-1p-ignore data-lpignore="true" className="field pr-12" />
          <button type="button" onClick={() => setShow((v) => !v)} aria-pressed={show} aria-label={show ? (EN ? "Hide password" : "Ocultar contraseña") : (EN ? "Show password" : "Mostrar contraseña")}
            className="btn btn-ghost btn-icon absolute right-0.5 top-px">
            {show ? <EyeOff size={18} aria-hidden /> : <Eye size={18} aria-hidden />}
          </button>
        </span>
      </div>
      {error && <p id={`${id}-e`} role="alert" className="field-error">{error}</p>}
      <button type="submit" disabled={busy || !login.trim() || !password} className="btn btn-success w-full">
        {busy ? <Loader2 size={17} aria-hidden className="animate-spin" /> : <Lock size={17} aria-hidden />} {EN ? "Send securely" : "Enviar de forma segura"}
      </button>
    </form>
  );
}
