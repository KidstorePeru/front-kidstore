"use client";
// El código que llega al correo: para crear cuenta, recuperar la contraseña y cambiar de correo.
import { useEffect, useRef, useState } from "react";
import { failOf, useAuth, type CodePurpose } from "@/context/AuthContext";
import { BusyButton, CodeInput, FormError } from "./FormKit";

const CODE_MS = 9 * 60_000; // el código vale 10 minutos

/** Envío y comprobación del código: no pide otro si el último sigue valiendo, ni vuelve a comprobar el que ya se usó. */
export function useEmailCode(EN: boolean, purpose: CodePurpose) {
  const { requestEmailCode, verifyCode } = useAuth();
  const [code, setCode] = useState("");
  const [fail, setFail] = useState("");
  const [note, setNote] = useState(false); // el código que vale es el que se envió hace un momento
  const [wait, setWait] = useState(0); // segundos para poder reenviar
  const [sending, setSending] = useState(false);
  const sent = useRef<{ email: string; at: number } | null>(null);

  useEffect(() => {
    if (wait <= 0) return;
    const t = window.setTimeout(() => setWait(wait - 1), 1000);
    return () => window.clearTimeout(t);
  }, [wait]);

  /** Lanza el error si no se pudo enviar. */
  async function send(email: string, username?: string, force = false) {
    const to = email.trim().toLowerCase();
    if (!force && sent.current?.email === to && Date.now() - sent.current.at < CODE_MS) return;
    let already = false;
    try { await requestEmailCode(email.trim(), purpose, username); } catch (e) {
      // «Espera 60 segundos»: ya salió un código para este correo (se cortó la conexión o se recargó la página). Ese sirve.
      const { status, code: why, message } = failOf(e);
      already = !force && status === 429 && (why === "WAIT" || /60 se[gc]/.test(message));
      if (!already) throw e;
    }
    sent.current = { email: to, at: Date.now() };
    setCode("");
    setFail("");
    setNote(already);
    setWait(60);
  }
  async function resend(email: string, username?: string) {
    if (sending) return;
    setSending(true);
    try { await send(email, username, true); } catch (e) { setFail(failOf(e).message || (EN ? "Couldn't resend the code." : "No se pudo reenviar el código.")); }
    setSending(false);
  }
  /** El permiso, o null (con su aviso ya puesto). */
  async function check(email: string, value: string) {
    setFail("");
    try {
      const { verifyToken } = await verifyCode(email.trim(), value, purpose);
      sent.current = null; // ya se gastó: si hiciera falta otro, se envía uno nuevo
      return verifyToken;
    } catch (e) {
      const { status, message } = failOf(e);
      setFail(message || (EN ? "Incorrect or expired code." : "Código incorrecto o vencido."));
      if (status) setCode(""); // sin conexión no se borra: basta con volver a intentarlo
      if (status === 404 || status === 410 || status === 429) { sent.current = null; setWait(0); }
      return null;
    }
  }
  return { code, setCode, fail, setFail, note, wait, sending, send, resend, check };
}

export function CodeForm({ EN, box, busy, onSubmit, onResend, button }: {
  EN: boolean; box: ReturnType<typeof useEmailCode>; busy: boolean; onSubmit: (code: string) => void; onResend: () => void; button: string;
}) {
  const input = useRef<HTMLInputElement>(null);
  const { code, setCode, fail, setFail, note, wait, sending } = box;
  return (
    <form noValidate className="space-y-5"
      onSubmit={(ev) => {
        ev.preventDefault();
        if (busy) return;
        if (code.length < 6) { setFail(EN ? "Enter the 6 digits." : "Escribe las 6 cifras."); input.current?.focus(); return; }
        onSubmit(code);
      }}>
      <FormError>{fail}</FormError>
      {note && !fail && <p role="status" className="text-sm font-medium text-ink">{EN ? "We sent it to you a moment ago: use that same code." : "Te lo enviamos hace un momento: usa ese mismo código."}</p>}
      <CodeInput EN={EN} value={code} inputRef={input} invalid={!!fail && !code} onComplete={(c) => { if (!busy) onSubmit(c); }}
        onChange={(v) => { setCode(v); if (fail) setFail(""); }} describedBy="codigo-ayuda" />
      <BusyButton busy={busy} className="btn-primary btn-lg w-full">{button}</BusyButton>
      <div id="codigo-ayuda" className="rounded-xl bg-sunken px-4 py-3 text-sm leading-relaxed text-muted">
        {EN ? "It lasts 10 minutes. If you can't see it, check Spam or Promotions." : "Vale 10 minutos. Si no lo ves, mira en Spam o Promociones."}{" "}
        {wait > 0
          ? <span className="whitespace-nowrap tabular-nums">{EN ? `Resend in ${wait} s` : `Reenviar en ${wait} s`}</span>
          : <button type="button" onClick={onResend} disabled={busy || sending} className="font-semibold text-primary underline-offset-4 hover:underline">{sending ? (EN ? "Sending…" : "Enviando…") : (EN ? "Resend code" : "Reenviar código")}</button>}
      </div>
    </form>
  );
}
