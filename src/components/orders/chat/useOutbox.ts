"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { api } from "@/lib/api";
import { type ChatMessage, newClientId } from "@/lib/orderChat";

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

/**
 * Bandeja de salida: cada mensaje sale con su identificador, así que reintentar nunca lo duplica. Los que fallan se quedan
 * en el chat con «Reintentar» (y sobreviven a recargar la página); al volver la señal se mandan solos.
 */
export function useOutbox({ token, EN, messages, online }: { token: string; EN: boolean; messages: ChatMessage[]; online: boolean }) {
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
      else change(clientId, { state: "failed", net: r.status === 0, error: r.status === 0 ? undefined : (EN ? "The message wasn't accepted. Try again." : r.error ?? undefined) });
    }
    busy.current = false;
  }, [token, EN, change]);

  const send = useCallback((list: { text?: string; image?: { data: string; preview: string } }[], after: number) => {
    commit((l) => [...l, ...list.map((m): OutItem => ({
      clientId: newClientId(), kind: m.image ? "image" : "text", text: m.text ?? "", data: m.image?.data, preview: m.image?.preview,
      state: "queued", at: new Date().toISOString(), after,
    }))]);
    pump();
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

  useEffect(() => { store.write(key, pending.filter((i) => i.kind === "text" && i.state !== "sent")); }, [key, pending]);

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
