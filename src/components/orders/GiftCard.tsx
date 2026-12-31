"use client";
// «Mi pedido» → regalos de la tienda de Fortnite que salen solos: en qué va la amistad, a quién agregar y cuándo sale cada uno.
import { useCallback, useEffect, useRef, useState } from "react";
import { CircleCheck, Clock, Gift, Loader2, Send, TriangleAlert, Users } from "lucide-react";
import { GiftBoxed, type GiftFacts, GiftNotice } from "@/components/purchase/GiftNotice";
import { api } from "@/lib/api";
import { realNow } from "@/lib/clock";
import { giftPlatformLabel, type GiftForCustomer, giftTitle, inLine, lostTrack, mustAdd, needsAdd, tooLate } from "@/lib/giftCheck";
import { limaWhen } from "@/lib/limaWhen";
import StepCard, { TAGS } from "./StepCard";
import type { OrderChatData } from "./chat/useOrderChat";

export interface OrderGift { gifts: GiftForCustomer[] | null; busy: boolean; error: boolean; refresh: () => void }

/** Lo último que se sabe: lo que trae el chat o, si preguntó después, lo que contestó Fortnite. */
export function useOrderGift(token: string, chat: OrderChatData | null): OrderGift {
  const base = JSON.stringify(chat?.gift ?? null), ask = !!chat?.giftAsk;
  const [own, setOwn] = useState<{ over: string; gifts: GiftForCustomer[] | null } | null>(null);
  // El error vale para lo que había en pantalla: cuando el chat trae algo nuevo, se va.
  const [busy, setBusy] = useState(false), [failed, setFailed] = useState<string | null>(null);
  const alive = useRef(true), last = useRef(base), shown = useRef<GiftForCustomer[] | null>(null);
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);
  useEffect(() => { last.current = base; }, [base]);
  const load = useCallback(async (refresh: boolean) => {
    setBusy(true); setFailed(null);
    const { data } = await api<{ success: boolean; gift: GiftForCustomer[] | null }>(`/orders/track/${encodeURIComponent(token)}/gift`, { method: "POST", body: JSON.stringify(refresh ? { refresh: true } : {}), timeoutMs: 20_000 });
    if (!alive.current) return;
    setBusy(false);
    const lost = !data?.success || (refresh && !!data.gift && lostTrack(shown.current, data.gift));
    if (!lost) setOwn({ over: last.current, gifts: data.gift });
    if (refresh && (lost || data?.gift?.some((g) => g.unsure))) setFailed(last.current);
  }, [token]);
  // Mientras se revisa el pago, el chat no trae esto (habría que preguntarle a Fortnite en cada lectura): se pide una vez.
  // eslint-disable-next-line react-hooks/set-state-in-effect -- load() espera al servidor
  useEffect(() => { if (ask) void load(false); }, [ask, load]);
  const fromChat = chat?.gift ?? null;
  // Lo que se preguntó vale hasta que el chat traiga algo distinto de lo que había en ese momento.
  const gifts = own && own.over === base && (ask || fromChat) ? own.gifts : fromChat;
  useEffect(() => { shown.current = gifts; });
  return { gifts, busy, error: failed !== null && failed === base, refresh: () => void load(true) };
}

const STATE = {
  sent: { Icon: CircleCheck, color: "text-ok", ES: "Enviado", EN: "Sent" }, sending: { Icon: Send, color: "text-info", ES: "Saliendo", EN: "Going out" },
  waiting: { Icon: Clock, color: "text-muted", ES: "En espera", EN: "Waiting" }, late: { Icon: TriangleAlert, color: "text-danger", ES: "Ya no da tiempo", EN: "No time left" }, team: { Icon: Users, color: "text-muted", ES: "Lo enviamos nosotros", EN: "We're on it" },
} as const;

const SLOW: GiftFacts = { status: "unknown", slow: true };
/** «» si ya pasó. */
const addBy = (at: string | null, EN: boolean) => (at && Date.parse(at) > realNow() ? limaWhen(at, EN) : "");

export function GiftPlayers({ gift, EN, paid }: { gift: OrderGift; EN: boolean; paid: boolean }) {
  const gifts = gift.gifts ?? [], list = gifts.flatMap((g) => g.items).length > 1;
  return (
    <div className="@container space-y-3" aria-live="polite">
      {gifts.map((g) => {
        const waiting = g.items.some((i) => i.state === "waiting"), late = tooLate(g);
        // Cada regalo sale a su hora: si no es la misma para todos, se dice en cada uno.
        const hours = new Set(g.items.filter((i) => i.state === "waiting" && !i.late).map((i) => (i.readyAt ? limaWhen(i.readyAt, EN) : ""))), each = hours.size > 1;
        return (
          <div key={`${g.platform}|${g.player}`} className="space-y-2.5">
            {(gifts.length > 1 || g.platform !== "epic") && <p className="text-[13px] text-muted">{EN ? "For " : "Para "}<b className="text-ink [overflow-wrap:anywhere]">{g.player}</b> · {giftPlatformLabel(g.platform)}</p>}
            {waiting && (g.slow && !late && !needsAdd(g as GiftFacts) // primero, lo que le toca a él
              ? <GiftNotice answer={SLOW} EN={EN} busy={false} paid />
              : g.status === "checking"
              ? <GiftBoxed tone="gray" Icon={Loader2} spin>{EN ? "Checking your friendship in Fortnite…" : "Mirando tu amistad en Fortnite…"}</GiftBoxed>
              : <GiftNotice answer={g as GiftFacts} EN={EN} busy={gift.busy} onRefresh={gift.refresh} paid first={each}
                  late={!late ? undefined : EN ? "The item leaves the shop before Fortnite's 48 hours of friendship are up. Message us in the chat: we'll choose another one or give you your money back."
                    : "El objeto sale de la tienda antes de que se cumplan las 48 horas de amistad. Escríbenos por el chat: elegimos otro o te devolvemos tu dinero."}
                  extra={!late && needsAdd(g as GiftFacts) && addBy(g.addBefore, EN) && (
                    <p className="mt-1.5 font-semibold">{EN ? `Add it before ${addBy(g.addBefore, true).replace(/^on /, "")} (Peru time): after that, the item leaves the shop before we can send it.`
                      : `Agrégala antes de: ${addBy(g.addBefore, false)} (hora de Perú). Después, el objeto saldría de la tienda antes de poder enviártelo.`}</p>)} />)}
            {list && (
              <ul className="space-y-1.5">
                {g.items.map((i, n) => { const s = STATE[i.late ? "late" : i.state]; return (
                  <li key={n} className="flex items-center justify-between gap-3 text-sm"><span className="min-w-0 break-words text-ink">{i.name}{each && i.readyAt && Date.parse(i.readyAt) > realNow() && <span className="block text-[13px] text-muted">{EN ? `Goes out ${limaWhen(i.readyAt, true)}` : `Sale ${limaWhen(i.readyAt)}`}</span>}</span>
                    <span className={`flex flex-shrink-0 items-center gap-1 text-[13px] font-semibold ${s.color}`}><s.Icon size={15} aria-hidden /> {EN ? s.EN : s.ES}</span></li>
                ); })}
              </ul>
            )}
            {!late && g.items.some((i) => i.late) && <p className="text-[13px] text-ink">{EN ? "One of the items leaves the shop before we can send it. Message us in the chat: we'll choose another one or give you your money back."
              : "Un objeto sale de la tienda antes de que podamos enviártelo. Escríbenos por el chat: elegimos otro o te devolvemos tu dinero."}</p>}
          </div>
        );
      })}
      {gift.error && <p role="alert" className="text-[13px] font-semibold text-danger">{EN ? "We couldn't check. Try again in a moment." : "No pudimos comprobarlo. Inténtalo de nuevo en un momento."}</p>}
      {!paid && gifts.some((g) => !inLine(g) && g.items.some((i) => i.state === "waiting")) && <p className="text-[13px] text-muted">{EN ? "It goes out once we confirm your payment." : "Sale cuando confirmemos tu pago."}</p>}
    </div>
  );
}

/** Tarjeta aparte: mientras se revisa el pago, o si el pedido lleva además otras cosas. */
export default function GiftCard({ gift, EN, paid }: { gift: OrderGift; EN: boolean; paid: boolean }) {
  if (!gift.gifts?.length) return null;
  const turn = mustAdd(gift.gifts) || gift.gifts.some(tooLate), tag = turn ? TAGS.turn : TAGS.wait;
  return <StepCard id="regalo-titulo" icon={Gift} tone={turn ? "warn" : "info"} tag={EN ? tag.en : tag.es} title={giftTitle(gift.gifts, EN, paid)}><GiftPlayers gift={gift} EN={EN} paid={paid} /></StepCard>;
}
