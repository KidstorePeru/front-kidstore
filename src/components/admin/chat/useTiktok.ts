"use client";
// Lo que hace el equipo con el QR de TikTok: leerlo de la captura y mandarlo, decir que ya entró o pedir que se repita.
import { useEffect, useRef, useState } from "react";
import { BAD_USER, NO_QR, OTHER_QR, type TiktokLive, tiktokLive } from "./tiktok";
import { tiktokUser } from "@/lib/tiktok";
import { findTiktokQr, postTiktok, type TiktokAgain, type TiktokAsk, type TiktokQr } from "./tiktokSend";

/** Con la hora de este equipo y el paso al segundo: el QR y el «Estoy listo» se vencen entre una lectura y otra. */
export function useNow(on: boolean) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!on) return;
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [on]);
  return now;
}

export function useTiktok(dbId: string, t: TiktokLive | null, onState: (t: TiktokLive) => void) {
  const [busy, setBusy] = useState<"" | "read" | TiktokAsk["action"]>("");
  /** `id`: el paso del que habla. Al llegar otro ya no viene al caso, salvo que diga que el QR no salió (`unsent`). */
  const [error, setError] = useState<{ text: string; id: number; retry?: boolean; code?: string; unsent?: boolean } | null>(null);
  /** Paso que había al mandar un QR que se quedó sin respuesta: si el chat trae otro más nuevo, sí llegó. */
  const [lost, setLost] = useState<number | null>(null);
  const last = useRef<TiktokQr | null>(null); // solo aquí, para «Reintentar»: ni en el estado ni en el navegador
  const at = useRef(t?.id ?? 0); // leer la imagen tarda: se manda con el paso de ese momento
  useEffect(() => { at.current = t?.id ?? 0; }, [t]);
  // El QR se quedó sin respuesta, pero el chat ya lo trae: sí le llegó.
  const arrived = lost !== null && t?.step === "qr" && t.id > lost;
  if (arrived) { setLost(null); setError(null); }

  async function post(ask: TiktokAsk) {
    setBusy(ask.action); setError(null); setLost(null);
    let r = await postTiktok(dbId, ask);
    // Tocó «Pedir otro QR» justo ahora: este sirve igual y no hay tiempo de capturar otro. Si ya tiene un QR (pudo mandárselo
    // otra persona del equipo), reenviarlo borraría ese: decide quien lo pegó, con «Reintentar».
    // Igual con el código: tocó «Ya aprobé» o «Pedir otro» mientras se elegía a dónde se lo mandó, y TikTok lo sigue pidiendo.
    const now = r.code === "STEP_CHANGED" ? r.tiktok?.step : null;
    if (now && (ask.action === "qr" ? now === "waiting" : ask.action === "code" && ["approved", "expired", "waiting"].includes(now))) r = await postTiktok(dbId, { ...ask, id: r.tiktok!.id });
    setBusy("");
    const next = tiktokLive(r.tiktok);
    if (next) onState(next);
    if (!r.error) return true;
    setError({ text: r.error, id: next?.id ?? ask.id, retry: r.retry, code: r.code, unsent: ask.action === "qr" && r.retry });
    if (ask.action === "qr" && r.unsure) setLost(ask.id);
    return false;
  }
  async function send({ url, look }: TiktokQr) {
    last.current = { url, look };
    const ok = await post({ action: "qr", url, look, id: at.current });
    if (ok) last.current = null;
    return ok;
  }
  return {
    busy, error: error && (error.unsent || error.id === (t?.id ?? 0)) ? error : null, arrived,
    clear: () => { last.current = null; setError(null); setLost(null); },
    send,
    retry: () => (last.current ? send(last.current) : Promise.resolve(false)),
    /** Imágenes pegadas, arrastradas o elegidas: se leen aquí y no se suben. */
    take: async (files: File[]) => {
      if (busy || !files.length) return false;
      setBusy("read"); setError(null); setLost(null);
      const found = await findTiktokQr(files);
      if (found.url !== null) return send(found);
      setBusy(""); setError({ text: found.other ? OTHER_QR : NO_QR, id: at.current });
      return false;
    },
    /** Lo escribió mal al comprar: cambia a quién van las monedas. */
    fix: async (raw: string) => {
      const user = tiktokUser(raw);
      if (user) return post({ action: "user", user, id: at.current });
      setError({ text: BAD_USER, id: at.current });
      return false;
    },
    move: (action: "open" | "again", more: TiktokAgain = {}) => post({ action, id: at.current, ...more }),
    /** TikTok pide un código y dice a dónde lo mandó: se lo pedimos en su página. */
    askCode: (via: "phone" | "email") => post({ action: "code", via, id: at.current }),
  };
}
export type TiktokDesk = ReturnType<typeof useTiktok>;
