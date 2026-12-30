"use client";
// La conversación en vivo: la consulta espera en el servidor hasta 25 s y responde apenas hay novedades.
import { useCallback, useEffect, useEffectEvent, useRef, useState } from "react";
import type { ClubState } from "@/lib/club";
import type { TiktokState } from "@/lib/tiktok";
import { lostSession } from "../panel/api";
import { CHAT_OPEN, type ChatDeliveryState, type ChatInfo, type ChatMessage, type ChatOrderState, lastId, mergeMessages, onlyStored } from "@/lib/orderChat";
import { softPing, useActive, watchChat } from "./activity";
import { READ_MS } from "./net";
import { settle } from "./store";
import { tiktokLive } from "./tiktok";
import type { LiveState } from "./types";

interface AdminChatResponse extends ChatDeliveryState {
  success: boolean;
  chat: ChatInfo;
  messages: ChatMessage[];
  order: ChatOrderState;
  seenByCustomer: number;
  customerOnline: boolean;
  kind?: string; // cómo se entrega (ver lib/paymentProof.ts → DeliveryKind)
  newProof?: boolean; // tras el rechazo ya mandó otra captura
  club?: ClubState | null; // Club de Fortnite Global: qué eligió y si ya tiene su código
  tiktok?: TiktokState | null; // monedas de TikTok: en qué paso va el QR (el enlace nunca viene aquí)
  reviewAsk?: LiveState["reviewAsk"];
  accesses?: number[]; // mensajes con un acceso que sigue guardado
  error?: string;
}

const apiToUi = (s: string) => ({
  payment_review: "verificar", pending: "pendiente", processing: "procesando",
  delivered: "entregado", rejected: "rechazado", cancelled: "cancelado", refunded: "reembolsado",
} as Record<string, string>)[s] ?? s;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const NOTHING: LiveState = {
  status: "", seenByCustomer: 0, online: false, offline: false, kind: "", note: null, refund: null, club: null, tiktok: null, newProof: false,
  after: { received: false, review: null, deliveryShot: null }, chat: CHAT_OPEN,
};

/** `onRead`: el equipo está viendo este chat (se cierra su aviso en pantalla). */
export function useAdminChat(dbId: string, onRead?: () => void) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [live, setLive] = useState<LiveState>(NOTHING);
  const conn = useRef({ last: 0, since: "", first: true }); // por dónde va la lectura
  const active = useActive();

  const arrived = useEffectEvent((list: ChatMessage[]) => {
    if (conn.current.first) { conn.current.first = false; return; }
    // Con la ventana inactiva suena el aviso general del panel (el mensaje queda sin leer).
    // En TikTok, «Estoy listo» y «Ya lo aprobé» son avisos, no mensajes, y espera en su pantalla: también suenan.
    if (active && list.some((m) => m.from === "customer" || m.status === "tt_ready" || m.status === "tt_ok" || m.status === "tt_code_sent")) softPing();
  });
  const read = useEffectEvent(() => onRead?.());

  // Cambiar de activa a inactiva (o al revés) corta la espera y la vuelve a pedir: así «leído» es siempre verdad.
  useEffect(() => {
    let alive = true, quick = true, fails = 0;
    let ctrl: AbortController | undefined;
    const leave = active ? watchChat(dbId) : undefined;
    if (active) read();
    (async () => {
      while (alive) {
        const qs = new URLSearchParams({ after: String(conn.current.last), seen: active ? "1" : "0", fmt: "1" });
        if (!quick) { qs.set("wait", "1"); if (conn.current.since) qs.set("since", conn.current.since); }
        let data: AdminChatResponse | null = null;
        // Un poco más de lo que puede tardar: con la red colgada el chat se quedaba mudo sin decir nada.
        const cut = ctrl = new AbortController(), timer = setTimeout(() => cut.abort(), READ_MS);
        try {
          const res = await fetch(`/api/admin-orders/${dbId}/messages?${qs}`, { signal: cut.signal, cache: "no-store" });
          if (res.status === 401) { lostSession(); return; } // vuelve aquí después de entrar
          data = await res.json().catch(() => null);
        } catch { /* sin conexión o cortado a propósito */ } finally { clearTimeout(timer); }
        if (!alive) return;
        if (data?.success) {
          const d = data;
          fails = 0; quick = false;
          setMessages((prev) => onlyStored(mergeMessages(prev, d.messages), d.accesses));
          if (d.messages.length) {
            settle(dbId, d.messages);
            conn.current.last = Math.max(conn.current.last, lastId(d.messages));
          }
          arrived(d.messages);
          conn.current.since = d.order.updatedAt;
          setLive({
            status: apiToUi(d.order.status), seenByCustomer: d.seenByCustomer, online: d.customerOnline, offline: false, kind: d.kind || "",
            note: d.order.statusNote ?? null, refund: d.order.refund ?? null, club: d.club ?? null, tiktok: tiktokLive(d.tiktok), newProof: !!d.newProof,
            after: { received: d.received, review: d.review, deliveryShot: d.deliveryShot, noReview: d.noReview }, chat: d.chat ?? CHAT_OPEN, reviewAsk: d.reviewAsk,
          });
          setLoaded(true);
        } else {
          fails += 1;
          if (fails >= 2) setLive((l) => ({ ...l, offline: true }));
          await sleep(Math.min(20_000, 1500 * fails));
        }
      }
    })();
    return () => { alive = false; ctrl?.abort(); leave?.(); };
  }, [dbId, active]);

  /** Refleja al instante un cambio hecho desde aquí; el servidor trae el resto enseguida. */
  const patch = useCallback((p: Partial<LiveState> | ((l: LiveState) => LiveState)) => setLive((l) => (typeof p === "function" ? p(l) : { ...l, ...p })), []);
  return { messages, loaded, live, patch };
}
