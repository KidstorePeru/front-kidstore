"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { api } from "@/lib/api";
import { realNow } from "@/lib/clock";
import { type ChatMessage, hasCode, newClientId } from "@/lib/orderChat";

/** Mensaje que está saliendo de este aparato (o que no pudo salir). */
export interface OutItem {
  clientId: string;
  kind: "text" | "image";
  text: string;
  /** Imagen: JPEG en base64 y su vista previa. */
  data?: string;
  preview?: string;
  state: "queued" | "sending" | "sent" | "failed";
  error?: string;
  /** Falló por la señal: puede que sí haya llegado, así que se comprueba antes de volver a mandarlo. */
  net?: boolean;
  /** El servidor no lo acepta (TikTok: parecía un código o una contraseña): no se reintenta y su texto ya se borró. */
  barred?: boolean;
  /** Número que le dio el servidor. */
  id?: number;
  at: string;
  /** Último mensaje que había en el chat al escribirlo. */
  after: number;
}

const store = {
  read(key: string): OutItem[] {
    try {
      const list = JSON.parse(sessionStorage.getItem(key) || "[]") as OutItem[];
      return list.map((i) => ({ ...i, state: "failed", net: true }));
    } catch { return []; }
  },
  write(key: string, list: OutItem[]) {
    try {
      if (list.length) sessionStorage.setItem(key, JSON.stringify(list)); else sessionStorage.removeItem(key);
    } catch { /* sin almacenamiento */ }
  },
};

/** Lo que se guarda en el navegador por si se recarga la página: los textos que aún no salen, nunca un código de TikTok. */
export const keepable = (list: OutItem[], noCodes: boolean) =>
  list.filter((i) => i.kind === "text" && i.state !== "sent" && !i.barred && !(noCodes && hasCode(i.text)));

/** Por qué no salió, dicho para el cliente. El servidor lo explica en español; en inglés se traduce por el tipo de error. */
function reason({ status, code, error }: { status: number; code?: string; error: string | null }, image: boolean, EN: boolean): string | undefined {
  if (status === 0) return undefined; // sin señal: «No se envió» y se reintenta solo
  if (!EN) return error ?? undefined;
  if (code === "NO_CODES") return "Not sent: it looks like a code or a password, and they don't go in the chat. If TikTok sent you a code, type it only in the box on this page, when it shows up. If it's your payment's operation number, write “operation” before it.";
  if (code === "TOO_MANY") return "You're sending messages too fast. Wait a few minutes and retry.";
  if (status === 429) return image ? "You've reached the image limit for this order. Write the details instead." : "This chat reached its message limit. Message us on WhatsApp.";
  if (status === 409) return "This chat is closed. If you need help, message us on WhatsApp.";
  if (image && (status === 400 || status === 413)) return "We couldn't open that image. Try another one or take a screenshot of it.";
  return "It couldn't be sent. Try again.";
}

/**
 * Bandeja de salida: cada mensaje sale con su identificador, así que reintentar nunca lo duplica. Los que fallan se quedan
 * en el chat con «Reintentar» (y sobreviven a recargar la página); al volver la señal se mandan solos.
 */
export function useOutbox({ token, EN, messages, online, noCodes = false }: { token: string; EN: boolean; messages: ChatMessage[]; online: boolean; /** TikTok: un código no se guarda ni mientras sale. */ noCodes?: boolean }) {
  const key = `ks-chat-out:${token.slice(0, 20)}`;
  const [items, setItems] = useState<OutItem[]>(() => store.read(key));
  const box = useRef(items);
  const busy = useRef(false);
  const commit = useCallback((fn: (list: OutItem[]) => OutItem[]) => { box.current = fn(box.current); setItems(box.current); }, []);
  const change = useCallback((id: string, p: Partial<OutItem>) => commit((l) => l.map((i) => (i.clientId === id ? { ...i, ...p } : i))), [commit]);

  // Salen de uno en uno y en orden; si uno falla, los demás siguen.
  const pump = useCallback(async () => {
    if (busy.current) return;
    busy.current = true;
    for (let next; (next = box.current.find((i) => i.state === "queued"));) {
      const { clientId, kind, text, data } = next;
      change(clientId, { state: "sending", error: undefined });
      const r = await api<{ success: boolean; id: number }>(`/orders/track/${encodeURIComponent(token)}/messages`, {
        method: "POST",
        timeoutMs: kind === "image" ? 90_000 : 30_000, // una captura con mala señal tarda
        body: JSON.stringify(kind === "image" ? { image: { data }, clientId } : { text, clientId }),
      });
      if (r.data?.success) change(clientId, { state: "sent", id: r.data.id, data: undefined });
      else if (r.code === "NO_CODES") change(clientId, { state: "failed", net: false, barred: true, text: "••••", error: reason(r, false, EN) });
      else change(clientId, { state: "failed", net: r.status === 0, error: reason(r, kind === "image", EN) });
    }
    busy.current = false;
  }, [token, EN, change]);

  /** Pone los mensajes en la cola y devuelve sus identificadores. */
  const send = useCallback((list: { text?: string; image?: { data: string; preview: string } }[], after: number) => {
    const added = list.map((m): OutItem => ({
      clientId: newClientId(), kind: m.image ? "image" : "text", text: m.text ?? "", data: m.image?.data, preview: m.image?.preview,
      state: "queued", at: new Date(realNow()).toISOString(), after,
    }));
    commit((l) => [...l, ...added]);
    pump();
    return added.map((i) => i.clientId);
  }, [commit, pump]);
  const retry = useCallback((id: string) => { change(id, { state: "queued" }); pump(); }, [change, pump]);
  const discard = useCallback((id: string) => commit((l) => l.filter((i) => i.clientId !== id)), [commit]);

  // ¿Cuáles ya están en el chat? Por su identificador o su número. Si el servidor no devuelve el identificador, un texto
  // igual que llegó después también cuenta (la respuesta se perdió por el camino, pero el mensaje no).
  const pending = useMemo(() => {
    const used = new Set(items.map((i) => i.id).filter(Boolean));
    return items.filter((i) => {
      const hit = messages.find((m) => m.from === "customer" && (m.clientId ? m.clientId === i.clientId
        : m.id === i.id || (!i.id && i.kind === "text" && m.kind === "text" && m.id > i.after && !used.has(m.id) && m.text === i.text)));
      if (hit) used.add(hit.id);
      return !hit;
    });
  }, [items, messages]);
  /** Para que la burbuja no parpadee al pasar de «enviando» a mensaje del servidor. */
  const keyOf = useMemo(() => {
    const ids = new Map(items.map((i) => [i.id, i.clientId]));
    return (m: ChatMessage) => m.clientId ?? ids.get(m.id) ?? String(m.id);
  }, [items]);

  useEffect(() => { store.write(key, keepable(pending, noCodes)); }, [key, pending, noCodes]);

  // Volvió la señal (o se recargó la página): lo que no salió por eso se reintenta solo.
  const pendingRef = useRef(pending);
  useEffect(() => { pendingRef.current = pending; }, [pending]);
  useEffect(() => {
    if (!online) return;
    const timer = setTimeout(() => {
      const lost = pendingRef.current.filter((i) => i.state === "failed" && i.net).map((i) => i.clientId);
      if (!lost.length) return;
      commit((l) => l.map((i) => (lost.includes(i.clientId) ? { ...i, state: "queued" } : i)));
      pump();
    }, 300);
    return () => clearTimeout(timer);
  }, [online, commit, pump]);

  return { pending, keyOf, send, retry, discard };
}
export type Outbox = ReturnType<typeof useOutbox>;
