"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { api } from "@/lib/api";
import {
  type ChatDeliveryState, type ChatInfo, type ChatMessage, type ChatOrderState, CHAT_OPEN, lastId, mergeMessages, onlyStored,
} from "@/lib/orderChat";
import { CLUB_CODE_PRODUCT, type DeliveryKind, type DirectMode, type DirectWay } from "@/lib/paymentProof";
import { type ClubState, lastCodes } from "@/lib/club";
import type { GiftForCustomer } from "@/lib/giftCheck";
import type { TiktokState } from "@/lib/tiktok";
import { accessState, accountKind, stillOpen } from "../access";
import { readNow, type TiktokRead } from "../tiktokQr";

/** Lo que devuelve el servidor al leer el chat. */
interface ChatResponse extends ChatDeliveryState {
  success: boolean;
  chat: ChatInfo;
  orderId: string | number;
  /** Cómo se entrega: acceso a la cuenta (de Epic, Xbox o del juego), varios juegos, regalo (pases) o sin acceso ("uid"). */
  kind?: DeliveryKind;
  /** Sin acceso: UID / ID de jugador, Robux desde el grupo, código o servidor de Discord. */
  mode?: DirectMode | null;
  /** Todas las entregas sin acceso del pedido (también si además lleva productos que sí lo piden). */
  modes?: DirectWay[];
  messages: ChatMessage[];
  order: ChatOrderState;
  seenByAdmin: number;
  canWrite: boolean;
  canSendAccess: boolean;
  /** Dijo «lo recibí» hace poco y aún puede reabrir el chat por si algo salió mal. */
  canReopen?: boolean;
  /** Tras el rechazo ya mandó otra captura del pago. */
  newProof?: boolean;
  /** Club de Fortnite Global: elige activarlo con un código o con su cuenta (null si no lo lleva). */
  club?: ClubState | null;
  /** Regalos de la tienda de Fortnite que salen solos (null = ese pedido va a mano). */
  gift?: GiftForCustomer[] | null;
  /** Pago en revisión: puede haber algo que decirle del regalo, pero hay que preguntarlo aparte (GiftCard). */
  giftAsk?: boolean;
  /** Monedas de TikTok con el pago confirmado: en qué va el QR (null = no lleva). El enlace del QR nunca viene aquí. */
  tiktok?: TiktokState | null;
  /** Mensajes con un acceso que sigue guardado. */
  accesses?: number[];
}

export interface ChatSnapshot extends ChatDeliveryState {
  messages: ChatMessage[];
  loaded: boolean;
  /** El servidor dice que este pedido no tiene chat. */
  gone: boolean;
  offline: boolean;
  /** Último mensaje que ya estaba al abrir la página: los de después entran con una animación corta. */
  openedAt: number;
  order: ChatOrderState | null;
  info: ChatInfo;
  kind: DeliveryKind;
  mode: DirectMode | null;
  modes: DirectWay[];
  club: ClubState | null;
  gift: GiftForCustomer[] | null;
  giftAsk: boolean;
  tiktok: TiktokRead | null;
  seenByAdmin: number;
  canWrite: boolean;
  canSendAccess: boolean;
  canReopen: boolean;
  proofAgain?: boolean;
}

const START: ChatSnapshot = {
  messages: [], loaded: false, gone: false, offline: false, openedAt: 0, order: null, info: CHAT_OPEN, kind: "access", mode: null, modes: [],
  club: null, gift: null, giftAsk: false, tiktok: null, seenByAdmin: 0, canWrite: false, canSendAccess: false, canReopen: false, received: false, review: null, deliveryShot: null,
};

// Con la pestaña oculta no se mantiene la espera abierta (datos, batería). En la computadora se mira cada minuto para el
// aviso del título y, tras un rato fuera, se deja: desde ahí avisan el correo y las notificaciones. En el celular, nada.
// Salvo esperando un QR de TikTok en la computadora: dura 100 s, así que se sigue mirando (ese paso se acaba solo a los 15 minutos).
const AWAY_EVERY = 60_000;
const AWAY_FOR = 10 * 60_000;

/**
 * Lee el chat del pedido. Los mensajes llegan al instante: la consulta espera en el servidor hasta que haya novedades
 * (máx. 25 s) y se repite. Trae también el estado del pedido, así que la página no necesita consultarlo aparte.
 */
export function useOrderChat(token: string, enabled: boolean, items: { id: string; name: string; quantity: number; details?: Record<string, string> | null; done?: boolean }[] | undefined) {
  const [snap, setSnap] = useState<ChatSnapshot>(START);
  const last = useRef(0);

  /** Cambios que ya se saben sin esperar al servidor (confirmó que lo recibió, eligió una opción…). */
  const patch = useCallback((p: Partial<ChatSnapshot>) => setSnap((s) => ({ ...s, ...p })), []);

  useEffect(() => {
    if (!enabled) return;
    const base = `/orders/track/${encodeURIComponent(token)}/messages`;
    const touch = window.matchMedia("(pointer: coarse)").matches;
    let alive = true, loaded = false, quick = true, live = false, since = "";
    let ctrl: AbortController | null = null;
    let wake: (() => void) | null = null;
    let hiddenAt = Date.now();
    const hidden = () => document.visibilityState === "hidden";

    // Pausa que se corta al volver la señal o la pestaña (ms = null: hasta que la corten).
    const pause = (ms: number | null) => new Promise<void>((resolve) => {
      const done = () => { clearTimeout(timer); wake = null; resolve(); };
      const timer = ms === null ? undefined : setTimeout(done, ms);
      wake = done;
    });
    /** Consulta ya, sin esperar en el servidor. */
    const poke = () => { quick = true; ctrl?.abort(); wake?.(); };

    (async () => {
      let fails = 0;
      while (alive) {
        if (loaded && hidden() && (touch || !live)) {
          await pause(!touch && Date.now() - hiddenAt < AWAY_FOR ? AWAY_EVERY : null);
          if (!alive) return;
          quick = true;
        }
        ctrl = new AbortController();
        const qs = new URLSearchParams({ after: String(last.current), seen: hidden() ? "0" : "1", fmt: "1" });
        if (!quick) {
          qs.set("wait", "1");
          if (since) qs.set("since", since);
        }
        // El servidor espera hasta 25 s; pasados 35 la consulta se quedó colgada (cambió de wifi a datos).
        const { data, status, timedOut } = await api<ChatResponse>(`${base}?${qs}`, { signal: ctrl.signal, cache: "no-store", timeoutMs: 35_000 });
        if (!alive) return;
        if (data?.success) {
          fails = 0;
          quick = false;
          live = data.tiktok?.step === "waiting";
          since = data.order.updatedAt;
          last.current = Math.max(last.current, lastId(data.messages));
          const first = !loaded;
          loaded = true;
          setSnap((s) => ({
            messages: onlyStored(mergeMessages(s.messages, data.messages), data.accesses),
            loaded: true, gone: false, offline: false,
            openedAt: first ? last.current : s.openedAt,
            order: data.order,
            info: data.chat ?? CHAT_OPEN,
            kind: data.kind ?? "access", mode: data.mode ?? null, modes: data.modes ?? [],
            club: data.club ?? null, gift: data.gift ?? null, giftAsk: data.giftAsk === true, tiktok: readNow(data.tiktok),
            seenByAdmin: data.seenByAdmin,
            canWrite: data.canWrite, canSendAccess: data.canSendAccess, canReopen: data.canReopen === true, proofAgain: data.newProof,
            received: data.received, review: data.review, deliveryShot: data.deliveryShot, reviewName: data.reviewName, noReview: data.noReview === true,
          }));
        } else if (status === 404) {
          setSnap((s) => ({ ...s, loaded: true, gone: true }));
          return;
        } else if (ctrl.signal.aborted && !timedOut) {
          quick = true; // corte pedido: volvió (o salió) de la página
        } else {
          fails += 1;
          quick = true; // la siguiente responde al instante y quita «Reconectando…» en cuanto haya señal
          if (fails >= 2 || !navigator.onLine) setSnap((s) => ({ ...s, offline: true }));
          await pause(status === 429 ? 30_000 : Math.min(20_000, 1500 * fails));
        }
      }
    })();

    const onVisibility = () => { if (hidden()) hiddenAt = Date.now(); poke(); };
    const onOffline = () => setSnap((s) => ({ ...s, offline: true }));
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("online", poke);
    window.addEventListener("offline", onOffline);
    return () => {
      alive = false;
      ctrl?.abort();
      wake?.();
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("online", poke);
      window.removeEventListener("offline", onOffline);
    };
  }, [token, enabled]);

  const facts = useMemo(() => {
    const list = snap.messages;
    const last = (test: (m: ChatMessage) => unknown) => list.findLast(test);
    const access = accessState(stillOpen(items ?? [], snap.order?.status), list, items), { accounts, open, left } = access;
    const accesses = list.filter((m) => m.kind === "access" && m.accessAvailable);
    const statusAt = (s: string) => last((m) => m.kind === "status" && m.status === s);
    const rejected = statusAt("rejected");
    // Con una sola por enviar (o una sola en todo el pedido) se habla de esa cuenta, aunque el pedido sea de varios juegos.
    const only = open.length === 1 ? open[0] : accounts.length === 1 ? accounts[0] : null;
    const clubUnits = (items ?? []).reduce((n, i) => n + (i.id === CLUB_CODE_PRODUCT ? i.quantity : 0), 0);
    return {
      /** Cuentas que pide el pedido y cuáles faltan. */
      access,
      accessSent: accounts.length ? left === 0 : accesses.length > 0,
      accessAt: (accounts.length > 1 ? accesses.at(-1) : accesses[0])?.at,
      accessKind: (only ? accountKind(only) : snap.kind) as DeliveryKind,
      /** Clubs del pedido y los códigos que le enviamos (uno por cada uno). */
      clubUnits,
      clubCodes: lastCodes(list.map((m) => m.clubCode), clubUnits),
      activationLink: last((m) => m.activationLink)?.activationLink ?? null,
      activationAt: last((m) => m.activationLink)?.at ?? "",
      /** Tras el rechazo ya mandó otra captura: se le dice que llegó, no que envíe otra. */
      newProof: snap.order?.status === "rejected" && (snap.proofAgain ?? !!last((m) => m.kind === "image" && m.from === "customer" && m.id > (rejected?.id ?? Infinity))),
      /** Monedas de TikTok: cuándo entramos a su cuenta. */
      tiktokAt: statusAt("tt_open")?.at,
      confirmedAt: statusAt("processing")?.at,
      deliveredAt: statusAt("delivered")?.at,
      rejectedAt: rejected?.at,
      cancelledAt: statusAt("cancelled")?.at,
    };
  }, [snap.messages, snap.kind, snap.order?.status, snap.proofAgain, items]);

  return { ...snap, ...facts, patch };
}

export type OrderChatData = ReturnType<typeof useOrderChat>;
