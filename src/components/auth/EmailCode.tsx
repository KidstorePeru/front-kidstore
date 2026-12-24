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
  const [wait, setWait] = useState(0); // segundos para poder reenviar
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
    await requestEmailCode(email.trim(), purpose, username);
    sent.current = { email: to, at: Date.now() };
    setCode("");
    setFail("");
    setWait(60);
  }
  async function resend(email: string, username?: string) {
    try { await send(email, username, true); } catch (e) { setFail(failOf(e).message || (EN ? "Couldn't resend the code." : "No se pudo reenviar el código.")); }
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
  return { code, setCode, fail, setFail, wait, send, resend, check };
}

export function CodeForm({ EN, box, busy, onSubmit, onResend, button }: {
  EN: boolean; box: ReturnType<typeof useEmailCode>; busy: boolean; onSubmit: (code: string) => void; onResend: () => void; button: string;
}) {
  const input = useRef<HTMLInputElement>(null);
  const { code, setCode, fail, setFail, wait } = box;
  return (
    <form noValidate className="space-y-5"
      onSubmit={(ev) => {
        ev.preventDefault();
        if (busy) return;
        if (code.length < 6) { setFail(EN ? "Enter the 6 digits." : "Escribe las 6 cifras."); input.current?.focus(); return; }
        onSubmit(code);
      }}>
      <FormError>{fail}</FormError>
      <CodeInput EN={EN} value={code} inputRef={input} invalid={!!fail && !code} onComplete={(c) => { if (!busy) onSubmit(c); }}
        onChange={(v) => { setCode(v); if (fail) setFail(""); }} describedBy="codigo-ayuda" />
      <BusyButton busy={busy} className="btn-primary btn-lg w-full">{button}</BusyButton>
      <div id="codigo-ayuda" className="rounded-xl bg-sunken px-4 py-3 text-sm leading-relaxed text-muted">
        {EN ? "It lasts 10 minutes. If you can't see it, check Spam or Promotions." : "Vale 10 minutos. Si no lo ves, mira en Spam o Promociones."}{" "}
        {wait > 0
          ? <span className="whitespace-nowrap tabular-nums">{EN ? `Resend in ${wait} s` : `Reenviar en ${wait} s`}</span>
          : <button type="button" onClick={onResend} disabled={busy} className="font-semibold text-primary underline-offset-4 hover:underline">{EN ? "Resend code" : "Reenviar código"}</button>}
      </div>
    </form>
  );
}
