"use client";
// Avisos dentro del panel: compara cada carga con la anterior y anuncia lo nuevo (pedido, mensaje o problema).
import { useCallback, useEffect, useRef, useState } from "react";
import { regionsText } from "@/lib/paymentProof";
import { watchedChat } from "../chat/activity";
import { tiktokNews, type TiktokStep } from "../chat/tiktok";
import { itemsText, money1 } from "./format";
import type { Notice, NoticeKind } from "./notices";
import { playChime, systemNotify, unlockAudio } from "./sound";
import type { Order } from "./types";

const ICON = "/brand/kidstore-isotipo.png";
const time = (o: Order) => Date.parse(o.createdAt) || 0;

export function useNotices(pushOn: boolean) {
  const [log, setLog] = useState<(Notice & { seen: boolean })[]>([]); // la campana: los últimos 20
  const [live, setLive] = useState<Notice[]>([]);                     // los que están en pantalla
  const key = useRef(0);
  const known = useRef<{ ids: Set<string>; newest: number; talk: number; chats: Map<string, { unread: number; problem: boolean; step?: TiktokStep | null }> } | null>(null);
  // Con los avisos push activos en este dispositivo, el aviso del sistema lo muestra /sw.js (sin duplicar).
  const push = useRef(pushOn);
  useEffect(() => { push.current = pushOn; }, [pushOn]);
  useEffect(() => unlockAudio(), []);

  /** `quiet`: llegaron pedidos antiguos (historial): se recuerdan, pero no son una novedad. */
  const announce = useCallback((orders: Order[], quiet = false) => {
    const prev = known.current;
    known.current = {
      ids: new Set([...(prev?.ids ?? []), ...orders.map((o) => o.dbId)]),
      newest: orders.reduce((m, o) => Math.max(m, time(o)), prev?.newest ?? 0),
      talk: orders.reduce((m, o) => Math.max(m, Date.parse(o.chatLastAt ?? "") || 0), prev?.talk ?? 0),
      chats: new Map(orders.map((o) => [o.dbId, { unread: o.chatUnread, problem: o.chatProblem, step: o.tiktokStep }])),
    };
    if (!prev) return; // la primera carga no es una novedad
    const add = (kind: NoticeKind, o: Order, title: string, detail: string): Notice => ({ key: ++key.current, kind, dbId: o.dbId, hasProof: o.hasProof, title, detail, at: new Date().toISOString() });

    // Nuevo = no lo conocíamos Y es más reciente que lo último conocido (margen de 5 min para pedidos que entran casi a la
    // vez). Así una carga rara o tras un corte no avisa de pedidos viejos.
    const fresh = orders.filter((o) => !prev.ids.has(o.dbId) && time(o) > prev.newest - 5 * 60_000).sort((a, b) => time(a) - time(b));
    // Lo que ya sabíamos de su chat. Un pedido viejo que no estaba en la lista y vuelve porque acaban de escribir ahí, también avisa.
    const before = (o: Order) => prev.chats.get(o.dbId) ?? (!quiet && !fresh.includes(o) && Date.parse(o.chatLastAt ?? "") > prev.talk ? { unread: 0, problem: false } : null);
    // Un problema avisa aunque ya no haya nada sin leer: con ese chat a la vista se marca leído al instante.
    const problems = orders.filter((o) => o.chatProblem && before(o)?.problem === false);
    // TikTok: está delante de su pantalla y su «Estoy listo» vale 15 minutos. Con su chat a la vista ya suena ahí.
    const ready = orders.filter((o) => o.dbId !== watchedChat() && !fresh.includes(o) && before(o) && tiktokNews(o.tiktokStep, before(o)!.step));
    const messages = orders.filter((o) => !problems.includes(o) && !ready.includes(o) && o.dbId !== watchedChat() && o.chatUnread > (before(o)?.unread ?? Infinity)); // un pedido recién llegado ya avisa solo

    const news = [
      ...messages.map((o) => add("mensaje", o, o.customerName, o.newProof ? `mandó otra captura · pedido #${o.id}` : `te escribió por el pedido #${o.id}`)),
      ...fresh.map((o) => add("pedido", o, "Pedido nuevo", [o.customerName, money1(o.total, o.currency), `#${o.id}`, regionsText(o.items)].filter(Boolean).join(" · "))),
      ...ready.map((o) => add("tiktok", o, o.customerName, `${tiktokNews(o.tiktokStep, before(o)!.step)} · pedido #${o.id}`)),
      ...problems.map((o) => add("problema", o, `${o.customerName} tiene un problema`, `pedido #${o.id}`)),
    ].reverse();
    if (!news.length) return;
    playChime();
    setLog((l) => [...news.map((n) => ({ ...n, seen: false })), ...l].slice(0, 20));
    setLive((l) => [...news, ...l.filter((n) => !news.some((x) => x.dbId === n.dbId && x.kind === n.kind))].slice(0, 6)); // varios mensajes del mismo chat: un solo aviso
    if (push.current) return;
    for (const p of problems) systemNotify(`⚠️ Problema con el pedido #${p.id}`, { body: p.customerName, icon: ICON });
    for (const t of ready) systemNotify(`📱 TikTok · pedido #${t.id}`, { body: `${t.customerName} ${tiktokNews(t.tiktokStep, before(t)!.step)}`, icon: ICON });
    const last = fresh[fresh.length - 1], msg = messages[0];
    if (last) systemNotify(`🛒 Nuevo pedido #${last.id}`, { body: [`${last.customerName} — ${money1(last.total, last.currency)}`, regionsText(last.items), itemsText(last)].filter(Boolean).join(" · "), icon: ICON });
    if (msg && !problems.length) systemNotify(`💬 Mensaje nuevo · pedido #${msg.id}`, { body: msg.customerName, icon: ICON });
  }, []);

  const close = useCallback((k: number) => setLive((l) => l.filter((n) => n.key !== k)), []);
  /** Ya estás viendo ese pedido: su aviso sobra. */
  const closeOf = useCallback((dbId: string) => {
    setLive((l) => (l.some((n) => n.dbId === dbId) ? l.filter((n) => n.dbId !== dbId) : l));
    setLog((l) => (l.some((n) => n.dbId === dbId && !n.seen) ? l.map((n) => (n.dbId === dbId ? { ...n, seen: true } : n)) : l));
  }, []);
  const seeAll = useCallback(() => setLog((l) => (l.some((n) => !n.seen) ? l.map((n) => ({ ...n, seen: true })) : l)), []);
  return { log, live, unseen: log.filter((n) => !n.seen).length, announce, close, closeOf, seeAll };
}
